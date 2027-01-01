/** @license SPDX-License-Identifier: Apache-2.0 */

import { memo } from "react";
import { ChevronRight, Clock, Shield } from "lucide-react";
import type { Causa, TipoInfraccion } from "../../shared/lib/types";
import { getCausaDeadline, getCausaStatus } from "./causaPresentation";
import { getCausaOperationalPhase } from "./causaOperationalSummary";
import { formatChileDate } from "../../shared/lib/dateTime";

interface CausasTableProps {
  causas: Causa[];
  privacyMode: boolean;
  onSelectCausa: (causa: Causa) => void;
}

const severityClasses: Record<TipoInfraccion, string> = {
  Leve: "bg-leve-100 text-leve-700",
  Grave: "bg-grave-100 text-grave-700",
  "Muy Grave": "bg-muygrave-100 text-muygrave-700",
  Gravísima: "bg-gravisima-100 text-gravisima-700",
};

function StudentName({
  causa,
  privacyMode,
}: {
  causa: Causa;
  privacyMode: boolean;
}) {
  return (
    <>
      <span className="font-semibold text-neutral-900">
        {privacyMode ? causa.nnaProtectedName : causa.estudianteNombre}
      </span>
      {!privacyMode && causa.runEstudiante && (
        <span className="font-mono text-neutral-600 text-[13px]">
          {causa.runEstudiante}
        </span>
      )}
    </>
  );
}

function Deadline({ causa }: { causa: Causa }) {
  const deadline = getCausaDeadline(causa);
  const tone =
    deadline.tone === "overdue"
      ? "bg-gravisima-50 text-gravisima-700 ring-gravisima-200"
      : deadline.tone === "warning"
        ? "bg-grave-50 text-grave-700 ring-grave-200"
        : "bg-neutral-50 text-neutral-600 ring-neutral-200";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-[13px] ring-1 ${tone}`}
    >
      <Clock className="size-3.5" aria-hidden="true" />
      {deadline.text}
    </span>
  );
}

export default memo(function CausasTable({
  causas,
  privacyMode,
  onSelectCausa,
}: CausasTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-border-default bg-white shadow-xs">
      <div className="divide-y divide-neutral-100 lg:hidden">
        {causas.map((causa) => (
          <button
            key={causa.id}
            type="button"
            onClick={() => onSelectCausa(causa)}
            className="block w-full space-y-3 p-4 text-left transition-colors hover:bg-brand-50/50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-500"
            aria-label={`Gestionar expediente ${causa.id}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <StudentName causa={causa} privacyMode={privacyMode} />
                <span className="text-neutral-600 text-[13px]">
                  {causa.estudianteCurso || "Sin curso"}
                </span>
              </div>
              <ChevronRight
                className="size-5 shrink-0 text-brand-600"
                aria-hidden="true"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-brand-700 text-xs">
                {causa.id}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-semibold text-[13px] ${severityClasses[causa.tipoInfraccion]}`}
              >
                {causa.comprometeAulaSegura
                  ? "Aula Segura"
                  : causa.tipoInfraccion}
              </span>
              <span className="rounded-md bg-neutral-100 px-2 py-1 font-medium text-neutral-700 text-[13px]">
                {getCausaOperationalPhase(causa)}
              </span>
              <Deadline causa={causa} />
              <span className="rounded-full bg-leve-100 px-2 py-0.5 font-medium text-leve-700 text-[13px]">
                {getCausaStatus(causa)}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-neutral-100 pt-3 text-[13px]">
              <div className="min-w-0">
                <dt className="font-medium text-neutral-500">Responsable</dt>
                <dd className="truncate font-semibold text-neutral-800">
                  {privacyMode
                    ? "Responsable protegido"
                    : causa.responsable || "Sin asignar"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-neutral-500">
                  Última actualización
                </dt>
                <dd className="font-mono font-semibold text-neutral-800">
                  {causa.fechaUltimaActualizacion
                    ? formatChileDate(causa.fechaUltimaActualizacion)
                    : "—"}
                </dd>
              </div>
            </dl>
          </button>
        ))}
      </div>

      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th]:bg-surface-secondary">
          <thead className="border-border-default border-b bg-surface-secondary">
            <tr>
              {[
                "Estudiante",
                "Curso",
                "Expediente",
                "Tipificación",
                "Fase actual",
                "Responsable",
                "Próximo plazo",
                "Última actualización",
                "Estado",
                "Acción",
              ].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 text-left font-medium text-neutral-600 text-[13px]"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {causas.map((causa) => (
              <tr
                key={causa.id}
                onClick={() => onSelectCausa(causa)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectCausa(causa);
                  }
                }}
                tabIndex={0}
                className="cursor-pointer transition-colors hover:bg-brand-50/50 focus:bg-brand-50 focus:outline-none"
                aria-label={`Gestionar expediente ${causa.id}`}
              >
                <td className="sticky left-0 bg-white px-4 py-3 text-sm">
                  <div className="flex min-w-48 flex-col">
                    <StudentName causa={causa} privacyMode={privacyMode} />
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-neutral-600 text-sm">
                  {causa.estudianteCurso || "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-brand-700 text-sm">
                  {causa.id}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm">
                  <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${severityClasses[causa.tipoInfraccion]}`}
                  >
                    {causa.comprometeAulaSegura && (
                      <Shield className="size-3" aria-hidden="true" />
                    )}
                    {causa.comprometeAulaSegura
                      ? "Aula Segura"
                      : causa.tipoInfraccion}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm">
                  {getCausaOperationalPhase(causa)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-neutral-600 text-sm">
                  {privacyMode
                    ? "Responsable protegido"
                    : causa.responsable || "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm">
                  <Deadline causa={causa} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-neutral-600 text-sm font-mono">
                  {causa.fechaUltimaActualizacion
                    ? formatChileDate(causa.fechaUltimaActualizacion)
                    : "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm">
                  <span className="rounded-full bg-leve-100 px-2.5 py-0.5 font-medium text-leve-700 text-[13px]">
                    {getCausaStatus(causa)}
                  </span>
                </td>
                <td className="sticky right-0 whitespace-nowrap bg-white px-4 py-3 text-right text-sm">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectCausa(causa);
                    }}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 font-semibold text-white text-[13px] transition-colors hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                    aria-label={`Gestionar expediente ${causa.id}`}
                  >
                    Gestionar{" "}
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
