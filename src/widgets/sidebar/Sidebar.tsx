/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Barra de navegación principal rediseñada:
 * - Expandida ~232 px; colapsada 68 px.
 * - Recuerda la preferencia del usuario (localStorage).
 * - Perfil en la parte inferior, separado de navegación y configuración.
 * - Tooltip automático en modo colapsado.
 */

import type React from "react";
import { useState, useRef, useEffect, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Scale,
  Users,
  FileBarChart,
  ClipboardList,
  Settings,
  Building2,
  ShieldCheck,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
} from "lucide-react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { SidebarUserMenu, SidebarAulaSeguraAlert } from "./SidebarUserMenu";
import { fetchInstitutionDocumentSettings } from "../../shared/api/services/institution.service";
import { useAuthStore } from "../../shared/lib/stores/authStore";

export type { SidebarView } from "../../shared/lib/navigation";
import type { SidebarView } from "../../shared/lib/navigation";

interface SidebarProps {
  currentView: SidebarView;
  onViewChange: (view: SidebarView) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activeCount: number;
  aulaSeguraCount: number;
  user: SupabaseUser | null;
  onLogin?: () => void;
  onLogout?: () => void;
  profileName?: string | null;
  profileRole?: string | null;
  privacyMode: boolean;
  onTogglePrivacyMode: () => void;
  canAccessAdmin: boolean;
  canAccessReports: boolean;
  canAccessPlatform: boolean;
}

interface SidebarContentProps {
  currentView: SidebarView;
  onViewChange: (view: SidebarView) => void;
  isCollapsed: boolean;
  aulaSeguraCount: number;
  activeCount: number;
  mobile?: boolean;
  onNavigate?: () => void;
  user: SupabaseUser | null;
  onLogin?: () => void;
  onLogout?: () => void;
  profileName?: string | null;
  profileRole?: string | null;
  privacyMode: boolean;
  onTogglePrivacyMode: () => void;
  canAccessAdmin: boolean;
  canAccessReports: boolean;
  canAccessPlatform: boolean;
}

interface NavItem {
  id: SidebarView;
  label: string;
  Icon: React.ElementType;
  badgeKey?: "activeCount";
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Panel ejecutivo", Icon: LayoutDashboard },
  { id: "causas", label: "Expedientes", Icon: Scale, badgeKey: "activeCount" },
  { id: "anotaciones", label: "Anotaciones", Icon: ClipboardList },
  { id: "alumnos", label: "Estudiantes", Icon: Users },
  { id: "informes", label: "Asistente legal", Icon: Sparkles },
];

function SidebarBrand({ showText }: { showText: boolean }) {
  const tenantId = useAuthStore((state) => state.tenantId);
  const [logoError, setLogoError] = useState(false);
  const institutionQuery = useQuery({
    queryKey: ["institution-settings", tenantId, "sidebar"],
    queryFn: fetchInstitutionDocumentSettings,
    enabled: Boolean(tenantId),
    staleTime: 300_000,
    placeholderData: (previous) => previous,
  });
  useEffect(() => setLogoError(false), [tenantId]);
  const logoUrl = logoError ? null : (institutionQuery.data?.logo_url ?? null);
  const tenantName =
    institutionQuery.data?.official_name?.trim() || "Gestión Integral";

  return (
    <>
      {logoUrl ? (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <img
          src={logoUrl}
          alt={`Logo de ${tenantName}`}
          className="size-10 shrink-0 rounded-md border border-neutral-200 bg-white p-0.5 object-contain"
          onError={() => setLogoError(true)}
        />
      ) : (
        <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-700 text-white shadow-sm">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </div>
      )}
      {showText && (
        <div className="min-w-0">
          <h1 className="truncate font-semibold text-white text-sm leading-tight tracking-tight">
            Gestión Integral
          </h1>
          <p
            title={tenantName}
            className="mt-1 line-clamp-2 text-[13px] font-semibold leading-4 text-slate-300"
          >
            {tenantName}
          </p>
        </div>
      )}
    </>
  );
}

