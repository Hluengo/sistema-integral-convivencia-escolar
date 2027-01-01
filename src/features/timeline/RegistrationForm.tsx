/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import type React from "react";
import type { ChecklistItem } from "../../shared/lib/types";
import { Upload, Check, Copy } from "lucide-react";
import Button from "../../shared/ui/Button";
import {
  DOCUMENT_UPLOAD_ACCEPT,
  DOCUMENT_UPLOAD_PLACEHOLDER,
} from "../../shared/api/services/storage.service";
import { useTimelineContext } from "../../shared/lib/useTimelineContext";

interface RegistrationFormProps {
  item: ChecklistItem;
  mode?: "register" | "edit";
  regName: string;
  setRegName: React.Dispatch<React.SetStateAction<string>>;
  regFileName: string;
  regObservations: string;
  setRegObservations: React.Dispatch<React.SetStateAction<string>>;
  regFile: File | null;
  regText: string;
  setRegText: React.Dispatch<React.SetStateAction<string>>;
  regActionDate: string;
  setRegActionDate: React.Dispatch<React.SetStateAction<string>>;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCancel: () => void;
  onDiscard?: () => void;
  onSubmit: () => void;
  isSaving: boolean;
  errorMessage: string | null;
}

export default function RegistrationForm({
  item,
  mode = "register",
  regName,
  setRegName,
  regFileName,
  regObservations,
  setRegObservations,
  regFile,
  regText,
  setRegText,
  regActionDate,
  setRegActionDate,
  handleFileChange,
  onCancel,
  onDiscard,
  onSubmit,
  isSaving,
  errorMessage,
}: RegistrationFormProps) {
  const isEditing = mode === "edit";
  const isManualClosureNotice = item.id === "chk_seg_5";
  const [copied, setCopied] = useState(false);
  const { causa, documentScope, setDocumentScope } = useTimelineContext();

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-info-200 bg-white p-4 text-left shadow-xs sm:p-5">
      <div className="flex items-center justify-between border-neutral-100 border-b pb-1.5">
        <span className="font-semibold text-neutral-900 text-sm">
          {isManualClosureNotice
            ? "Confirmar que la comunicación ya fue enviada"
            : isEditing
              ? "Rectificación oficial"
              : "Registro oficial"}
        </span>
      </div>

      {isManualClosureNotice && (
        <div
          role="status"
          className="rounded-xl border border-grave-300 bg-grave-50 p-3 text-grave-900"
        >
          <p className="font-bold text-sm">
            Este paso no envía el correo automáticamente.
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs">
            <li>Copia el texto base que aparece en Observaciones.</li>
            <li>Envíalo manualmente al apoderado denunciante.</li>
            <li>Vuelve aquí y confirma que ya fue enviado.</li>
          </ol>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,0.8fr)_10rem_minmax(0,1.25fr)]">
        <div>
          <label
            htmlFor={`reg-name-${item.id}`}
            className="block font-semibold text-neutral-700 text-[13px]"
          >
            Responsable:
          </label>
          <input
            id={`reg-name-${item.id}`}
            type="text"
            spellCheck={false}
            className="mt-1 min-h-11 w-full rounded-lg border border-border-default bg-white px-3 py-2 font-medium text-neutral-800 text-sm placeholder:text-neutral-600 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            aria-label="Nombre del responsable"
            required={isManualClosureNotice}
          />
        </div>

        <div>
          <label
            htmlFor={`reg-date-${item.id}`}
            className="block font-semibold text-neutral-700 text-[13px]"
          >
            Fecha de la acción:
          </label>
          <input
            id={`reg-date-${item.id}`}
            aria-label="Fecha de la acción"
            type="date"
            value={regActionDate}
            onChange={(event) => setRegActionDate(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-border-default bg-white px-3 font-medium text-neutral-800 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          />
        </div>

        <div>
          <span
            id={`reg-file-label-${item.id}`}
            className="block font-semibold text-neutral-700 text-[13px]"
          >
            Documento de respaldo (obligatorio):
          </span>
          <div className="relative mt-1 flex items-center justify-center rounded-lg border-2 border-neutral-300 border-dashed bg-neutral-50/50 px-2 py-1.5 transition-colors hover:bg-neutral-50">
            <label
              htmlFor={`reg-file-${item.id}`}
              className="flex cursor-pointer items-center gap-1.5 font-medium text-11px text-neutral-600"
            >
              <Upload
                className="h-3.5 w-3.5 text-neutral-500"
                aria-hidden="true"
              />
              {regFileName || DOCUMENT_UPLOAD_PLACEHOLDER}
              <input
                id={`reg-file-${item.id}`}
                type="file"
                onChange={handleFileChange}
                className="sr-only"
                accept={DOCUMENT_UPLOAD_ACCEPT}
                aria-labelledby={`reg-file-label-${item.id}`}
              />
            </label>
          </div>
          <label>
            <span className="block font-semibold text-neutral-600 text-xs">
              O pegar texto como respaldo obligatorio
            </span>
            <textarea
              aria-label="Texto del documento de respaldo"
              value={regText}
              onChange={(event) => setRegText(event.target.value)}
              rows={4}
              placeholder="Pega aquí el contenido de la evidencia..."
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white p-2 font-medium text-neutral-800 text-xs placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </label>
        </div>
      </div>

      <div>
        <label
          htmlFor={`reg-obs-${item.id}`}
          className="block font-semibold text-neutral-700 text-xs"
        >
          {isManualClosureNotice
            ? "Texto base del correo al apoderado denunciante:"
            : "Observaciones:"}
        </label>
        <textarea
          id={`reg-obs-${item.id}`}
          aria-label="Observaciones"
          placeholder="Detalle de la actuación procesal..."
          value={regObservations}
          onChange={(event) => setRegObservations(event.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white p-1.5 font-medium text-neutral-800 text-xs placeholder-neutral-400 transition-colors focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        />
        {isManualClosureNotice && (
          <button
            type="button"
            className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 font-semibold text-brand-700 text-xs hover:bg-brand-100"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(regObservations)
                .then(() => setCopied(true));
            }}
          >
            <Copy className="size-3.5" aria-hidden="true" />
            {copied ? "Correo copiado" : "Copiar correo"}
          </button>
        )}
      </div>

      {causa.incidenteId && (
        <fieldset className="rounded-lg border border-brand-200 bg-brand-50/50 p-2.5">
          <legend className="font-semibold text-11px text-brand-800 uppercase">
            Visibilidad del hito
          </legend>
          <label
            htmlFor={`reg-share-${item.id}`}
            className="mt-1 flex min-h-11 cursor-pointer items-start gap-2 text-xs text-brand-950"
          >
            <input
              id={`reg-share-${item.id}`}
              aria-label="Compartir hito con el incidente grupal"
              type="checkbox"
              checked={documentScope === "incidente"}
              onChange={(event) =>
                setDocumentScope(event.target.checked ? "incidente" : "causa")
              }
              className="mt-0.5 h-5 w-5 rounded border-brand-300 text-brand-600 accent-brand-600 focus:ring-2 focus:ring-brand-500/20"
            />
            <span>
              Compartir este hito y su documento con el incidente grupal y sus
              expedientes vinculados.
            </span>
          </label>
        </fieldset>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-gravisima-200 bg-gravisima-50 p-2 text-11px text-gravisima-700"
        >
          {errorMessage}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-neutral-100 border-t pt-3">
        <span className="text-11px text-neutral-500">
          {isManualClosureNotice
            ? "Se registrará la confirmación con su respaldo; el sistema no enviará el correo."
            : "Adjunta un archivo o pega el texto de la actuación; es requisito para acreditar el hito en la bitácora."}
        </span>
        <div className="flex justify-end gap-2">
          {onDiscard && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDiscard}
              disabled={isSaving}
            >
              Descartar borrador
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={isSaving}
          >
            Cancelar
          </Button>
          <Button size="sm" onClick={onSubmit} disabled={isSaving}>
            {isSaving ? (
              <>Subiendo...</>
            ) : (
              <>
                {regFile ? (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isEditing
                  ? regFile
                    ? "Adjuntar y rectificar"
                    : "Guardar rectificación"
                  : isManualClosureNotice
                    ? "Confirmar que ya fue enviado"
                    : regFile
                      ? "Adjuntar y registrar"
                      : "Confirmar registro"}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
