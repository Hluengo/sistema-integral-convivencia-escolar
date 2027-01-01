/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, FileUp, LockKeyhole } from "lucide-react";
import type { Causa } from "../../shared/lib/types";
import {
  DOCUMENT_UPLOAD_ACCEPT,
  DOCUMENT_UPLOAD_HELPER_TEXT,
  uploadDocument,
} from "../../shared/api/services/storage.service";
import Button from "../../shared/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../shared/ui/Dialog";
import { buildForceClosedCausa } from "./forceCloseCausa";
import {
  fetchHechoEvidencias,
  fetchHechos,
} from "../../shared/api/services/hechos.service";
import { fetchReconsideraciones } from "../../shared/api/services/reconsideracion.service";
import { fetchSeguimiento } from "../../shared/api/services/seguimiento.service";
import { fetchExpedienteEvents } from "../../shared/api/services/expedienteEvents.service";
import { auditarExpediente } from "../../shared/lib/auditoria";
import {
  clearSessionDraft,
  registerSessionDraftSave,
  readSessionDraft,
  writeSessionDraft,
} from "../../shared/lib/sessionDraft";
import { useSessionDraftKey } from "../../shared/lib/hooks/useSessionDraftKey";
import { serializeCausaCore } from "../../shared/lib/hooks/causaPersistence";

const forceCloseDraftSchema = z
  .object({ responsable: z.string(), titulo: z.string(), motivo: z.string() })
  .partial();

interface ForceCloseCausaDialogProps {
  causa: Causa;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (causa: Causa) => void;
}