function SidebarContent({
  currentView,
  onViewChange,
  isCollapsed,
  aulaSeguraCount,
  activeCount,
  mobile = false,
  onNavigate,
  user,
  onLogin,
  onLogout,
  profileName,
  profileRole,
  privacyMode,
  onTogglePrivacyMode,
  canAccessAdmin,
  canAccessReports,
  canAccessPlatform,
}: SidebarContentProps) {
  const navigationItems: NavItem[] = [
    ...NAV_ITEMS,
    ...(canAccessReports
      ? [
          {
            id: "reportes" as SidebarView,
            label: "Informes y estadísticas",
            Icon: FileBarChart,
          },
        ]
      : []),
    ...(canAccessPlatform
      ? [
          {
            id: "platform" as SidebarView,
            label: "Plataforma",
            Icon: Building2,
          },
        ]
      : []),
    ...(canAccessAdmin
      ? [
          {
            id: "admin" as SidebarView,
            label: "Configuración",
            Icon: Settings,
          },
        ]
      : []),
  ];

  const groups: Array<[string, SidebarView[]]> = [
    ["Trabajo", ["dashboard", "causas", "anotaciones", "alumnos"]],
    ["Análisis", ["reportes", "informes"]],
    ["Administración", ["platform", "admin"]],
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={`flex min-h-20 shrink-0 items-center border-white/10 border-b bg-navy-900 ${mobile ? "gap-3 py-4 pr-14 pl-5" : isCollapsed ? "justify-center px-3 py-4" : "gap-3 px-5 py-4"}`}
      >
        <SidebarBrand showText={!isCollapsed || mobile} />
        {isCollapsed && !mobile && (
          <button
            type="button"
            className="ml-auto shrink-0 flex min-h-9 min-w-9 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Menú"
            title="Menú"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="shrink-0 border-neutral-200 border-b">
        <SidebarUserMenu
          user={user}
          profileName={profileName}
          profileRole={profileRole}
          isCollapsed={isCollapsed}
          mobile={mobile}
          privacyMode={privacyMode}
          canAccessAdmin={canAccessAdmin}
          onTogglePrivacyMode={onTogglePrivacyMode}
          onLogin={onLogin}
          onLogout={onLogout}
          onViewChange={(view) => {
            onViewChange(view);
            onNavigate?.();
          }}
        />
      </div>

      <nav
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-2 py-3"
        aria-label="Secciones principales"
      >
        {groups.map(([label, ids]) => {
          const items = ids.flatMap((id) =>
            navigationItems.filter(
              (item) => item.id === id && (user || id === "dashboard"),
            ),
          );
          if (!items.length) return null;
          return (
            <div
              key={label}
              role="group"
              aria-label={label}
              className="space-y-1"
            >
              {(!isCollapsed || mobile) && (
                <p className="px-3 text-[13px] font-semibold text-slate-400 uppercase tracking-[0.12em]">
                  {label}
                </p>
              )}
              {items.map((item) => {
                const isActive = currentView === item.id;
                const badge =
                  item.badgeKey === "activeCount" ? activeCount : undefined;
                const Icon = item.Icon;

                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => {
                      onViewChange(item.id);
                      onNavigate?.();
                    }}
                    className={`group relative flex min-h-11 w-full cursor-pointer select-none items-center gap-3 rounded-lg border border-transparent font-medium text-sm transition-colors duration-150 ${isCollapsed && !mobile ? "justify-center px-0" : "px-3"}
                ${
                  isActive
                    ? "bg-navy-700 font-semibold text-white before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-sky-300"
                    : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                }`}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={item.label}
                    title={isCollapsed && !mobile ? item.label : undefined}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors ${isActive ? "text-white" : "text-slate-400 group-hover:text-white"}`}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    {(!isCollapsed || mobile) && (
                      <>
                        <span className="flex-1 truncate text-left">
                          {item.label}
                        </span>
                        {badge !== undefined && badge > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 font-bold text-xs tabular-nums ${
                              isActive
                                ? "bg-navy-600 text-white"
                                : "bg-white/10 text-slate-200"
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div
        className={`mt-auto flex flex-col gap-2 border-white/10 border-t bg-navy-900 ${
          isCollapsed && !mobile ? "px-2 py-3" : "p-4"
        }`}
      >
        <SidebarAulaSeguraAlert
          count={aulaSeguraCount}
          isCollapsed={isCollapsed}
          mobile={mobile}
        />
        {(!isCollapsed || mobile) && (
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] p-3">
            <ShieldCheck
              className="size-5 shrink-0 text-sky-300"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="truncate font-semibold text-white text-[13px]">
                Superintendencia
              </p>
              <p className="truncate text-slate-300 text-[13px]">
                Protocolos MINEDUC
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(function Sidebar({
  currentView,
  onViewChange,
  isCollapsed,
  onToggleCollapse,
  activeCount,
  aulaSeguraCount,
  user,
  onLogin,
  onLogout,
  profileName,
  profileRole,
  privacyMode,
  onTogglePrivacyMode,
  canAccessAdmin,
  canAccessReports,
  canAccessPlatform,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileSidebarRef = useRef<HTMLDivElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const wasMobileOpen = useRef(false);

  useEffect(() => {
    if (!mobileOpen) {
      if (wasMobileOpen.current) mobileTriggerRef.current?.focus();
      wasMobileOpen.current = false;
      return;
    }
    wasMobileOpen.current = true;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        mobileSidebarRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      if (focusable.length === 0) return;

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    const firstFocusable = mobileSidebarRef.current?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    firstFocusable?.focus();
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const contentProps: SidebarContentProps = {
    currentView,
    onViewChange,
    isCollapsed,
    aulaSeguraCount,
    activeCount,
    user,
    onLogin,
    onLogout,
    profileName,
    profileRole,
    privacyMode,
    onTogglePrivacyMode,
    canAccessAdmin,
    canAccessReports,
    canAccessPlatform,
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed top-4 left-4 z-50 flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-navy-800 text-white shadow-sm transition-colors hover:bg-navy-700 active:scale-95 xl:hidden"
        aria-label="Abrir menú"
        ref={mobileTriggerRef}
      >
        <Menu className="h-5 w-5" />
      </button>

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 cursor-default bg-black/60 backdrop-blur-sm xl:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Cerrar menú"
        />
      )}

      {mobileOpen && (
        <div
          ref={mobileSidebarRef}
          className="fixed inset-y-0 left-0 z-50 h-dvh w-[min(280px,calc(100vw-24px))] translate-x-0 border-r border-white/10 bg-navy-900 shadow-xl shadow-neutral-950/20 transition-transform duration-200 ease-out-expo xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú móvil"
        >
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="absolute top-4 right-4 z-10 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Cerrar menú"
          >
            <X className="h-4 w-4" />
          </button>
          <SidebarContent
            {...contentProps}
            mobile
            onNavigate={() => setMobileOpen(false)}
          />
        </div>
      )}

      <aside
        className={`relative hidden h-full min-h-0 shrink-0 flex-col border-navy-800 border-r bg-navy-900 transition-[width] duration-200 ease-out-expo xl:flex ${
          isCollapsed ? "w-[72px]" : "w-[248px]"
        }`}
        aria-label="Barra de navegación principal"
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          className="absolute top-[72px] -right-3 z-10 cursor-pointer rounded-full border border-white/20 bg-navy-700 p-1.5 shadow-sm transition-colors hover:bg-navy-600 active:scale-90"
          aria-label={
            isCollapsed ? "Expandir menú lateral" : "Colapsar menú lateral"
          }
        >
          {isCollapsed ? (
            <ChevronRight className="h-3 w-3 text-white" />
          ) : (
            <ChevronLeft className="h-3 w-3 text-white" />
          )}
        </button>
        <SidebarContent {...contentProps} />
      </aside>
    </>
  );
});
