/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  type Causa,
  type FaseProcedimental,
  EstadoCausa,
} from "../../shared/lib/types";
import { getStats } from "../../shared/lib/data";
import { getCausaOperationalPhase } from "../causas/causaOperationalSummary";
import { getCausaDeadline } from "../causas/causaPresentation";
import { Inbox } from "lucide-react";
import AnotacionesDashboardStats from "../anotaciones/AnotacionesDashboardStats";
import EmptyState from "../../shared/EmptyState";
import DashboardTrendsPanel from "./DashboardTrendsPanel";
import DashboardPhaseDistribution from "./DashboardPhaseDistribution";
import DashboardSeverityPanel from "./DashboardSeverityPanel";
import DashboardMeasuresPanel from "./DashboardMeasuresPanel";
import DashboardActionQueue from "./DashboardActionQueue";
import DashboardExecutiveSummary from "./DashboardExecutiveSummary";
import DashboardKpiError from "./DashboardKpiError";
import {
  fetchAnnualAnnotationTrends,
  fetchAnnotationStageCounts,
  fetchStudentAnnotationRanking,
  fetchTeacherAnnotationRanking,
} from "../../shared/api/services/annotations.service";
import { fetchCourseCartaRanking } from "../../shared/api/services/cartas.service";
import {
  fetchPublicDashboardKpis,
  type PublicDashboardKpis,
} from "../../shared/api/services/public-dashboard.service";
import { useAuthStore } from "../../shared/lib/stores/authStore";
import { useAcademicYearStore } from "../../shared/lib/stores/academicYearStore";
import { getAcademicYear } from "../../shared/lib/academicYear";
import {
  createEmptyAnnotationStageCounts,
  type AnnotationStageCounts,
} from "../../shared/lib/domain/annotationStageCounts";
import OnboardingChecklist from "../onboarding/OnboardingChecklist";
import type { SidebarView } from "../../widgets/sidebar/Sidebar";
import { fetchOnboardingStatus } from "../../shared/api/services/institution.service";
import {
  buildDashboardTrendSummary,
  splitAnnotationTotals,
} from "./dashboardTrends";
import { getDashboardActions } from "./dashboardActions";
import { formatChileLongDate } from "../../shared/lib/dateTime";
import Button from "../../shared/ui/Button";

const DASHBOARD_STALE_TIME_MS = 300_000;

type PhaseFilter = "all" | "onTime" | "toResolve";

function isOpenCausa(causa: Causa) {
  return (
    causa.estadoActual !== EstadoCausa.CAUSA_CERRADA &&
    causa.estadoActual !== EstadoCausa.RESOLUCION_EJECUTORIADA
  );
}

function asPendingBreakdown(value: number) {
  return {
    total: value,
    pending: value,
    processed: 0,
    archived: 0,
  };
}

interface DashboardStatsProps {
  causas: Causa[];
  onFaseSelect: (fase: FaseProcedimental | "Todas" | "Cerrados") => void;
  onboardingEnabled?: boolean;
  coursesCount?: number;
  onNavigate?: (view: SidebarView) => void;
  onSelectCausa?: (causaId: string) => void;
  onCreateCausa?: () => void;
  privacyMode?: boolean;
}

function DashboardSkeleton() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Cargando indicadores del dashboard"
      aria-live="polite"
    >
      <div
        className="card h-24 animate-pulse bg-neutral-100"
        aria-hidden="true"
      />
      <div
        className="card h-24 animate-pulse bg-neutral-100"
        aria-hidden="true"
      />
      <div
        className="card h-40 animate-pulse bg-neutral-100"
        aria-hidden="true"
      />
      <div className="hidden" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} />
        ))}
      </div>
      <span className="sr-only">Cargando indicadores del dashboard</span>
    </div>
  );
}

