/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { memo } from "react";
import { useNotifications } from "@/shared/lib/hooks/usePersistentNotifications";
import type { Causa } from "@/shared/lib/types";
import HeaderActions from "./HeaderActions";
import PageTitle from "./PageTitle";

import MOBILE_BRAND from "../../assets/veritas.png";

interface HeaderProps {
  privacyMode: boolean;
  onTogglePrivacyMode: () => void;
  saveStatus?: "idle" | "saving" | "saved" | "error";
  onRetrySave?: () => void;
  currentView?: string;
  causas: Causa[];
  user?: { email?: string } | null;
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
  onNotificationClick,
  onViewAllNotifications,
}: HeaderProps) {
  const notificationCenter = useNotifications(causas);

  return (
    <header className="sticky top-0 z-30 border-neutral-200/80 border-b bg-white/95 shadow-[0_1px_0_rgba(148,163,184,0.12)] backdrop-blur-xl">
      <div
        className="absolute top-0 right-0 left-0 h-0.5 bg-brand-800"
        aria-hidden="true"
      />

      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile brand + Page title */}
        <div className="flex min-w-0 flex-1 items-center gap-4 pl-14 lg:pl-0">
          {/* Mobile brand */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <img
              src={MOBILE_BRAND}
              alt="Escudo Veritas"
              className="h-9 w-auto"
            />
          </div>

          {/* Page title - visible on tablet+ */}
          <PageTitle currentView={currentView} />

          <div
            className="hidden h-8 w-px shrink-0 bg-neutral-200 sm:block"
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
          className="min-h-6 bg-brand-800 px-2 py-1 text-center text-xs font-semibold leading-4 text-white"
        >
          Modo privacidad activo · solo visualización; no reemplaza permisos de acceso
        </p>
      )}
    </header>
  );
});