export default function ForceCloseCausaDialog({
  causa,
  open,
  onOpenChange,
  onConfirm,
}: ForceCloseCausaDialogProps) {
  const draftKey = useSessionDraftKey("force-close", causa.id);
  const defaultDraft = {
    responsable: causa.responsable.split(" (")[0].trim(),
    titulo: "Cierre anticipado fundado",
    motivo: "",
  };
  const draft = readSessionDraft(draftKey, defaultDraft, forceCloseDraftSchema);
  const [responsable, setResponsable] = useState(draft.responsable);
  const [titulo, setTitulo] = useState(draft.titulo);
  const [motivo, setMotivo] = useState(draft.motivo);
  const [informe, setInforme] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [ackRisk, setAckRisk] = useState(false);
  const suppressDraftWriteRef = useRef(false);
  const [draftResetVersion, setDraftResetVersion] = useState(0);

  useEffect(() => {
    if (suppressDraftWriteRef.current) {
      suppressDraftWriteRef.current = false;
      return;
    }
    writeSessionDraft(draftKey, { responsable, titulo, motivo });
  }, [draftKey, draftResetVersion, motivo, responsable, titulo]);

  const discardDraft = () => {
    suppressDraftWriteRef.current = true;
    clearSessionDraft(draftKey);
    setResponsable(defaultDraft.responsable);
    setTitulo(defaultDraft.titulo);
    setMotivo(defaultDraft.motivo);
    setInforme(null);
    setError("");
    setAckRisk(false);
    setDraftResetVersion((version) => version + 1);
  };

  useEffect(() => {
    if (!open) setAckRisk(false);
  }, [open]);

  const hechosQuery = useQuery({
    queryKey: ["hechos", causa.id, "forceClose"],
    queryFn: () => fetchHechos(causa.id),
    enabled: open,
  });
  const vinculosQuery = useQuery({
    queryKey: ["hecho_evidencias", causa.id, "forceClose"],
    queryFn: () => fetchHechoEvidencias(causa.id),
    enabled: open,
  });
  const reconsideracionesQuery = useQuery({
    queryKey: ["reconsideraciones", causa.id, "forceClose"],
    queryFn: () => fetchReconsideraciones(causa.id),
    enabled: open,
  });
  const seguimientoQuery = useQuery({
    queryKey: ["seguimiento", causa.id, "forceClose"],
    queryFn: () => fetchSeguimiento(causa.id),
    enabled: open,
  });
  const actuacionesQuery = useQuery({
    queryKey: ["expediente_events", causa.id, "forceClose"],
    queryFn: () => fetchExpedienteEvents(causa.id, causa.incidenteId),
    enabled: open,
  });
  const audit = auditarExpediente(
    causa,
    hechosQuery.data ?? [],
    vinculosQuery.data ?? [],
    {
      reconsideraciones: reconsideracionesQuery.data ?? [],
      seguimientos: (seguimientoQuery.data ?? []).map((record) => ({
        id: record.id,
        estado: record.estado,
        fecha: record.fecha_inicio,
        descripcion: record.descripcion,
        titulo: record.titulo,
        responsable: record.responsable,
        fechaFin: record.fecha_fin,
        cumplimiento: record.cumplimiento,
        evaluacion: record.evaluacion,
      })),
      actuaciones: actuacionesQuery.data ?? [],
    },
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!responsable.trim() || !titulo.trim() || !motivo.trim()) {
      setError(
        "Complete responsable, título y fundamento antes de cerrar la causa.",
      );
      return;
    }
    if (!audit.puedeCerrar && !ackRisk) {
      setError(
        "Confirme que revisó los antecedentes pendientes antes del cierre excepcional.",
      );
      return;
    }

    setIsSaving(true);
    try {
      const documentoAdjunto = informe
        ? await uploadDocument(causa.id, informe, "documentos")
        : undefined;
      const updated = buildForceClosedCausa(causa, {
        responsable,
        titulo,
        motivo,
        documentoAdjunto,
      });
      registerSessionDraftSave(draftKey, serializeCausaCore(updated));
      onConfirm(updated);
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No fue posible cerrar la causa.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => !isSaving && onOpenChange(nextOpen)}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader className="pr-10">
          <div>
            <DialogTitle className="flex items-center gap-2">
              <LockKeyhole
                className="size-5 text-gravisima-600"
                aria-hidden="true"
              />
              Cierre excepcional con fundamento
            </DialogTitle>
            <DialogDescription className="mt-1">
              El expediente {causa.id} pasará a cerrado. Sus hitos, documentos e
              investigación se conservarán y este cierre quedará registrado en
              Historial. Use esta opción solo si no puede completar el flujo
              normal. Esta revisión automatizada no certifica conformidad
              normativa ni sustituye la revisión profesional.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="force-close-responsable"
                className="mb-1.5 block font-semibold text-neutral-700 text-sm"
              >
                Responsable del cierre
              </label>
              <input
                id="force-close-responsable"
                aria-label="Responsable del cierre"
                value={responsable}
                onChange={(event) => setResponsable(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                autoComplete="name"
                required
              />
            </div>

            <div>
              <label
                htmlFor="force-close-title"
                className="mb-1.5 block font-semibold text-neutral-700 text-sm"
              >
                Título del cierre
              </label>
              <input
                id="force-close-title"
                aria-label="Título del cierre"
                value={titulo}
                onChange={(event) => setTitulo(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                required
              />
            </div>

            <div>
              <label
                htmlFor="force-close-reason"
                className="block font-semibold text-neutral-700 text-sm"
              >
                Motivo y fundamento
              </label>
              <textarea
                id="force-close-reason"
                aria-label="Motivo y fundamento"
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
                rows={6}
                className="mt-1.5 w-full resize-y rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                placeholder="Describa los antecedentes y la conclusión que justifican el cierre."
                required
              />
            </div>

            <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-4 transition hover:border-brand-300 hover:bg-brand-50/30">
              <label
                htmlFor="force-close-report"
                className="flex items-center gap-2 font-semibold text-neutral-700 text-sm"
              >
                <FileUp className="size-4 text-brand-600" aria-hidden="true" />
                Informe ad-hoc (opcional)
              </label>
              <span className="mt-1 block text-neutral-500 text-xs">
                {DOCUMENT_UPLOAD_HELPER_TEXT}
              </span>
              <input
                id="force-close-report"
                aria-label="Informe ad-hoc"
                type="file"
                accept={DOCUMENT_UPLOAD_ACCEPT}
                onChange={(event) =>
                  setInforme(event.target.files?.[0] ?? null)
                }
                className="mt-3 block w-full text-neutral-600 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-brand-700 file:text-xs"
              />
              {informe && (
                <span className="mt-2 block truncate text-neutral-600 text-xs">
                  {informe.name}
                </span>
              )}
            </div>

            {!audit.puedeCerrar && (
              <div
                role="alert"
                className="rounded-lg border border-grave-200 bg-grave-50 p-3 text-grave-800 text-xs"
              >
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="size-4" /> Revisión de antecedentes
                  - Con antecedente: {audit.documentadas}/{audit.total}
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {audit.advertencias.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={ackRisk}
                    onChange={(e) => setAckRisk(e.target.checked)}
                    className="h-5 w-5 rounded border-neutral-300 text-brand-600 accent-brand-600 focus:ring-2 focus:ring-brand-500/20"
                    aria-label="Confirmo que revisé los antecedentes pendientes antes del cierre excepcional"
                  />
                  Confirmo que revisé los antecedentes pendientes; el cierre
                  excepcional queda fundado en el motivo indicado
                </label>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-lg bg-gravisima-50 px-3 py-2 text-gravisima-700 text-sm"
              >
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={discardDraft}
              disabled={isSaving}
            >
              Descartar borrador
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={isSaving}
              disabled={!audit.puedeCerrar && !ackRisk}
            >
              Confirmar cierre
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
