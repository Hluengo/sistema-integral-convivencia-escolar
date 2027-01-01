/** @license SPDX-License-Identifier: Apache-2.0 */

import { useEffect, useState } from "react";
import type React from "react";
import {
  AlertTriangle,
  Download,
  FileText,
  History,
  Plus,
  Upload,
} from "lucide-react";
import {
  fetchExpedienteCompleto,
  buildExpedienteHistory,
} from "../../../shared/api/services/expediente.service";
import { createExpedienteEvent } from "../../../shared/api/services/expedienteEvents.service";
import { registerExpedienteDocument } from "../../../shared/api/services/expedienteDocuments.service";
import {
  DOCUMENT_UPLOAD_ACCEPT,
  DOCUMENT_UPLOAD_PLACEHOLDER,
  resolveDocumentOwnerId,
  uploadDocument,
} from "../../../shared/api/services/storage.service";
import { openDocument } from "../../../shared/api/services/storage.service";
import { formatChileDateTime } from "../../../shared/lib/dateTime";
import { getBaseChecklist } from "../../../shared/lib/data";
import { nowDateOnly } from "../../../shared/lib/dateUtils";
import type { Causa, ExpedienteHistoryEntry } from "../../../shared/lib/types";
import { useTimelineContext } from "../../../shared/lib/useTimelineContext";
import { validateActuacionResult } from "../../../shared/lib/actuacionEvidence";

const ACTUATION_TYPES = [
  ["recepcion", "Recepción de denuncia o antecedentes"],
  ["resguardo", "Evaluación de medidas de resguardo"],
  ["notificacion_inicio", "Notificación de inicio"],
  ["citacion", "Citación"],
  ["entrevista_descargos", "Entrevista o descargos"],
  ["diligencia", "Diligencia de investigación"],
  ["evidencia", "Incorporación de evidencia"],
  ["informe_investigacion", "Informe de investigación"],
  ["resolucion", "Resolución fundada"],
  ["comunicacion_decision", "Comunicación de la decisión"],
  ["reconsideracion", "Reconsideración o apelación"],
  ["seguimiento", "Ejecución, acompañamiento o seguimiento"],
  ["cierre", "Cierre del expediente"],
] as const;

const ACTUATION_RESULTS = [
  ["realizada", "Actuación realizada"],
  ["sin_comparecencia", "Citación realizada; sin comparecencia"],
  ["descargos_escritos", "Descargos presentados por escrito"],
  ["plazo_vencido_sin_recurso", "Plazo vencido sin presentación de recurso"],
  ["recurso_resuelto", "Recurso presentado y resuelto"],
  ["hecho_no_acreditado", "Hecho no acreditado"],
  ["documento_no_corresponde", "Documento no corresponde al caso"],
  ["medida_adoptada", "Medida de resguardo adoptada"],
  ["medida_no_adoptada", "Medida evaluada y no adoptada"],
] as const;

interface ExpedienteHistoryPanelProps {
  causa: Causa;
}

const STATUS_LABELS: Record<ExpedienteHistoryEntry["status"], string> = {
  vigente: "Vigente",
  rectificado: "Rectificado",
  invalidado: "Invalidado",
};

const MILESTONE_LABELS = new Map(
  [...getBaseChecklist(1), ...getBaseChecklist(2)].map((item) => [
    item.id,
    item.label,
  ]),
);

