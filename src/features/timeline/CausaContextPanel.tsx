/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * Panel lateral contextual del expediente individual.
 * Muestra, en pocos segundos: qué ocurrió, qué se realizó, qué falta,
 * qué documentos existen, qué respaldo tiene cada actuación y cuál es el
 * siguiente paso. Solo expone acciones y datos autorizados.
 */

import { useMemo } from "react";
import {
  CalendarClock,
  FileText,
  History,
  ShieldAlert,
  FileCheck,
  Clock,
  ChevronRight,
} from "lucide-react";
import type { Causa } from "../../shared/lib/types";
import { getCausaDeadline } from "../causas/causaPresentation";
import { formatChileDate } from "../../shared/lib/dateTime";
import StatusBadge from "../../shared/ui/StatusBadge";
import DeadlineBadge from "../../shared/ui/DeadlineBadge";
import Button from "../../shared/ui/Button";

interface CausaContextPanelProps {
  causa: Causa;
  summary: {
    currentPhase: string;
    nextChecklistItem: { label: string; phase: string } | null;
    completedHitos: number;
    totalHitos: number;
    documentsCount: number;
    historyCount: number;
  };
  privacyMode: boolean;
  onRegisterHito?: (phase?: string) => void;
  onViewHistory?: () => void;
  onExport?: () => void;
  className?: string;
}

