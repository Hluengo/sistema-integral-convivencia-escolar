/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { memo } from "react";
import { Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { SidebarView } from "../../shared/lib/navigation";
import { useNotifications } from "@/shared/lib/hooks/usePersistentNotifications";
import { useUIStore } from "@/shared/lib/stores/uiStore";
import { useCausasStore } from "@/shared/lib/stores/causasStore";
import { useAuthStore } from "@/shared/lib/stores/authStore";
import PageTitle from "./PageTitle";
import type { Causa } from "@/shared/lib/types";
import HeaderActions from "./HeaderActions";
import AcademicYearSelector from "./AcademicYearSelector";

import MOBILE_BRAND from "../../assets/veritas.png";

interface HeaderProps {
  privacyMode: boolean;
  onTogglePrivacyMode: () => void;
  saveStatus?: "idle" | "saving" | "saved" | "error";
  onRetrySave?: () => void;
  currentView?: string;
  causas: Causa[];
  user?: SupabaseUser | null;
  profileName?: string | null;
  profileRole?: string | null;
  canAccessAdmin?: boolean;
  onLogout?: () => void;
  onViewChange?: (view: SidebarView) => void;
  onNotificationClick?: (causaId: string) => void;
  onViewAllNotifications?: () => void;
}

export default memo(function Header({
  privacyMode,
  onTogglePrivacyMode,
  saveStatus = "idle",
  onRetrySave,
  currentView = "dashboard",
  causas,
  user = null,
  profileName,
  profileRole,
  canAccessAdmin = false,
  onLogout,
  onViewChange,
  onNotificationClick,
  onViewAllNotifications,
}: HeaderProps) {
  const notificationCenter = useNotifications(causas);
  const setCurrentView = useUIStore((s) => s.setCurrentView);
  const setSearchQuery = useCausasStore((s) => s.setSearchQuery);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const tenantId = useAuthStore((s) => s.tenantId);
  const [searchQuery, setSearchQueryLocal] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLocaleLowerCase() === "k"
      ) {
        if (!searchRef.current) return;
        event.preventDefault();
        searchRef.current.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const handleSearchSubmit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      if (!searchQuery.trim()) return;
      setSearchQuery(searchQuery);
      setCurrentView("causas");
    },
    [searchQuery, setSearchQuery, setCurrentView],
  );

  return (
    <header className="sticky top-0 z-30 border-border-default border-b bg-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        {/* Left: Mobile brand + Page title + Global search */}
        <div className="flex min-w-0 flex-1 items-center gap-3 pl-14 xl:gap-4 xl:pl-0">
          {/* Mobile brand */}
          <div className="flex shrink-0 items-center gap-2 max-[359px]:hidden xl:hidden">
            <img
              src={MOBILE_BRAND}
              alt="Escudo Veritas"
              className="h-8 w-auto"
            />
          </div>

          {/* Page title - visible on tablet+ */}
          <PageTitle currentView={currentView} />

          {isAuthenticated && tenantId ? (
            <AcademicYearSelector tenantId={tenantId} />
          ) : null}

          {/* Global search - visible on tablet+ */}
          {isAuthenticated && (
            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden min-w-0 max-w-sm flex-1 md:flex"
              aria-label="Búsqueda de expedientes"
            >
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-neutral-400"
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                type="search"
                id="header-global-search"
                name="header-global-search"
                value={searchQuery}
                onChange={(event) => setSearchQueryLocal(event.target.value)}
                placeholder="Buscar expedientes"
                aria-label="Buscar expedientes"
                spellCheck={false}
                autoComplete="off"
                className="min-h-10 w-full rounded-lg border border-border-default bg-surface-secondary pl-9 pr-16 text-sm text-neutral-800 placeholder:text-neutral-500 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-border-default bg-white px-1.5 py-0.5 text-xs text-neutral-500 md:inline">
                Ctrl K / ⌘K
              </kbd>
            </form>
          )}

          <div
            className="hidden h-6 w-px shrink-0 bg-neutral-200 sm:block"
            aria-hidden="true"
          />
        </div>

        {/* Right: Actions */}
        <HeaderActions
          privacyMode={privacyMode}
          onTogglePrivacyMode={onTogglePrivacyMode}
          saveStatus={saveStatus}
          onRetrySave={onRetrySave}
          user={user}
          profileName={profileName}
          profileRole={profileRole}
          canAccessAdmin={canAccessAdmin}
          onLogout={onLogout}
          onViewChange={onViewChange}
          notifications={notificationCenter.notifications}
          notificationsLoading={notificationCenter.isLoading}
          notificationsError={notificationCenter.error}
          notificationsUpdating={notificationCenter.isUpdating}
          onRetryNotifications={notificationCenter.refresh}
          onMarkNotificationRead={notificationCenter.markRead}
          onMarkAllNotificationsRead={notificationCenter.markAllRead}
          onNotificationClick={onNotificationClick}
          onViewAll={onViewAllNotifications}
        />
      </div>
      {privacyMode && (
        <p
          role="status"
          className="min-h-6 bg-navy-800 px-3 py-1 text-center text-[13px] font-medium leading-4 text-white"
        >
          Modo privacidad activo · solo visualización; no reemplaza permisos de
          acceso
        </p>
      )}
    </header>
  );
});
