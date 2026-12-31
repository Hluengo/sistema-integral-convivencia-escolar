/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type SetStateAction,
} from "react";
import { z } from "zod";
import { useSessionDraftKey } from "@/shared/lib/hooks/useSessionDraftKey";
import {
  clearSessionDraft,
  readSessionDraft,
  writeSessionDraft,
} from "@/shared/lib/sessionDraft";
import { Check, Pencil, X } from "lucide-react";
import type { Annotation } from "@/shared/lib/types";
import { updateAnnotation } from "@/shared/api/services/annotations.service";
import { formatDate, SEVERITY_BADGE } from "./constants";
import Button from "@/shared/ui/Button";
import { toDateTimeLocalValue, toIsoDateTime } from "./annotationEditUtils";
import { useAuthStore } from "@/shared/lib/stores/authStore";
import {
  extractAnnotationCategory,
  formatAnnotationDisplayText,
  resolveAnnotationRegistrar,
} from "./annotationDisplay";

interface EditAnnotationsTabProps {
  studentId: string;
  annotations: Annotation[];
  onSaved: () => void | Promise<void>;
}

interface EditForm {
  text: string;
  date: string;
  type: Annotation["type"];
  registeredBy: string;
}

const editsDraftSchema = z
  .object({
    editingId: z.string().nullable(),
    edits: z.record(
      z.string(),
      z.object({
        text: z.string(),
        date: z.string(),
        type: z.enum(["Negativa", "Positiva", "Información"]),
        registeredBy: z.string(),
      }),
    ),
  })
  .partial();

const ANNOTATION_TYPES: Annotation["type"][] = [
  "Negativa",
  "Positiva",
  "Información",
];
function createEditForm(annotation: Annotation): EditForm {
  return {
    text: annotation.text,
    date: toDateTimeLocalValue(annotation.date),
    type: annotation.type,
    registeredBy: resolveAnnotationRegistrar(
      annotation.registered_by,
      annotation.text,
    ),
  };
}

