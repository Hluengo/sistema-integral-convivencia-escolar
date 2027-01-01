/** @license SPDX-License-Identifier: Apache-2.0 */

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  ListChecks,
} from "lucide-react";
import type { SidebarView } from "../../widgets/sidebar/Sidebar";
import Button from "../../shared/ui/Button";
import {
  getOnboardingStorageKey,
  getOnboardingExpandedStorageKey,
  readOnboardingExpanded,
  readOnboardingState,
  writeOnboardingExpanded,
  writeOnboardingState,
  type OnboardingState,
  type OnboardingStepId,
} from "./onboarding";
import type { OnboardingStatus } from "../../shared/api/services/institution.service";

interface OnboardingChecklistProps {
  tenantId: string;
  userId: string;
  coursesCount: number;
  readiness?: OnboardingStatus;
  onNavigate: (view: SidebarView) => void;
}

interface StepDefinition {
  id: OnboardingStepId;
  label: string;
  description: string;
  view?: SidebarView;
}

const STEPS: StepDefinition[] = [
  {
    id: "profile",
    label: "Configurar perfil institucional",
    description: "Revisa los datos del establecimiento y de tu cuenta.",
    view: "admin",
  },
  {
    id: "courses",
    label: "Revisar cursos",
    description:
      "Confirma que los cursos del establecimiento estén disponibles.",
    view: "alumnos",
  },
  {
    id: "templates",
    label: "Crear o revisar plantillas",
    description: "Asegura que las plantillas institucionales estén listas.",
    view: "informes",
  },
  {
    id: "members",
    label: "Invitar usuarios",
    description: "Incorpora a las personas que participarán en la gestión.",
    view: "admin",
  },
  {
    id: "rules",
    label: "Confirmar reglas de convivencia",
    description:
      "Verifica que las reglas institucionales estén alineadas con tu reglamento.",
    view: "admin",
  },
];

export default function OnboardingChecklist({
  tenantId,
  userId,
  coursesCount,
  readiness,
  onNavigate,
}: OnboardingChecklistProps) {
  const storageKey = useMemo(
    () => getOnboardingStorageKey(tenantId, userId),
    [tenantId, userId],
  );
  const expandedStorageKey = useMemo(
    () => getOnboardingExpandedStorageKey(tenantId, userId),
    [tenantId, userId],
  );
  const [state, setState] = useState<OnboardingState>(() =>
    readOnboardingState(storageKey),
  );
  const [expanded, setExpanded] = useState(() =>
    readOnboardingExpanded(expandedStorageKey),
  );
  const isReady = (step: OnboardingStepId) =>
    state.completed[step] ||
    (readiness ? readiness[step] : step === "courses" && coursesCount > 0);
  const completed = STEPS.filter((step) => isReady(step.id)).length;
  const isComplete = completed === STEPS.length;
  const percentage = Math.round((completed / STEPS.length) * 100);
  const pendingStep = STEPS.find((step) => !isReady(step.id));

  const updateState = (next: OnboardingState) => {
    setState(next);
    writeOnboardingState(storageKey, next);
  };

  // Legacy dismissed preferences must not permanently hide the new collapsible
  // checklist; completed setups still stay out of the dashboard.
  if (isComplete) return null;
  const toggleExpanded = () => {
    const nextExpanded = !expanded;
    setExpanded(nextExpanded);
    writeOnboardingExpanded(expandedStorageKey, nextExpanded);
  };

  return (
    <section
      className="card overflow-hidden border-border-default bg-white"
      aria-labelledby="onboarding-title"
    >
      <div className="flex min-h-[76px] flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <ListChecks className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2
              id="onboarding-title"
              className="font-semibold text-neutral-900 text-sm"
            >
              Configuración institucional
            </h2>
            <span className="font-semibold text-brand-700 text-[13px] tabular-nums">
              {percentage}% completado
            </span>
          </div>
          <p className="text-neutral-600 text-[13px]">
            {completed} de {STEPS.length} tareas · {STEPS.length - completed}{" "}
            {STEPS.length - completed === 1 ? "pendiente" : "pendientes"}
            {!expanded && pendingStep ? (
              <span className="hidden sm:inline">
                {" "}
                · Siguiente: {pendingStep.label}
              </span>
            ) : null}
          </p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-brand-100">
            <div
              className="h-full rounded-full bg-brand-600 transition-[width]"
              style={{ width: `${percentage}%` }}
              role="progressbar"
              aria-label="Progreso de configuración institucional"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage}
            />
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {pendingStep?.view ? (
            <Button
              variant="secondary"
              onClick={() => onNavigate(pendingStep.view as SidebarView)}
              className="hidden min-h-10 sm:inline-flex"
            >
              Continuar configuración
            </Button>
          ) : null}
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            aria-controls="onboarding-task-list"
            aria-label={
              expanded ? "Contraer configuración" : "Expandir configuración"
            }
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-surface-hover hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <ChevronDown
              className={`size-4 transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {expanded && (
        <div
          id="onboarding-task-list"
          className="border-t border-border-default px-4 py-3 sm:px-5"
        >
          {pendingStep?.view ? (
            <Button
              variant="secondary"
              onClick={() => onNavigate(pendingStep.view as SidebarView)}
              className="mb-3 min-h-10 w-full sm:hidden"
            >
              Continuar configuración
            </Button>
          ) : null}
          <div className="grid gap-2">
            {STEPS.map((step) => {
              const isStepComplete = Boolean(isReady(step.id));
              return (
                <div
                  key={step.id}
                  className={`flex flex-col gap-2 rounded-lg border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between ${isStepComplete ? "border-leve-200 bg-leve-50/60" : "border-warning-200 bg-warning-50/40"}`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      updateState({
                        ...state,
                        completed: {
                          ...state.completed,
                          [step.id]: !isStepComplete,
                        },
                      })
                    }
                    className="flex min-w-0 items-start gap-3 text-left"
                  >
                    {isStepComplete ? (
                      <CheckCircle2
                        className="mt-0.5 size-5 shrink-0 text-leve-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 size-5 shrink-0 text-neutral-400"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      <span className="block font-semibold text-neutral-800 text-sm">
                        {step.label}
                      </span>
                      <span className="mt-0.5 block text-neutral-500 text-xs">
                        {step.description}
                      </span>
                    </span>
                  </button>
                  {step.view && (
                    <Button
                      variant="ghost"
                      onClick={() => onNavigate(step.view as SidebarView)}
                      className="self-start rounded-lg px-3 py-1.5 text-xs sm:self-center"
                    >
                      Revisar{" "}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
