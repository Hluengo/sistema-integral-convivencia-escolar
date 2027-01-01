/** @license SPDX-License-Identifier: Apache-2.0 */

import { memo, useMemo, useState } from "react";
import type { Causa, BitacoraEntry } from "../../shared/lib/types";
import {
  Bell,
  Calendar,
  Download,
  File,
  FileText,
  Handshake,
  History,
  Mail,
  MessageSquare,
  NotebookPen,
  Phone,
  Scale,
  Search,
  Upload,
} from "lucide-react";
import {
  DOCUMENT_UPLOAD_ACCEPT,
  DOCUMENT_UPLOAD_PLACEHOLDER,
  openDocument,
} from "../../shared/api/services/storage.service";
import { formatChileDateTime } from "../../shared/lib/dateTime";
import HistoryEntryForm from "../../shared/ui/HistoryEntryForm";
import { useSessionDraftKey } from "../../shared/lib/hooks/useSessionDraftKey";
import { useTimelineContext } from "../../shared/lib/useTimelineContext";

interface BitacoraTabProps {
  causa: Causa;
  showChronology?: boolean;
  manualFormOpen?: boolean;
  onManualFormOpenChange?: (open: boolean) => void;
}

const ENTRY_STYLE: Record<
  BitacoraEntry["tipo"],
  { tone: string; Icon: typeof History; label: string }
> = {
  Entrevista: {
    tone: "bg-brand-50 text-brand-700 border-brand-200",
    Icon: NotebookPen,
    label: "Entrevista",
  },
  Evidencia: {
    tone: "bg-amber-50 text-amber-700 border-amber-200",
    Icon: FileText,
    label: "Evidencia",
  },
  Notificación: {
    tone: "bg-purple-50 text-purple-700 border-purple-200",
    Icon: Bell,
    label: "Notificación",
  },
  Mediación: {
    tone: "bg-teal-50 text-teal-700 border-teal-200",
    Icon: Handshake,
    label: "Mediación",
  },
  Resolución: {
    tone: "bg-brand-50 text-brand-700 border-brand-200",
    Icon: Scale,
    label: "Resolución",
  },
  Citación: {
    tone: "bg-brand-50 text-brand-700 border-brand-200",
    Icon: Calendar,
    label: "Citación",
  },
  Correo: {
    tone: "bg-blue-50 text-blue-700 border-blue-200",
    Icon: Mail,
    label: "Correo",
  },
  Descargo: {
    tone: "bg-orange-50 text-orange-700 border-orange-200",
    Icon: MessageSquare,
    label: "Descargo",
  },
  Otro: {
    tone: "bg-neutral-100 text-neutral-700 border-neutral-150",
    Icon: History,
    label: "Otro",
  },
};

function getEffectiveEntryType(entry: BitacoraEntry): BitacoraEntry["tipo"] {
  if (
    entry.tipo === "Notificación" &&
    /(?:registro|rectificación) de hito:.*entrevista/i.test(entry.titulo)
  ) {
    return "Entrevista";
  }
  return entry.tipo;
}

const FILTER_OPTIONS: Array<{
  id: BitacoraEntry["tipo"] | "Todos";
  label: string;
}> = [
  { id: "Todos", label: "Todos" },
  { id: "Notificación", label: "Notificaciones" },
  { id: "Citación", label: "Citaciones" },
  { id: "Entrevista", label: "Entrevistas" },
  { id: "Descargo", label: "Descargos" },
  { id: "Mediación", label: "Mediaciones" },
  { id: "Correo", label: "Correos" },
  { id: "Evidencia", label: "Evidencias" },
  { id: "Resolución", label: "Resoluciones" },
];

export default memo(function BitacoraTab(props: BitacoraTabProps) {
  const draftKey = useSessionDraftKey("causa-history", props.causa.id);
  return (
    <BitacoraTabContent
      key={draftKey ?? "unverified"}
      {...props}
      draftKey={draftKey}
    />
  );
});

