/** @license SPDX-License-Identifier: Apache-2.0 */
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import type {
  Causa,
  ChecklistItem,
  BitacoraEntry,
  DocumentScope,
  UserRole,
} from "../types";
import { nowDateOnly, nowIso } from "../../../shared/lib/dateUtils";
import { useSessionDraftKey } from "./useSessionDraftKey";
import {
  clearSessionDraft,
  readSessionDraft,
  registerSessionDraftSave,
  writeSessionDraft,
} from "../sessionDraft";
import { useAuthStore } from "../stores/authStore";
import {
  resolveDocumentOwnerId,
  uploadDocument,
} from "../../api/services/storage.service";
import { CIERRE_COMUNICACION_OBSERVACIONES } from "../data";
import { EstadoCausa } from "../types";
import {
  getAppealDeadline,
  getConclusiveReportAdvance,
} from "../domain/proceduralTransitions";
import { SEGUIMIENTO_COMBINED_ITEM_IDS } from "../domain/investigationChecklist";
import { useToastStore } from "../stores/toastStore";

const checklistRegistrationDraftSchema = z
  .object({
    regName: z.string().max(200),
    regObservations: z.string().max(2000),
    regText: z.string().max(10000),
    regActionDate: z.string(),
    documentScope: z.enum(["causa", "incidente"]),
  })
  .partial();

interface UseChecklistRegistrationArgs {
  causa: Causa;
  onUpdateCausa: (updated: Causa) => void;
  currentRole: UserRole;
  privacyMode: boolean;
}

export function getChecklistEntryType(
  itemLabel: string,
): BitacoraEntry["tipo"] {
  const label = itemLabel.toLowerCase();
  if (label.includes("entrevista")) return "Entrevista";
  if (label.includes("mediación") || label.includes("mediacion")) {
    return "Mediación";
  }
  if (label.includes("evidencia")) return "Evidencia";
  if (label.includes("resolución") || label.includes("resolucion")) {
    return "Resolución";
  }
  return "Notificación";
}