export default function EditAnnotationsTab({
  studentId,
  annotations,
  onSaved,
}: EditAnnotationsTabProps) {
  const tenantId = useAuthStore((state) => state.tenantId);
  const draftKey = useSessionDraftKey("edit-annotations", studentId);
  const [draft, setDraft] = useState(() =>
    readSessionDraft(
      draftKey,
      {
        editingId: null as string | null,
        edits: {} as Record<string, EditForm>,
      },
      editsDraftSchema,
    ),
  );
  const editingId = draft.editingId;
  const form = editingId ? (draft.edits[editingId] ?? null) : null;
  const setForm = (update: SetStateAction<EditForm | null>) => {
    setDraft((current) => {
      if (!current.editingId) return current;
      const previous = current.edits[current.editingId] ?? null;
      const next = typeof update === "function" ? update(previous) : update;
      return next
        ? { ...current, edits: { ...current.edits, [current.editingId]: next } }
        : current;
    });
  };
  const suppressDraftWriteRef = useRef(false);
  useEffect(() => {
    if (suppressDraftWriteRef.current) {
      suppressDraftWriteRef.current = false;
      return;
    }
    writeSessionDraft(draftKey, draft);
  }, [draft, draftKey]);
  const discardDraft = () => {
    suppressDraftWriteRef.current = true;
    clearSessionDraft(draftKey);
    setDraft({ editingId: null, edits: {} });
    setError(null);
    setSuccessMessage(null);
  };
  const hasDraft = editingId !== null || Object.keys(draft.edits).length > 0;
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("Todas");
  const [query, setQuery] = useState("");
  const visibleAnnotations = useMemo(
    () =>
      annotations.filter(
        (a) =>
          (typeFilter === "Todas" || a.type === typeFilter) &&
          (query.trim() === "" ||
            a.text.toLowerCase().includes(query.trim().toLowerCase())),
      ),
    [annotations, typeFilter, query],
  );

  const startEditing = (annotation: Annotation) => {
    setDraft((current) => ({
      editingId: annotation.id,
      edits: {
        ...current.edits,
        [annotation.id]:
          current.edits[annotation.id] ?? createEditForm(annotation),
      },
    }));
    setError(null);
    setSuccessMessage(null);
  };

  const cancelEditing = () => {
    setDraft((current) => {
      const { [current.editingId ?? ""]: _discarded, ...edits } = current.edits;
      return { editingId: null, edits };
    });
    setError(null);
  };

  const saveChanges = async (annotation: Annotation) => {
    if (!form) return;
    if (!form.text.trim()) {
      setError("La anotación no puede quedar vacía.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await updateAnnotation(
        {
          id: annotation.id,
          text: form.text,
          date: toIsoDateTime(form.date),
          severity: annotation.severity,
          type: form.type,
          registeredBy: form.registeredBy,
        },
        tenantId!,
      );
      await onSaved();
      setDraft((current) => {
        if (
          JSON.stringify(current.edits[annotation.id]) !== JSON.stringify(form)
        )
          return current;
        const { [annotation.id]: _saved, ...edits } = current.edits;
        return {
          editingId:
            current.editingId === annotation.id ? null : current.editingId,
          edits,
        };
      });
      setSuccessMessage("Anotación actualizada correctamente.");
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo actualizar la anotación.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (annotations.length === 0) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center">
        <Pencil
          className="mx-auto size-8 text-neutral-300"
          aria-hidden="true"
        />
        <p className="mt-3 font-semibold text-neutral-700">
          No hay anotaciones para editar
        </p>
        <p className="mt-1 text-sm text-neutral-500">
          Los registros nuevos aparecerán aquí después de confirmarlos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-bold text-lg text-neutral-900">
          Editar anotaciones registradas
        </h3>
        <p className="mt-1 text-sm text-neutral-500">
          Corrige el texto, tipo, fecha o responsable. Esta acción no elimina
          registros ni modifica archivos asociados.
        </p>
        {hasDraft && (
          <Button
            variant="secondary"
            onClick={discardDraft}
            disabled={isSaving}
            className="mt-3 rounded-lg px-3 py-2"
          >
            Descartar borrador
          </Button>
        )}
      </div>

      <div aria-live="polite">
        {successMessage && (
          <p className="rounded-lg border border-leve-200 bg-leve-50 px-4 py-3 text-leve-700 text-sm">
            {successMessage}
          </p>
        )}
        {error && (
          <p
            className="rounded-lg border border-gravisima-200 bg-gravisima-50 px-4 py-3 text-gravisima-700 text-sm"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm">
          <span className="sr-only" id="annotation-search-label">
            Buscar en anotaciones
          </span>
          <input
            aria-labelledby="annotation-search-label"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por texto…"
            className="w-full bg-transparent outline-none placeholder:text-neutral-500"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <span className="sr-only">Filtrar por tipo</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
          >
            {["Todas", ...ANNOTATION_TYPES].map((t) => (
              <option key={t} value={t}>
                {t === "Todas" ? "Todos los tipos" : t}
              </option>
            ))}
          </select>
        </label>
        <span className="text-xs text-neutral-500" role="status">
          {visibleAnnotations.length} de {annotations.length}
        </span>
      </div>

      <div className="space-y-3">
        {visibleAnnotations.map((annotation) => {
          const isEditing = editingId === annotation.id && form;
          const severityStyle = SEVERITY_BADGE[annotation.severity];
          const category = extractAnnotationCategory(annotation.text);
          const registrar = resolveAnnotationRegistrar(
            annotation.registered_by,
            annotation.text,
          );

          return (
            <article
              key={annotation.id}
              className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs"
            >
              {isEditing ? (
                <div className="space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block font-semibold text-neutral-700 text-sm">
                      Anotación
                    </span>
                    <textarea
                      aria-label="Texto de la anotación"
                      value={form.text}
                      onChange={(event) =>
                        setForm((current) =>
                          current
                            ? { ...current, text: event.target.value }
                            : current,
                        )
                      }
                      rows={4}
                      maxLength={4000}
                      className="w-full resize-y rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                      required
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block font-semibold text-neutral-700 text-sm">
                        Tipo
                      </span>
                      <select
                        value={form.type}
                        onChange={(event) =>
                          setForm((current) =>
                            current
                              ? {
                                  ...current,
                                  type: event.target
                                    .value as Annotation["type"],
                                }
                              : current,
                          )
                        }
                        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                      >
                        {ANNOTATION_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1.5 block font-semibold text-neutral-700 text-sm">
                        Fecha y hora
                      </span>
                      <input
                        aria-label="Fecha y hora de la anotación"
                        type="datetime-local"
                        value={form.date}
                        onChange={(event) =>
                          setForm((current) =>
                            current
                              ? { ...current, date: event.target.value }
                              : current,
                          )
                        }
                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                        required
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block font-semibold text-neutral-700 text-sm">
                      Registrada por
                    </span>
                    <input
                      aria-label="Responsable que registra la anotación"
                      type="text"
                      value={form.registeredBy}
                      onChange={(event) =>
                        setForm((current) =>
                          current
                            ? { ...current, registeredBy: event.target.value }
                            : current,
                        )
                      }
                      maxLength={120}
                      placeholder="Nombre de quien registra"
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                      required
                    />
                  </label>

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="secondary"
                      onClick={cancelEditing}
                      disabled={isSaving}
                      className="rounded-lg px-3 py-2"
                    >
                      <X className="size-4" aria-hidden="true" />
                      Cancelar
                    </Button>
                    <Button
                      onClick={() => void saveChanges(annotation)}
                      disabled={isSaving}
                      className="rounded-lg px-3 py-2 disabled:cursor-wait disabled:opacity-60"
                    >
                      <Check className="size-4" aria-hidden="true" />
                      {isSaving ? "Guardando…" : "Guardar cambios"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-neutral-100 px-2.5 py-1 font-semibold text-neutral-700 text-xs">
                        {annotation.type}
                      </span>
                      {category && (
                        <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 font-semibold text-brand-700 text-xs">
                          {category}
                        </span>
                      )}
                      {annotation.severity !== "Leve" && (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold text-xs ${severityStyle?.bg ?? "bg-neutral-100"} ${severityStyle?.text ?? "text-neutral-700"}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`size-1.5 rounded-full ${severityStyle?.dot ?? "bg-neutral-400"}`}
                          />
                          {annotation.severity}
                        </span>
                      )}
                      <span className="text-neutral-500 text-xs">
                        {formatDate(annotation.date)}
                      </span>
                    </div>
                    <div className="rounded-lg border border-neutral-100 bg-neutral-50 px-3.5 py-3">
                      <p className="mb-1 font-semibold text-neutral-500 text-11px uppercase tracking-wide">
                        Descripción de la anotación
                      </p>
                      <p className="whitespace-pre-wrap text-neutral-800 text-sm leading-relaxed">
                        {formatAnnotationDisplayText(annotation.text)}
                      </p>
                    </div>
                    {registrar && (
                      <p className="text-neutral-500 text-xs">
                        Registrada por {registrar}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditing(annotation)}
                    disabled={isSaving}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-neutral-200 text-neutral-500 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-50"
                    aria-label={`Editar anotación ${annotation.type} del ${formatDate(annotation.date)}`}
                    title="Editar esta anotación"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
