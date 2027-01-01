/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { FileText } from "lucide-react";
import type { Causa, FaseProcedimental, UserRole } from "@/shared/lib/types";
import {
  getCausaOperationalPhase,
  getCausaOperationalSummary,
} from "../causas/causaOperationalSummary";
import TimelineHeader from "./TimelineHeader";
import TimelineTabs from "./TimelineTabs";
import TimelineTabPanels from "./TimelineTabPanels";
import { useTimelineController } from "@/shared/lib/hooks/useTimelineController";
import { TimelineProvider } from "@/shared/lib/TimelineContext";
import { useAppContext } from "@/shared/lib/useAppContext";
import { useBreaches } from "./hooks/useBreaches";
import type { TimelineTab } from "./timelineTabs.types";
import TimelineOverlays from "./TimelineOverlays";
import IncidentePanel from "./IncidentePanel";
import CausaContextPanel from "./CausaContextPanel";
import Drawer from "../../shared/ui/Drawer";

interface InteractiveTimelineProps {
  causa: Causa;
  onUpdateCausa?: (updated: Causa) => void;
  onDeleteCausa?: (id: string) => Promise<boolean>;
  currentRole?: UserRole;
  canDeleteCausa?: boolean;
  privacyMode?: boolean;
  isSidebarCollapsed?: boolean;
  setIsSidebarCollapsed?: (collapsed: boolean) => void;
  isTimelineCollapsed?: boolean;
  setIsTimelineCollapsed?: (collapsed: boolean) => void;
  onClose?: () => void;
  saveStatus?: "idle" | "saving" | "saved" | "error";
  onRetrySave?: () => void;
}