export default function CausaContextPanel({
  causa,
  summary,
  privacyMode,
  onRegisterHito,
  onViewHistory,
  onExport,
  className = "",
}: CausaContextPanelProps) {
  const deadline = useMemo(() => getCausaDeadline(causa), [causa]);
  const nextItem = summary.nextChecklistItem;
  const deadlineToneMap: Record<string, "cumplido" | "vencido" | "vigente" | "proximo"> = {
    overdue: "vencido",
    warning: "proximo",
    normal: "vigente",
  };
  const documentedItems = useMemo(
    () =>
      (causa.checklistDebidoProceso ?? []).filter(
        (item) => Boolean(item.documentoNombre),
      ),
    [causa.checklistDebidoProceso],
  );
  const bitacoraConDocumento = useMemo(
    () => (causa.bitacora ?? []).filter((entry) => Boolean(entry.documentoAdjunto)),
    [causa.bitacora],
  );

  const tieneResponsable =
    !privacyMode && Boolean(causa.responsable?.trim());

  return (
    <aside
      className={`space-y-4 ${className}`}
      aria-label="Contexto del expediente"
    >
      {/* Encabezado del expediente */}
      <section
        className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Expediente
            </p>
            <h3 className="font-bold text-neutral-950 text-sm font-mono">
              {causa.id}
            </h3>
          </div>
          <StatusBadge
            variant={
              causa.estadoActual === "Causa Cerrada" ||
              causa.estadoActual === "Resolución Ejecutoriada"
                ? "closed"
                : "active"
            }
          >
            {privacyMode ? "Estado protegido" : causa.estadoActual}
          </StatusBadge>
        </div>

        <dl className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 size-3.5 text-neutral-400" />
            <div>
              <dt className="text-neutral-500 font-medium">Etapa actual</dt>
              <dd className="font-semibold text-neutral-900">
                {summary.currentPhase}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-3.5 text-neutral-400" />
            <div>
              <dt className="text-neutral-500 font-medium">Clasificación</dt>
              <dd className="font-semibold text-neutral-900 truncate">
                {privacyMode
                  ? "Clasificación protegida"
                  : causa.comprometeAulaSegura
                    ? `Aula Segura · ${causa.tipoInfraccion}`
                    : causa.tipoInfraccion}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2 sm:col-span-2">
            <FileText className="mt-0.5 size-3.5 text-neutral-400" />
            <div>
              <dt className="text-neutral-500 font-medium">Responsable</dt>
              <dd className="font-semibold text-neutral-900 truncate">
                {tieneResponsable
                  ? causa.responsable
                  : "Responsable protegido"}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2 sm:col-span-2">
            <Clock className="mt-0.5 size-3.5 text-neutral-400" />
            <div>
              <dt className="text-neutral-500 font-medium">Última actualización</dt>
              <dd className="font-semibold text-neutral-900 font-mono">
                {formatChileDate(causa.fechaUltimaActualizacion)}
              </dd>
            </div>
          </div>
        </dl>
      </section>

      {/* Plazo */}
      <section
        className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
            Próximo vencimiento
          </h3>
          <DeadlineBadge variant={deadlineToneMap[deadline.tone] ?? "vigente"}>
            {deadline.text}
          </DeadlineBadge>
        </div>
        <p className="text-xs text-neutral-600 leading-relaxed">
          Plazo de referencia operativo; confirme el procedimiento aplicable y
          su fundamento antes de actuar.
        </p>
      </section>

      {/* Próximas acciones */}
      <section
        className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
            Próxima acción
          </h3>
          <span
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-semibold text-xs text-neutral-700"
          >
            {nextItem ? "Pendiente" : "Sin pendiente"}
          </span>
        </div>
        {summary.nextChecklistItem ? (
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <div className="mt-0.5 shrink-0">
                <ChevronRight className="size-3.5 text-brand-600" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-neutral-900 text-sm">
                  {nextItem?.label ?? "—"}
                </p>
                <p className="mt-0.5 text-neutral-500 text-xs truncate sm:truncate">
                  Fase {nextItem?.phase ?? "—"}
                </p>
              </div>
            </div>
            {onRegisterHito && (
              <Button
                onClick={() => onRegisterHito(nextItem?.phase ?? undefined)}
                className="w-full min-h-10 text-sm"
                aria-label={`Registrar ${nextItem?.label ?? "hito"}`}
              >
                Registrar hito
              </Button>
            )}
          </div>
        ) : (
          <p className="text-xs text-neutral-500">
            No hay hitos pendientes en la ruta visible.
          </p>
        )}
      </section>

      {/* Información documental */}
      <section
        className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
            Documentos y respaldo
          </h3>
          <span
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-semibold text-xs text-neutral-700"
          >
            {summary.documentsCount} documento{summary.documentsCount !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="grid gap-2 text-xs">
          <div className="flex items-start gap-2">
            <FileCheck className="mt-0.5 size-3.5 text-neutral-400" />
            <div>
              <dt className="text-neutral-500 font-medium">Con respaldo digital</dt>
              <dd className="font-semibold text-neutral-900">
                {documentedItems.length}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <History className="mt-0.5 size-3.5 text-neutral-400" />
            <div>
              <dt className="text-neutral-500 font-medium">Registros en bitácora</dt>
              <dd className="font-semibold text-neutral-900">
                {bitacoraConDocumento.length} con documento
              </dd>
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-neutral-600 leading-relaxed">
          Un documento adjunto no acredita por sí solo el cumplimiento jurídico;
          cada actuación indica su propio estado de respaldo.
        </p>
      </section>

      {/* Acciones principales */}
      <section className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          Acciones principales
        </p>
        <div className="grid gap-2">
          {onRegisterHito && (
            <Button
              onClick={() => onRegisterHito()}
              className="w-full min-h-11 items-center justify-center gap-2 text-sm font-semibold"
              aria-label="Registrar actuación"
            >
              <span className="text-base leading-none">+</span> Registrar actuación
            </Button>
          )}
          {onViewHistory && (
            <Button
              variant="secondary"
              onClick={onViewHistory}
              className="w-full min-h-11 items-center justify-center gap-2 text-sm font-semibold"
              aria-label="Consultar historial"
            >
              <History className="size-4" aria-hidden="true" />
              Consultar historial
            </Button>
          )}
          {onExport && (
            <Button
              variant="ghost"
              onClick={onExport}
              className="w-full min-h-11 items-center justify-center gap-2 text-sm font-semibold"
              aria-label="Exportar expediente"
            >
              <DownloadIcon className="size-4" aria-hidden="true" />
              Exportar expediente
            </Button>
          )}
        </div>
      </section>
    </aside>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

DownloadIcon.displayName = "DownloadIcon";