export default function ExpedienteHistoryPanel({
  causa,
}: ExpedienteHistoryPanelProps) {
  const { currentRole, privacyMode } = useTimelineContext();
  const [entries, setEntries] = useState<ExpedienteHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{
    field: "eventType" | "result" | "observations";
    message: string;
  } | null>(null);
  const [eventType, setEventType] =
    useState<(typeof ACTUATION_TYPES)[number][0]>("recepcion");
  const [result, setResult] =
    useState<(typeof ACTUATION_RESULTS)[number][0]>("realizada");
  const [occurredAt, setOccurredAt] = useState(nowDateOnly());
  const [responsible, setResponsible] = useState("");
  const [participants, setParticipants] = useState("");
  const [observations, setObservations] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);

  async function refreshHistory() {
    const expediente = await fetchExpedienteCompleto(causa.id);
    setEntries(buildExpedienteHistory(expediente));
  }

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    void fetchExpedienteCompleto(causa.id)
      .then((expediente) => {
        if (active) setEntries(buildExpedienteHistory(expediente));
      })
      .catch(() => {
        if (active) setError("No fue posible cargar el historial unificado.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [causa.id]);

  async function saveActuacion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const compatibilityError = validateActuacionResult(
      eventType,
      result as "realizada" | (typeof ACTUATION_RESULTS)[number][0],
    );
    if (compatibilityError) {
      setFieldError({ field: "result", message: compatibilityError });
      setFormError(compatibilityError);
      return;
    }
    if (
      eventType === "resguardo" &&
      result === "medida_no_adoptada" &&
      !observations.trim()
    ) {
      const message =
        "Describe la justificación de por qué se evaluó y no se adoptó la medida.";
      setFieldError({ field: "observations", message });
      setFormError(message);
      return;
    }
    setIsSaving(true);
    setFieldError(null);
    setFormError(null);
    let storagePath: string | undefined;
    try {
      if (attachment) {
        const ownerId = resolveDocumentOwnerId(
          causa.id,
          causa.incidenteId,
          "causa",
        );
        storagePath = await uploadDocument(ownerId, attachment, "documentos");
      }
      const outcomeLabel =
        ACTUATION_RESULTS.find(([value]) => value === result)?.[1] ?? result;
      const saved = await createExpedienteEvent({
        causaId: causa.id,
        incidenteId: causa.incidenteId,
        occurredAt: `${occurredAt}T12:00:00.000Z`,
        eventType,
        title:
          ACTUATION_TYPES.find(([value]) => value === eventType)?.[1] ??
          eventType,
        description: [
          `Resultado: ${outcomeLabel}`,
          observations.trim(),
          responsible.trim() ? `Responsable: ${responsible.trim()}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
        participants: participants
          .split(",")
          .map((person) => person.trim())
          .filter(Boolean),
        metadata: {
          result,
          responsibleName: responsible.trim() || null,
          hasAttachment: Boolean(storagePath),
        },
      });
      if (storagePath && attachment) {
        await registerExpedienteDocument({
          causaId: causa.id,
          incidenteId: causa.incidenteId,
          originalName: attachment.name,
          mimeType: attachment.type || "application/octet-stream",
          byteSize: attachment.size,
          storagePath,
          eventId: saved.id,
          origin: "interno",
          scope: "individual",
        });
      }
      await refreshHistory();
      setObservations("");
      setParticipants("");
      setAttachment(null);
      setIsFormOpen(false);
    } catch (saveError) {
      setFormError(
        saveError instanceof Error
          ? `${saveError.message}${storagePath ? " El archivo se cargó, pero podría no estar indexado en el expediente; revisa antes de volver a cargarlo." : ""}`
          : "No fue posible registrar la actuación.",
      );
      if (storagePath) {
        await refreshHistory().catch(() => undefined);
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section aria-labelledby="expediente-history-title" className="space-y-3">
      <div className="flex items-start gap-2.5">
        <span
          className="rounded-lg bg-brand-100 p-1.5 text-brand-700"
          aria-hidden="true"
        >
          <History className="size-4" />
        </span>
        <div>
          <h3
            id="expediente-history-title"
            className="font-semibold text-neutral-900 text-sm"
          >
            Historial cronológico unificado
          </h3>
          <p className="mt-0.5 text-neutral-600 text-xs">
            Actuaciones, avances y registros compartidos ordenados por fecha del
            hecho.{" "}
            {privacyMode &&
              "Los textos libres y participantes se ocultan en pantalla; este modo protege la visualización y no sustituye los permisos de acceso."}
          </p>
        </div>
      </div>

      {currentRole !== "docente" && (
        <section className="rounded-xl border border-brand-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-semibold text-neutral-900 text-sm">
                Registro de actuaciones
              </h4>
              <p className="mt-1 text-neutral-600 text-xs">
                Registra lo ocurrido y su resultado. El hito de la ruta no
                sustituye este antecedente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsFormOpen((open) => !open)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-800"
              aria-expanded={isFormOpen}
            >
              <Plus className="size-4" aria-hidden="true" />
              {isFormOpen ? "Cerrar formulario" : "Registrar actuación"}
            </button>
          </div>
          {isFormOpen && (
            <form
              onSubmit={(event) => void saveActuacion(event)}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <label className="space-y-1 text-xs font-semibold text-neutral-700">
                Actuación
                <select
                  value={eventType}
                  onChange={(event) => {
                    setEventType(event.target.value as typeof eventType);
                    setFieldError(null);
                    setFormError(null);
                  }}
                  aria-invalid={fieldError?.field === "eventType"}
                  aria-describedby={
                    fieldError?.field === "eventType"
                      ? "actuation-type-error"
                      : undefined
                  }
                  className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm"
                >
                  {ACTUATION_TYPES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                {fieldError?.field === "eventType" && (
                  <span
                    id="actuation-type-error"
                    role="alert"
                    className="block font-medium text-red-700"
                  >
                    {fieldError.message}
                  </span>
                )}
              </label>
              <label className="space-y-1 text-xs font-semibold text-neutral-700">
                Resultado registrado
                <select
                  value={result}
                  aria-invalid={fieldError?.field === "result"}
                  aria-describedby={
                    fieldError?.field === "result"
                      ? "actuation-result-error"
                      : undefined
                  }
                  onChange={(event) => {
                    setResult(event.target.value as typeof result);
                    setFieldError(null);
                    setFormError(null);
                  }}
                  className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm"
                >
                  {ACTUATION_RESULTS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                {fieldError?.field === "result" && (
                  <span
                    id="actuation-result-error"
                    role="alert"
                    className="block font-medium text-red-700"
                  >
                    {fieldError.message}
                  </span>
                )}
              </label>
              <label className="space-y-1 text-xs font-semibold text-neutral-700">
                Fecha de la actuación
                <input
                  aria-label="Fecha de la actuación"
                  type="date"
                  required
                  value={occurredAt}
                  onChange={(event) => setOccurredAt(event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-neutral-700">
                Responsable
                <input
                  aria-label="Responsable de la actuación"
                  required
                  value={responsible}
                  onChange={(event) => setResponsible(event.target.value)}
                  maxLength={200}
                  className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm"
                  placeholder="Nombre o cargo"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-neutral-700 sm:col-span-2">
                Participantes
                <input
                  aria-label="Participantes de la actuación"
                  value={participants}
                  onChange={(event) => setParticipants(event.target.value)}
                  maxLength={1000}
                  className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm"
                  placeholder="Separados por coma"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-neutral-700 sm:col-span-2">
                Observaciones y antecedentes
                <textarea
                  aria-label="Observaciones y antecedentes"
                  value={observations}
                  onChange={(event) => {
                    setObservations(event.target.value);
                    if (fieldError?.field === "observations") {
                      setFieldError(null);
                      setFormError(null);
                    }
                  }}
                  aria-invalid={fieldError?.field === "observations"}
                  aria-describedby={
                    fieldError?.field === "observations"
                      ? "actuation-observations-error"
                      : undefined
                  }
                  maxLength={4000}
                  rows={3}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  placeholder="Describe brevemente lo realizado y su resultado. No marques como realizada una actuación que no ocurrió."
                />
                {fieldError?.field === "observations" && (
                  <span
                    id="actuation-observations-error"
                    role="alert"
                    className="block font-medium text-red-700"
                  >
                    {fieldError.message}
                  </span>
                )}
              </label>
              <label className="space-y-1 text-xs font-semibold text-neutral-700 sm:col-span-2">
                Respaldo disponible (opcional)
                <span className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-neutral-300 px-3 py-2 text-neutral-600">
                  <Upload className="size-4" aria-hidden="true" />
                  <span className="truncate">
                    {attachment?.name ?? DOCUMENT_UPLOAD_PLACEHOLDER}
                  </span>
                  <input
                    aria-label="Archivo de respaldo de la actuación"
                    type="file"
                    accept={DOCUMENT_UPLOAD_ACCEPT}
                    className="sr-only"
                    onChange={(event) =>
                      setAttachment(event.target.files?.[0] ?? null)
                    }
                  />
                </span>
              </label>
              {result === "medida_no_adoptada" && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 sm:col-span-2">
                  Registra la evaluación y su justificación. Este resultado no
                  significa que se haya adoptado una medida.
                </p>
              )}
              {formError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 sm:col-span-2"
                >
                  {formError}
                </p>
              )}
              <div className="flex justify-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-11 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {isSaving ? "Guardando…" : "Guardar actuación"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {isLoading && (
        <p className="rounded-lg border border-neutral-150 bg-white p-4 text-sm text-neutral-600">
          Cargando historial…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-grave-200 bg-grave-50 p-4 text-sm text-grave-800"
        >
          {error}
        </p>
      )}
      {!isLoading &&
        !error &&
        (entries.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs text-neutral-600">
              Mostrando{" "}
              <strong className="text-neutral-700">{entries.length}</strong> de{" "}
              {entries.length} registros.
            </p>
            {entries.map((entry) => {
              const [fecha, hora] = formatChileDateTime(entry.occurredAt)
                .split(",")
                .map((part) => part.trim());
              return (
                <article
                  key={entry.id}
                  className={`rounded-lg border p-5 shadow-sm ${entry.status === "invalidado" ? "border-grave-200 bg-grave-50/60" : entry.status === "rectificado" ? "border-warning-200 bg-warning-50/50" : "border-neutral-150 bg-white"}`}
                >
                  <div className="flex flex-col gap-6 md:flex-row">
                    <div className="shrink-0 border-b border-neutral-100 pb-2 md:w-32 md:border-b-0 md:border-r md:pb-0 md:pr-4">
                      <span className="block font-mono text-xs font-medium text-neutral-600">
                        {fecha}
                      </span>
                      {hora && (
                        <span className="mt-0.5 block font-mono text-11px text-neutral-500">
                          {hora}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-neutral-900 text-sm">
                          {privacyMode ? "Actuación protegida" : entry.title}
                        </h4>
                        <span className="rounded border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 font-medium text-11px text-neutral-600">
                          {entry.type}
                        </span>
                        <span className="rounded border border-brand-200 bg-brand-50 px-1.5 py-0.5 font-medium text-11px text-brand-700">
                          {entry.origin === "grupal" ? "Grupal" : "Individual"}
                        </span>
                        <span className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-medium text-11px text-neutral-600">
                          {STATUS_LABELS[entry.status]}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed text-neutral-600 text-xs">
                        {privacyMode
                          ? "Descripción protegida"
                          : entry.description}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-11px text-neutral-500">
                        {entry.responsible && (
                          <span>
                            Responsable:{" "}
                            {privacyMode ? "Protegido" : entry.responsible}
                          </span>
                        )}
                        {entry.participants.length > 0 && (
                          <span>
                            Participantes:{" "}
                            {privacyMode
                              ? "Protegidos"
                              : entry.participants.join(", ")}
                          </span>
                        )}
                        {entry.milestoneId && (
                          <span title={entry.milestoneId}>
                            Hito:{" "}
                            {MILESTONE_LABELS.get(entry.milestoneId) ??
                              entry.milestoneId}
                          </span>
                        )}
                        {entry.hechoId && (
                          <span title={entry.hechoId}>Hecho vinculado</span>
                        )}
                        {entry.recordedAt &&
                          entry.recordedAt !== entry.occurredAt && (
                            <span>
                              Registrado:{" "}
                              {formatChileDateTime(entry.recordedAt)}
                            </span>
                          )}
                      </div>
                      {entry.documentNames.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {entry.documentNames.map((name, index) => {
                            const path = entry.documentPaths[index];
                            return path && !privacyMode ? (
                              <button
                                key={`${path}-${name}`}
                                type="button"
                                onClick={() => void openDocument(path)}
                                className="inline-flex items-center gap-1.5 text-11px font-medium text-brand-700 hover:underline"
                              >
                                <FileText
                                  className="size-3"
                                  aria-hidden="true"
                                />
                                {privacyMode ? "Documento adjunto" : name}
                                <Download
                                  className="size-3"
                                  aria-hidden="true"
                                />
                              </button>
                            ) : (
                              <span
                                key={name}
                                className="inline-flex items-center gap-1.5 text-11px font-medium text-neutral-600"
                              >
                                <FileText
                                  className="size-3"
                                  aria-hidden="true"
                                />
                                {privacyMode ? "Documento adjunto" : name}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      {entry.source === "event" &&
                        entry.documentNames.length === 0 && (
                          <p className="mt-2 text-11px font-medium text-amber-800">
                            Este registro no incluye un adjunto digital. Revisa
                            los antecedentes disponibles antes de concluir que
                            no existe respaldo.
                          </p>
                        )}
                      {entry.correctionReason && (
                        <p className="mt-2 flex items-start gap-1.5 text-11px text-grave-800">
                          <AlertTriangle
                            className="mt-0.5 size-3 shrink-0"
                            aria-hidden="true"
                          />
                          {privacyMode
                            ? "Motivo de rectificación protegido"
                            : entry.correctionReason}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="rounded-lg border border-neutral-150 bg-white p-6 text-center text-sm text-neutral-500">
            No hay registros en el historial.
          </p>
        ))}
    </section>
  );
}