export default function InteractiveTimeline({
  causa,
  onUpdateCausa: propOnUpdate,
  onDeleteCausa: propOnDelete,
  currentRole: propRole,
  canDeleteCausa: propCanDelete,
  privacyMode: propPrivacy,
  isSidebarCollapsed = false,
  setIsSidebarCollapsed,
  isTimelineCollapsed = false,
  setIsTimelineCollapsed,
  onClose,
  saveStatus: propSaveStatus,
  onRetrySave: propOnRetrySave,
}: InteractiveTimelineProps) {
  const ctx = useAppContext();
  const saveStatus = propSaveStatus ?? ctx.saveStatus;
  const onRetrySave = propOnRetrySave ?? ctx.requestSaveRetry;
  const onUpdateCausa = propOnUpdate ?? ctx.handleUpdateCausa;
  const onDeleteCausa = propOnDelete ?? ctx.handleDeleteCausa;
  const currentRole = propRole ?? ctx.currentRole;
  const canDeleteCausa = propCanDelete ?? ctx.canDeleteCausa;
  const privacyMode = propPrivacy ?? ctx.privacyMode;

  const [activeTab, setActiveTab] = useState<TimelineTab>("resumen");
  const [selectedPhase, setSelectedPhase] = useState<FaseProcedimental | null>(
    null,
  );
  const [showEdit, setShowEdit] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [showForceClose, setShowForceClose] = useState(false);
  const [showContextPanel, setShowContextPanel] = useState(false);

  const timelineValue = useTimelineController({
    causa,
    onUpdateCausa,
    currentRole,
    privacyMode,
  });
  const currentFase = getCausaOperationalPhase(causa);
  const breaches = useBreaches(causa);
  const summary = getCausaOperationalSummary(causa);
  const contextSummary = {
    currentPhase: summary.currentPhase,
    nextChecklistItem: summary.nextChecklistItem
      ? {
          label: summary.nextChecklistItem.label,
          phase: summary.nextChecklistPhase ?? "",
        }
      : null,
    completedHitos: summary.completedHitos,
    totalHitos: summary.totalHitos,
    documentsCount: summary.documentsCount,
    historyCount: summary.historyCount,
  };

  return (
    <TimelineProvider value={timelineValue}>
      {/* Panel lateral de contexto en móvil (drawer desplegable) */}
      <Drawer
        open={showContextPanel}
        onOpenChange={setShowContextPanel}
        title={`Contexto · ${causa.id}`}
        description="Etapa, responsable, próximo vencimiento y acciones principales del expediente"
        placement="right"
        size="lg"
      >
        <CausaContextPanel
          causa={causa}
          summary={contextSummary}
          privacyMode={privacyMode}
          onRegisterHito={() => {
            setActiveTab("bitacora");
            setShowContextPanel(false);
          }}
          onViewHistory={() => {
            setActiveTab("bitacora");
            setShowContextPanel(false);
          }}
        />
      </Drawer>

      <div
        className={`flex h-full min-h-0 overflow-hidden bg-surface-sunken text-slate-800 antialiased ${
          showContextPanel ? "lg:hidden" : ""
        }`}
      >
        <TimelineHeader
          causa={causa}
          currentRole={currentRole}
          privacyMode={privacyMode}
          onEditClick={() => setShowEdit(true)}
          onDeleteClick={() => setShowConfirmDelete(true)}
          canDelete={canDeleteCausa}
          onForceCloseClick={() => setShowForceClose(true)}
          isSidebarCollapsed={isSidebarCollapsed}
          setIsSidebarCollapsed={setIsSidebarCollapsed}
          isTimelineCollapsed={isTimelineCollapsed}
          setIsTimelineCollapsed={setIsTimelineCollapsed}
          breaches={breaches}
          onClose={onClose}
          saveStatus={saveStatus}
          onRetrySave={onRetrySave}
        />
        <TimelineOverlays
          causa={causa}
          showEdit={showEdit}
          showConfirmDelete={showConfirmDelete}
          showForceClose={showForceClose}
          onShowEdit={setShowEdit}
          onShowConfirmDelete={setShowConfirmDelete}
          onShowForceClose={setShowForceClose}
          onUpdateCausa={onUpdateCausa}
          onDeleteCausa={onDeleteCausa}
          onClose={onClose}
        />
        {causa.incidenteId && (
          <IncidentePanel causa={causa} privacyMode={privacyMode} />
        )}
        <TimelineTabs
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          causa={causa}
        />
        <TimelineTabPanels
          activeTab={activeTab}
          causa={causa}
          currentFase={currentFase}
          breaches={breaches}
          selectedPhase={selectedPhase}
          onSelectPhase={setSelectedPhase}
          onRegisterHito={(phase) => {
            setActiveTab("ruta");
            setSelectedPhase(phase ?? currentFase);
          }}
        />

        {/* Botón flotante para abrir el contexto en móvil */}
        <button
          type="button"
          className="lg:hidden fixed bottom-4 right-4 z-50 flex min-h-11 min-w-11 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg hover:bg-brand-800 active:scale-95"
          aria-label="Ver contexto del expediente"
          onClick={() => setShowContextPanel(true)}
        >
          <FileText className="size-5" aria-hidden="true" />
        </button>

        <footer className="flex flex-col items-center justify-between gap-2 border-slate-200 border-t bg-white/70 px-8 py-4 text-xs text-slate-600 sm:flex-row">
          <span>Sistema Integral de Gestión de Convivencia Escolar · v3.4</span>
          <span className="font-mono text-11px">
            Expediente auditado bajo normativa de confidencialidad legal
          </span>
        </footer>
      </div>

      {/* Panel lateral de contexto en escritorio (fijo a la derecha) */}
      <aside
        className="hidden lg:flex flex-col w-[320px] shrink-0 overflow-y-auto border-l border-neutral-200 bg-surface-sunken p-4 sm:p-6"
        aria-label="Contexto del expediente"
      >
        <CausaContextPanel
          causa={causa}
          summary={contextSummary}
          privacyMode={privacyMode}
          onRegisterHito={() => setActiveTab("bitacora")}
          onViewHistory={() => setActiveTab("bitacora")}
        />
      </aside>
    </TimelineProvider>
  );
}