const BitacoraTabContent = memo(function BitacoraTabContent({
  causa,
  draftKey,
  showChronology = true,
  manualFormOpen,
  onManualFormOpenChange,
}: BitacoraTabProps & { draftKey: string | null }) {
  const {
    currentRole,
    createManualLog: onCreateManualEntry,
    isCreatingManualLog: isSavingManualEntry,
    manualLogError: manualEntryError,
    resetManualLogError: onResetManualEntryError,
    privacyMode,
  } = useTimelineContext();
  const [manualFile, setManualFile] = useState<File | null>(null);
  const [filter, setFilter] = useState<BitacoraEntry["tipo"] | "Todos">(
    "Todos",
  );
  const [search, setSearch] = useState("");

  const entries = useMemo(
    () =>
      [...causa.bitacora].sort(
        (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime(),
      ),
    [causa.bitacora],
  );

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      const effectiveType = getEffectiveEntryType(e);
      if (filter !== "Todos" && effectiveType !== filter) {
        // Descargo puede venir como Otro con "descargo" en título
        if (
          filter === "Descargo" &&
          effectiveType === "Otro" &&
          /descargo/i.test(e.titulo + e.descripcion)
        )
          return true;
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        e.titulo.toLowerCase().includes(q) ||
        e.descripcion.toLowerCase().includes(q) ||
        e.participantes.join(",").toLowerCase().includes(q)
      );
    });
  }, [entries, filter, search]);

  return (
    <div className="space-y-4">
      {showChronology && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setFilter(opt.id as BitacoraEntry["tipo"] | "Todos")
                }
                className={`min-h-11 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  filter === opt.id
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-neutral-150 bg-white text-neutral-600 hover:bg-neutral-50"
                }`}
                aria-pressed={filter === opt.id}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            {causa.apoderadoEmail && (
              <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 sm:self-center">
                <Mail className="size-3.5" /> Apoderado:{" "}
                {privacyMode ? "correo protegido" : causa.apoderadoEmail}
              </span>
            )}
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-neutral-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en comunicaciones…"
                className="min-h-11 w-full rounded-lg border border-neutral-150 bg-white py-2 pl-8 pr-3 text-sm outline-none placeholder:text-neutral-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                aria-label="Buscar en comunicaciones"
              />
            </div>
          </div>
        </div>
      )}

      {/* Form registro — renombrado */}
      {currentRole !== "docente" && (
        <HistoryEntryForm
          idPrefix="causa-history"
          draftKey={draftKey}
          isSaving={isSavingManualEntry}
          error={manualEntryError}
          open={manualFormOpen}
          onOpenChange={onManualFormOpenChange}
          helperText="Registra una comunicación. Quedará en la cronología y puede compartirse con el incidente grupal."
          onSave={(values) =>
            onCreateManualEntry({ ...values, documentFile: manualFile })
          }
          onResetError={onResetManualEntryError}
          onClose={() => setManualFile(null)}
          additionalFields={(values, updateValues) => (
            <details
              open
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5"
            >
              <summary className="cursor-pointer font-semibold text-neutral-700 text-sm">
                Detalles del registro
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="block font-semibold text-neutral-700 text-sm">
                    Tipo
                  </span>
                  <select
                    aria-label="Tipo"
                    value={values.type}
                    onChange={(event) =>
                      updateValues({
                        type: event.target.value as BitacoraEntry["tipo"],
                      })
                    }
                    className="min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-neutral-900 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                  >
                    <option value="Entrevista">Entrevista</option>
                    <option value="Evidencia">Evidencia</option>
                    <option value="Notificación">Notificación</option>
                    <option value="Citación">Citación</option>
                    <option value="Correo">Correo</option>
                    <option value="Descargo">Descargo</option>
                    <option value="Mediación">Mediación</option>
                    <option value="Resolución">Resolución</option>
                    <option value="Otro">Otro</option>
                  </select>
                </label>
                <label className="space-y-1.5">
                  <span className="block font-semibold text-neutral-700 text-sm">
                    Participantes / destinatarios
                  </span>
                  <input
                    aria-label="Participantes"
                    type="text"
                    spellCheck={false}
                    value={values.participants}
                    onChange={(event) =>
                      updateValues({ participants: event.target.value })
                    }
                    placeholder="Ej: Apoderado, estudiante, inspector"
                    className="min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-neutral-900 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                  />
                </label>
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="block font-semibold text-neutral-700 text-sm">
                    Documento de respaldo
                  </span>
                  <span className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 px-3 py-2.5 text-neutral-600 text-sm transition hover:border-brand-300 hover:bg-brand-50/40">
                    <Upload
                      className="h-4 w-4 text-brand-600"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {manualFile?.name || DOCUMENT_UPLOAD_PLACEHOLDER}
                    </span>
                    <input
                      aria-label="Documento de respaldo"
                      type="file"
                      className="sr-only"
                      accept={DOCUMENT_UPLOAD_ACCEPT}
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setManualFile(file);
                        onResetManualEntryError();
                      }}
                    />
                  </span>
                </label>
                {causa.incidenteId && (
                  <label
                    htmlFor="manual-log-share"
                    className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border border-brand-200 bg-brand-50/50 p-2.5 text-xs text-brand-950 sm:col-span-2"
                  >
                    <input
                      id="manual-log-share"
                      aria-label="Compartir avance con el incidente grupal"
                      type="checkbox"
                      checked={values.documentScope === "incidente"}
                      onChange={(event) =>
                        updateValues({
                          documentScope: event.target.checked
                            ? "incidente"
                            : "causa",
                        })
                      }
                      className="mt-0.5 h-5 w-5 rounded border-brand-300 text-brand-600 accent-brand-600 focus:ring-2 focus:ring-brand-500/20"
                    />
                    <span>
                      Compartir esta comunicación y su documento con el
                      incidente grupal.
                    </span>
                  </label>
                )}
              </div>
            </details>
          )}
        />
      )}

      {/* Cronología */}
      {showChronology &&
        (filtered.length > 0 ? (
          <div className="space-y-3">
            <p className="text-xs text-neutral-600">
              Mostrando{" "}
              <strong className="text-neutral-700">{filtered.length}</strong> de{" "}
              {entries.length} comunicaciones
              {filter !== "Todos" ? ` · filtro: ${filter}` : ""}
            </p>
            {filtered.map((entry) => {
              const effectiveType = getEffectiveEntryType(entry);
              const style = ENTRY_STYLE[effectiveType] ?? ENTRY_STYLE.Otro;
              const Icon = style.Icon;
              const isNotificacion = effectiveType === "Notificación";
              const hasCorreo = effectiveType === "Correo";
              return (
                <article
                  key={entry.id}
                  className="flex gap-3 rounded-xl border border-neutral-150 bg-white p-4 shadow-xs"
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${style.tone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-neutral-900">
                            {privacyMode ? "Registro protegido" : entry.titulo}
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-11px font-semibold ${style.tone}`}
                        >
                          {style.label}
                        </span>
                        {isNotificacion && causa.apoderadoEmail && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-11px font-medium text-blue-700">
                            <Mail className="size-3" />{" "}
                            {privacyMode
                              ? "Enviado a correo protegido"
                              : `Enviado a ${causa.apoderadoEmail}`}
                          </span>
                        )}
                        {hasCorreo && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-11px font-medium text-emerald-700">
                            <Phone className="size-3" /> Correo registrado
                          </span>
                        )}
                      </div>
                      <span className="text-neutral-500 text-xs">
                        {formatChileDateTime(entry.fecha)}
                      </span>
                    </div>
                    {entry.causaOrigenId &&
                      entry.causaOrigenId !== causa.id && (
                        <p className="mt-1 inline-flex rounded-full border border-info-200 bg-info-50 px-2 py-0.5 text-11px font-semibold text-info-800">
                          Registro grupal heredado · solo lectura
                        </p>
                      )}
                    <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-600">
                      {privacyMode
                        ? "Descripción protegida"
                        : entry.descripcion}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-neutral-500 text-xs">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {privacyMode
                        ? "Participantes protegidos"
                        : entry.participantes.length > 0
                        ? entry.participantes.join(", ")
                        : "Sin participantes"}
                    </p>
                    {entry.documentoAdjunto && (
                      <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-2 text-xs">
                        <File
                          className="h-3.5 w-3.5 shrink-0 text-brand-700"
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium text-brand-700">
                          Documento adjunto
                        </span>
                        {privacyMode ? (
                          <span className="ml-auto px-2 font-medium text-brand-700">
                            Documento protegido
                          </span>
                        ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (entry.documentoAdjunto)
                              void openDocument(entry.documentoAdjunto);
                          }}
                          className="ml-auto flex min-h-11 shrink-0 items-center gap-1 px-2 font-semibold text-brand-600 hover:underline"
                          aria-label="Ver documento adjunto"
                        >
                          <Download
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />{" "}
                          Ver
                        </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-neutral-150 bg-white p-8 text-center shadow-xs">
            <History
              className="mx-auto mb-3 h-12 w-12 text-neutral-200"
              aria-hidden="true"
            />
            <p className="text-sm text-neutral-500">
              {entries.length === 0
                ? "No hay comunicaciones registradas. Registra la primera notificación o entrevista."
                : `Sin resultados para "${search}" en ${filter}.`}
            </p>
          </div>
        ))}
    </div>
  );
});