export default function DashboardStats({
  causas,
  onFaseSelect,
  onboardingEnabled = false,
  coursesCount = 0,
  onNavigate,
  onSelectCausa,
  onCreateCausa,
  privacyMode = false,
}: DashboardStatsProps) {
  const authenticatedStats = getStats(causas);
  const dashboardActions = useMemo(() => getDashboardActions(causas), [causas]);
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const activePhases = useMemo(
    () =>
      causas
        .filter(isOpenCausa)
        .map((causa) => ({ causa, phase: getCausaOperationalPhase(causa) })),
    [causas],
  );
  const onTimeCount = useMemo(
    () =>
      activePhases.filter(
        ({ causa, phase }) =>
          (phase === "Recepción" || phase === "Investigación") &&
          getCausaDeadline(causa).remainingDays >= 0,
      ).length,
    [activePhases],
  );
  const toResolveCount = activePhases.filter(
    ({ phase }) => phase === "Resolución" || phase === "Apelación",
  ).length;
  const visiblePhases = activePhases.filter(({ causa, phase }) => {
    if (phaseFilter === "toResolve")
      return phase === "Resolución" || phase === "Apelación";
    if (phaseFilter === "onTime") {
      return (
        (phase === "Recepción" || phase === "Investigación") &&
        getCausaDeadline(causa).remainingDays >= 0
      );
    }
    return true;
  });
  const criticalPhaseDeadlines = useMemo(
    () =>
      activePhases
        .filter(
          ({ phase }) =>
            phase === "Investigación" ||
            phase === "Resolución" ||
            phase === "Apelación",
        )
        .map(({ causa }) => getCausaDeadline(causa)),
    [activePhases],
  );
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const profileName = useAuthStore((state) => state.profileName);
  const profileRole = useAuthStore((state) => state.profileRole);
  const tenantId = useAuthStore((state) => state.tenantId);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const storedSchoolYear = useAcademicYearStore((state) =>
    tenantId ? state.selectedYearByTenant[tenantId] : undefined,
  );
  const dashboardSchoolYear = storedSchoolYear ?? getAcademicYear();

  const authenticatedCauseCounts = useMemo(() => {
    const active = causas.filter(isOpenCausa).length;
    const investigating = causas.filter(
      (c) => getCausaOperationalPhase(c) === "Investigación",
    ).length;
    const resolved = causas.filter(
      (c) =>
        c.estadoActual === EstadoCausa.CAUSA_CERRADA ||
        c.estadoActual === EstadoCausa.RESOLUCION_EJECUTORIADA,
    ).length;
    return { active, investigating, resolved };
  }, [causas]);

  const publicKpisQuery = useQuery({
    queryKey: ["public-dashboard-kpis"],
    queryFn: fetchPublicDashboardKpis,
    enabled: !isAuthenticated,
  });
  const annotationKpisQuery = useQuery({
    queryKey: ["annotation-stage-kpis", tenantId, dashboardSchoolYear],
    queryFn: () => fetchAnnotationStageCounts(dashboardSchoolYear),
    enabled: isAuthenticated && Boolean(tenantId),
    staleTime: DASHBOARD_STALE_TIME_MS,
    refetchOnMount: true,
  });
  const courseCartaRankingQuery = useQuery({
    queryKey: ["course-carta-ranking", tenantId, dashboardSchoolYear],
    queryFn: () => fetchCourseCartaRanking(dashboardSchoolYear),
    enabled: isAuthenticated && Boolean(tenantId),
    staleTime: DASHBOARD_STALE_TIME_MS,
    refetchOnMount: true,
  });
  const teacherAnnotationRankingQuery = useQuery({
    queryKey: ["teacher-annotation-ranking", tenantId, dashboardSchoolYear],
    queryFn: () => fetchTeacherAnnotationRanking(dashboardSchoolYear),
    enabled: isAuthenticated && Boolean(tenantId),
    staleTime: DASHBOARD_STALE_TIME_MS,
    refetchOnMount: true,
  });
  const studentAnnotationRankingQuery = useQuery({
    queryKey: ["student-annotation-ranking", tenantId, dashboardSchoolYear],
    queryFn: () => fetchStudentAnnotationRanking(dashboardSchoolYear),
    enabled: isAuthenticated && Boolean(tenantId),
    staleTime: DASHBOARD_STALE_TIME_MS,
    refetchOnMount: true,
  });
  const annualAnnotationTrendsQuery = useQuery({
    queryKey: ["annual-annotation-trends", tenantId, dashboardSchoolYear],
    queryFn: () => {
      if (!tenantId) return Promise.resolve([]);
      return fetchAnnualAnnotationTrends(dashboardSchoolYear, tenantId);
    },
    enabled: isAuthenticated && Boolean(tenantId),
    staleTime: DASHBOARD_STALE_TIME_MS,
    refetchOnMount: true,
  });
  const onboardingStatusQuery = useQuery({
    queryKey: ["onboarding-status", tenantId],
    queryFn: fetchOnboardingStatus,
    enabled: isAuthenticated && Boolean(tenantId),
    staleTime: DASHBOARD_STALE_TIME_MS,
  });
  const publicKpis = publicKpisQuery.data as PublicDashboardKpis | undefined;
  const trendSummary = useMemo(
    () =>
      buildDashboardTrendSummary(
        causas,
        annualAnnotationTrendsQuery.data ?? [],
        undefined,
        6,
        dashboardSchoolYear,
      ),
    [causas, annualAnnotationTrendsQuery.data, dashboardSchoolYear],
  );
  const loading = isAuthenticated
    ? !tenantId || annotationKpisQuery.isLoading
    : publicKpisQuery.isLoading;
  const kpiError = isAuthenticated
    ? annotationKpisQuery.isError
    : publicKpisQuery.isError;
  const cartaRankingError = isAuthenticated
    ? courseCartaRankingQuery.error
    : null;
  const teacherRankingError = isAuthenticated
    ? teacherAnnotationRankingQuery.error
    : null;
  const studentRankingError = isAuthenticated
    ? studentAnnotationRankingQuery.error
    : null;

  if (loading) return <DashboardSkeleton />;

  const total = isAuthenticated
    ? authenticatedStats.total
    : (publicKpis?.totalCauses ?? 0);
  const active = isAuthenticated
    ? authenticatedCauseCounts.active
    : (publicKpis?.activeCauses ?? 0);
  const newThisMonth = isAuthenticated
    ? causas.filter((causa) => {
        const openedAt = new Date(causa.fechaApertura);
        const now = new Date();
        return (
          openedAt.getFullYear() === now.getFullYear() &&
          openedAt.getMonth() === now.getMonth()
        );
      }).length
    : 0;
  const severity = isAuthenticated
    ? authenticatedStats.porGravedad
    : {
        Leve: publicKpis?.leveCount ?? 0,
        Grave: publicKpis?.graveCount ?? 0,
        "Muy Grave": publicKpis?.muyGraveCount ?? 0,
        Gravísima: publicKpis?.gravisimaCount ?? 0,
      };
  const annotations: AnnotationStageCounts = isAuthenticated
    ? (annotationKpisQuery.data ?? createEmptyAnnotationStageCounts())
    : {
        sinCarta: asPendingBreakdown(0),
        amonestacion: asPendingBreakdown(publicKpis?.amonestacionCount ?? 0),
        compromiso: asPendingBreakdown(publicKpis?.compromisoCount ?? 0),
        derivacion: asPendingBreakdown(publicKpis?.derivacionCount ?? 0),
      };
  const closed = isAuthenticated
    ? authenticatedCauseCounts.resolved
    : Math.max(total - active, 0);
  const closureRate = total > 0 ? Math.round((closed / total) * 100) : 0;
  const overdueDeadlines = isAuthenticated
    ? criticalPhaseDeadlines.filter((deadline) => deadline.remainingDays < 0)
        .length
    : 0;
  const dueWithin48Hours = isAuthenticated
    ? criticalPhaseDeadlines.filter(
        (deadline) =>
          deadline.remainingDays >= 0 && deadline.remainingDays <= 2,
      ).length
    : 0;
  const withoutDelay = isAuthenticated
    ? criticalPhaseDeadlines.filter((deadline) => deadline.remainingDays >= 0)
        .length
    : 0;
  const investigatingCount = isAuthenticated
    ? authenticatedCauseCounts.investigating
    : (publicKpis?.investigationCauses ?? 0);
  const resolvingCount = isAuthenticated
    ? toResolveCount
    : Math.max(active - investigatingCount, 0);
  const negativeAnnotations = trendSummary.negativeAnnotationTotal;
  const positiveAnnotations = trendSummary.positiveAnnotationTotal;
  const { other: otherAnnotations } = splitAnnotationTotals({
    total: trendSummary.annotationTotal,
    negative: negativeAnnotations,
    positive: positiveAnnotations,
  });
  const now = new Date();
  const santiagoHour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "America/Santiago",
    }).format(now),
  );
  const greeting =
    santiagoHour < 12
      ? "Buenos días"
      : santiagoHour < 20
        ? "Buenas tardes"
        : "Buenas noches";
  const currentDate = formatChileLongDate(now.toISOString());

  if (!isAuthenticated && total === 0 && !kpiError) {
    return (
      <EmptyState
        icon={Inbox}
        title="No hay causas registradas"
        description="Aún no se han registrado expedientes disciplinarios. Las métricas aparecerán cuando existan causas activas."
      />
    );
  }

  return (
    <section
      aria-label="Panel de control"
      className="animate-fade-in space-y-4 pb-6 sm:space-y-6 sm:pb-8"
    >
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl">
            {!privacyMode && isAuthenticated && profileName?.trim()
              ? `${greeting}, ${profileName.trim().split(/\s+/)[0]}`
              : privacyMode
                ? "Resumen de gestión"
                : "Resumen de gestión"}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {currentDate}
            {!privacyMode && isAuthenticated && profileRole
              ? ` · ${profileRole.replace(/[_-]+/g, " ")}`
              : ""}
          </p>
        </div>
        {onCreateCausa ? (
          <Button onClick={onCreateCausa} className="min-h-10">
            Nuevo expediente
          </Button>
        ) : null}
      </header>
      {onboardingEnabled && tenantId && userId && onNavigate ? (
        <OnboardingChecklist
          tenantId={tenantId}
          userId={userId}
          coursesCount={coursesCount}
          readiness={onboardingStatusQuery.data}
          onNavigate={onNavigate}
        />
      ) : null}
      {isAuthenticated ? (
        <DashboardActionQueue
          actions={dashboardActions}
          privacyMode={privacyMode}
          onOpen={
            onSelectCausa
              ? (causaId) => {
                  onSelectCausa(causaId);
                  onNavigate?.("causas");
                }
              : undefined
          }
          onViewAll={onNavigate ? () => onNavigate("causas") : undefined}
        />
      ) : null}

      <DashboardExecutiveSummary
        total={total}
        newThisMonth={newThisMonth}
        closed={closed}
        closureRate={closureRate}
        active={active}
        investigatingCount={investigatingCount}
        resolvingCount={resolvingCount}
        annotationTotal={trendSummary.annotationTotal}
        negativeAnnotations={negativeAnnotations}
        positiveAnnotations={positiveAnnotations}
        otherAnnotations={otherAnnotations}
        annotationPeriod={`Últimos 6 meses observados · ciclo escolar ${trendSummary.schoolYear}`}
        overdueDeadlines={overdueDeadlines}
        dueWithin48Hours={dueWithin48Hours}
        withoutDelay={withoutDelay}
        onFaseSelect={() => onFaseSelect("Todas")}
        onClosedSelect={() => onFaseSelect("Cerrados")}
      />

      {isAuthenticated ? (
        <DashboardPhaseDistribution
          activePhases={activePhases}
          closedCount={closed}
          visiblePhases={visiblePhases}
          onTimeCount={onTimeCount}
          toResolveCount={toResolveCount}
          phaseFilter={phaseFilter}
          setPhaseFilter={setPhaseFilter}
          onFaseSelect={onFaseSelect}
          onNavigate={onNavigate}
        />
      ) : null}

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <DashboardSeverityPanel severity={severity} total={total} />

        <DashboardMeasuresPanel counts={annotations} />
      </section>

      {kpiError ? (
        <DashboardKpiError
          onRetry={() => {
            if (isAuthenticated) void annotationKpisQuery.refetch();
            else void publicKpisQuery.refetch();
          }}
        />
      ) : null}

      {isAuthenticated ? (
        <DashboardTrendsPanel
          causas={causas}
          schoolYear={dashboardSchoolYear}
          annotationTrends={annualAnnotationTrendsQuery.data ?? []}
          annotationTrendLoading={annualAnnotationTrendsQuery.isLoading}
          annotationTrendError={annualAnnotationTrendsQuery.error}
        />
      ) : null}

      <AnotacionesDashboardStats
        counts={annotations}
        showStage={false}
        courseCartaRanking={courseCartaRankingQuery.data ?? []}
        courseCartaRankingLoading={courseCartaRankingQuery.isLoading}
        courseCartaRankingError={cartaRankingError}
        teacherAnnotationRanking={teacherAnnotationRankingQuery.data ?? []}
        teacherAnnotationRankingLoading={
          teacherAnnotationRankingQuery.isLoading
        }
        teacherAnnotationRankingError={teacherRankingError}
        studentAnnotationRanking={studentAnnotationRankingQuery.data ?? []}
        studentAnnotationRankingLoading={
          studentAnnotationRankingQuery.isLoading
        }
        studentAnnotationRankingError={studentRankingError}
        privacyMode={privacyMode}
      />
    </section>
  );
}