export function useChecklistRegistration({
  causa,
  onUpdateCausa,
  currentRole,
  privacyMode,
}: UseChecklistRegistrationArgs) {
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>(
    {},
  );
  const [registeringItemId, setRegisteringItemId] = useState<string | null>(
    null,
  );
  const [regName, setRegName] = useState<string>("");
  const [regObservations, setRegObservations] = useState<string>("");
  const [regFileName, setRegFileName] = useState<string>("");
  const [regFile, setRegFile] = useState<File | null>(null);
  const [regText, setRegText] = useState("");
  const [regActionDate, setRegActionDate] = useState(nowDateOnly());
  const [isSavingRegistration, setIsSavingRegistration] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(
    null,
  );
  const [documentScope, setDocumentScope] = useState<DocumentScope>("causa");
  const registrationDraftKey = useSessionDraftKey(
    "checklist-registration",
    registeringItemId ? `${causa.id}:${registeringItemId}` : undefined,
  );
  const loadedDraftKeyRef = useRef<string | null>(null);
  const suppressDraftWriteRef = useRef(false);

  useEffect(() => {
    if (!registrationDraftKey || !registeringItemId) return;
    const draft = readSessionDraft(
      registrationDraftKey,
      {
        regName,
        regObservations,
        regText,
        regActionDate,
        documentScope,
      },
      checklistRegistrationDraftSchema,
    );
    setRegName(draft.regName);
    setRegObservations(draft.regObservations);
    setRegText(draft.regText);
    setRegActionDate(draft.regActionDate);
    setDocumentScope(draft.documentScope);
    // El archivo nunca se restaura: debe seleccionarse nuevamente.
    setRegFile(null);
    setRegFileName("");
    loadedDraftKeyRef.current = registrationDraftKey;
    // Solo hidrata al cambiar de hito; los cambios de campos se persisten en el efecto siguiente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registrationDraftKey, registeringItemId]);

  useEffect(() => {
    if (loadedDraftKeyRef.current === registrationDraftKey) {
      if (suppressDraftWriteRef.current) {
        suppressDraftWriteRef.current = false;
        return;
      }
      writeSessionDraft(registrationDraftKey, {
        regName,
        regObservations,
        regText,
        regActionDate,
        documentScope,
      });
    }
  }, [
    documentScope,
    regActionDate,
    regName,
    regObservations,
    regText,
    registrationDraftKey,
  ]);

  const getResponsableName = useCallback(() => {
    const r = causa.responsable;
    if (!r) {
      return "Sin responsable informado";
    }
    return r.split(" (")[0] || "Sin responsable informado";
  }, [causa.responsable]);

  const handleStartRegister = useCallback(
    (item: ChecklistItem) => {
      setRegistrationError(null);
      setRegisteringItemId(item.id);
      setRegName(item.registradoPor || getResponsableName());
      const defaultObservations =
        item.id === "chk_seg_5"
          ? CIERRE_COMUNICACION_OBSERVACIONES
          : item.observaciones || "";
      setRegObservations(
        defaultObservations.replaceAll("[N.° de expediente]", causa.id),
      );
      setRegFileName("");
      setRegFile(null);
      setRegText("");
      setRegActionDate(nowDateOnly());
      const latestMilestone = causa.bitacora
        .filter(
          (entry) =>
            entry.titulo === `Registro de Hito: ${item.label}` ||
            entry.titulo === `Rectificación de Hito: ${item.label}`,
        )
        .sort((first, second) => second.fecha.localeCompare(first.fecha))[0];
      setDocumentScope(
        latestMilestone?.compartidoGrupal && causa.incidenteId
          ? "incidente"
          : "causa",
      );
    },
    [causa.bitacora, causa.id, causa.incidenteId, getResponsableName],
  );

  const discardRegistrationDraft = useCallback(() => {
    if (!registrationDraftKey || !registeringItemId) return;
    suppressDraftWriteRef.current = true;
    clearSessionDraft(registrationDraftKey);
    const item = causa.checklistDebidoProceso.find(
      (i) => i.id === registeringItemId,
    );
    if (item) {
      handleStartRegister(item);
    }
  }, [
    causa.checklistDebidoProceso,
    handleStartRegister,
    registeringItemId,
    registrationDraftKey,
  ]);

  const handleFileChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0] || null;
      setRegistrationError(null);
      setRegFile(file);
      setRegFileName(file ? file.name : "");
    },
    [],
  );

  const handleSaveRegistration = useCallback(
    async (itemId: string) => {
      if (currentRole === "docente" || isSavingRegistration) {
        return;
      }
      setIsSavingRegistration(true);
      setRegistrationError(null);

      try {
        const targetItem = causa.checklistDebidoProceso.find(
          (item) => item.id === itemId,
        );
        if (itemId === "chk_seg_5" && !regName.trim()) {
          setRegistrationError(
            "Ingrese el responsable que realizó el envío manual.",
          );
          return;
        }
        const itemLabel = targetItem
          ? targetItem.label
          : "Paso de Debido Proceso";
        const isRectification = targetItem?.completado === true;
        const hasNewEvidence = Boolean(regFile || regText.trim());
        const keepsExistingEvidence = Boolean(
          isRectification && targetItem?.documentoUrl,
        );
        if (!hasNewEvidence && !keepsExistingEvidence) {
          setRegistrationError(
            "Para acreditar el hito debe adjuntar un documento de respaldo o pegar su texto. Sin evidencia no es posible registrarlo.",
          );
          return;
        }
        const responsable = regName || "Sin responsable informado";
        const trimmedObservations = regObservations.trim();

        const newLog: BitacoraEntry = {
          id: `${isRectification ? "b_step_edit" : "b_step"}_${crypto.randomUUID()}`,
          fecha: regActionDate ? `${regActionDate}T12:00:00.000Z` : nowIso(),
          tipo: isRectification ? "Otro" : getChecklistEntryType(itemLabel),
          titulo: `${isRectification ? "Rectificación de Hito" : "Registro de Hito"}: ${itemLabel}`,
          descripcion: isRectification
            ? `Se rectificó el registro del hito "${itemLabel}". Responsable: ${responsable}. Observaciones actualizadas: ${trimmedObservations || "Sin observaciones."}`
            : `Se ha registrado formalmente la finalización de la etapa/acción "${itemLabel}". Responsable: ${responsable}. Observaciones: ${trimmedObservations || "Sin observaciones."}`,
          participantes: [
            responsable,
            privacyMode ? causa.nnaProtectedName : causa.estudianteNombre,
          ],
          compartidoGrupal:
            documentScope === "incidente" && Boolean(causa.incidenteId),
        };

        let documentoUrl = targetItem?.documentoUrl;
        let documentoNombre = targetItem?.documentoNombre;
        const textFile = regText.trim()
          ? new File([regText], "evidencia-pegada.txt", {
              type: "text/plain",
            })
          : null;
        const evidenceFile = regFile ?? textFile;

        if (evidenceFile) {
          const scope =
            documentScope === "incidente" && causa.incidenteId
              ? "incidente"
              : "causa";
          const ownerId = resolveDocumentOwnerId(
            causa.id,
            causa.incidenteId,
            scope,
          );
          const documentPath = await uploadDocument(
            ownerId,
            evidenceFile,
            "documentos",
          );
          documentoUrl = documentPath;
          documentoNombre = evidenceFile.name;
          newLog.documentoAdjunto = documentPath;
        }

        const relatedIds: readonly string[] =
          itemId === "chk_seg_3" || itemId === "chk_seg_4"
            ? SEGUIMIENTO_COMBINED_ITEM_IDS
            : [itemId];
        const updatedChecklist = causa.checklistDebidoProceso.map((item) => {
          if (!relatedIds.includes(item.id)) {
            return item;
          }
          return {
            ...item,
            completado: true,
            fechaCompletado:
              item.fechaCompletado || regActionDate || nowDateOnly(),
            registradoPor: responsable,
            observaciones: trimmedObservations,
            documentoNombre,
            documentoUrl,
          };
        });
        const isConclusiveResolution =
          itemId === "chk_res_6" && Boolean(evidenceFile);
        // El estado persistido puede estar atrasado respecto de los hitos ya
        // registrados. Sin esta guarda el update salta fases y la base lo
        // rechaza con 400, perdiendo también el cambio de estado.
        const conclusiveAdvance = isConclusiveResolution
          ? getConclusiveReportAdvance(causa.estadoActual)
          : "already-advanced";
        const canAdvanceToAppeal = conclusiveAdvance === "advance";
        const appealDeadline = canAdvanceToAppeal
          ? getAppealDeadline(`${regActionDate || nowDateOnly()}T12:00:00.000Z`)
          : causa.fechaLimiteApelacion;

        const draftSnapshot = JSON.stringify({
          regName,
          regObservations,
          regText,
          regActionDate,
          documentScope,
        });
        const tenantId = useAuthStore.getState().tenantId;
        const userId = useAuthStore.getState().user?.id;
        if (tenantId && userId && registrationDraftKey) {
          registerSessionDraftSave(
            registrationDraftKey,
            JSON.stringify(newLog),
            draftSnapshot,
          );
        }

        onUpdateCausa({
          ...causa,
          ...(canAdvanceToAppeal
            ? {
                estadoActual: EstadoCausa.EN_PLAZO_APELACION,
                fechaLimiteApelacion: appealDeadline,
              }
            : {}),
          checklistDebidoProceso: updatedChecklist,
          bitacora: [newLog, ...causa.bitacora],
          fechaUltimaActualizacion: nowDateOnly(),
        });

        if (conclusiveAdvance === "blocked-behind") {
          useToastStore
            .getState()
            .addToast(
              "warning",
              `El Informe Concluyente se registró, pero el expediente no avanzó a Apelación: su estado actual ("${causa.estadoActual}") no permite ese salto. Regularice las fases previas en "Editar caso".`,
            );
        }

        setRegisteringItemId(null);
        setRegName("");
        setRegObservations("");
        setRegFileName("");
        setRegFile(null);
        setRegText("");
        setRegActionDate(nowDateOnly());
      } catch (error) {
        setRegistrationError(
          error instanceof Error
            ? error.message
            : "No fue posible registrar el hito con su documento.",
        );
      } finally {
        setIsSavingRegistration(false);
      }
    },
    [
      causa,
      currentRole,
      isSavingRegistration,
      onUpdateCausa,
      privacyMode,
      regFile,
      regName,
      regText,
      regActionDate,
      regObservations,
      documentScope,
      registrationDraftKey,
    ],
  );

  const handleResetRegistration = useCallback(
    (itemId: string) => {
      if (currentRole === "docente") {
        return;
      }

      const targetItem = causa.checklistDebidoProceso.find(
        (item) => item.id === itemId,
      );
      const itemLabel = targetItem
        ? targetItem.label
        : "Paso de Debido Proceso";

      const newLog: BitacoraEntry = {
        id: `b_step_reset_${crypto.randomUUID()}`,
        fecha: nowIso(),
        tipo: "Otro",
        titulo: `Invalidador Hito: ${itemLabel}`,
        descripcion: `Se ha anulado e invalidado formalmente el registro del hito "${itemLabel}". Se requiere volver a registrar este hito para la validez legal y resguardo normativo.`,
        participantes: [getResponsableName()],
      };

      const relatedIds: readonly string[] =
        itemId === "chk_seg_3" || itemId === "chk_seg_4"
          ? SEGUIMIENTO_COMBINED_ITEM_IDS
          : [itemId];
      const updatedChecklist = causa.checklistDebidoProceso.map((item) => {
        if (!relatedIds.includes(item.id)) {
          return item;
        }
        return {
          ...item,
          completado: false,
          fechaCompletado: undefined,
          registradoPor: undefined,
          observaciones: undefined,
          documentoNombre: undefined,
          documentoUrl: undefined,
        };
      });

      onUpdateCausa({
        ...causa,
        checklistDebidoProceso: updatedChecklist,
        bitacora: [newLog, ...causa.bitacora],
        fechaUltimaActualizacion: nowDateOnly(),
      });
    },
    [causa, currentRole, getResponsableName, onUpdateCausa],
  );

  return {
    expandedStages,
    setExpandedStages,
    registeringItemId,
    setRegisteringItemId,
    regName,
    setRegName,
    regObservations,
    setRegObservations,
    regFileName,
    setRegFileName,
    regFile,
    regText,
    setRegText,
    regActionDate,
    setRegActionDate,
    documentScope,
    setDocumentScope,
    isSavingRegistration,
    registrationError,
    handleFileChange,
    handleStartRegister,
    handleSaveRegistration,
    handleResetRegistration,
    discardRegistrationDraft,
  };
}
