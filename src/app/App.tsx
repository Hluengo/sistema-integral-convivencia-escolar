/** @license SPDX-License-Identifier: Apache-2.0 */

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useAuthStore } from "../shared/lib/stores/authStore";
import { useCausasStore } from "../shared/lib/stores/causasStore";
import { useUIStore } from "../shared/lib/stores/uiStore";
import { useMemberships } from "../shared/api/hooks/useMemberships";
import { ToastProvider } from "../shared/ui/Toast";
import {
  CommandPaletteSkeleton,
  HeaderSkeleton,
  MainContentSkeleton,
  ModalSkeleton,
  SidebarSkeleton,
} from "../shared/Skeleton";
import { AppProvider } from "../shared/lib/AppContext";
import { MembershipLoading, MembershipAccessDenied } from "../shared/ui";
import AppFooter from "./components/AppFooter";
import AppLoadingFallback from "./components/AppLoadingFallback";
import AppLoadError from "./components/AppLoadError";
import SkipToContent from "./components/SkipToContent";
import { useAppNavigation } from "./hooks/useAppNavigation";
import { useAppShortcuts } from "./hooks/useAppShortcuts";
import { useCausaWorkspace } from "./hooks/useCausaWorkspace";
import { useNewCausaModalController } from "./hooks/useNewCausaModalController";
import { useRoleGates } from "./hooks/useRoleGates";
import { useUrlRouting } from "./hooks/useUrlRouting";
import * as Lazy from "./lazyAppComponents";
import { queryClient } from "../lib/queryClient";
import { useToastStore } from "../shared/lib/stores/toastStore";

export default function App() {
  const userId = useAuthStore((s) => s.user?.id);
  const tenantId = useAuthStore((s) => s.tenantId);
  const scope = `${userId ?? "anonymous"}:${tenantId ?? "no-tenant"}`;
  const [activeScope, setActiveScope] = useState(scope);
  useEffect(() => {
    if (scope === activeScope) return;
    useCausasStore.setState(useCausasStore.getInitialState(), true);
    useUIStore.setState(useUIStore.getInitialState(), true);
    queryClient.clear();
    setActiveScope(scope);
  }, [activeScope, scope]);
  if (scope !== activeScope) return <AppLoadingFallback />;
  return <AppSession key={scope} />;
}

function AppSession() {
  const user = useAuthStore((s) => s.user);
  const authLoading = useAuthStore((s) => s.authLoading);
  const showLoginModal = useAuthStore((s) => s.showLoginModal);
  const setShowLoginModal = useAuthStore((s) => s.setShowLoginModal);
  const clearSessionExpired = useAuthStore((s) => s.clearSessionExpired);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const tenantId = useAuthStore((s) => s.tenantId);
  const profileName = useAuthStore((s) => s.profileName);
  const appRole = useAuthStore((s) => s.appRole);
  const profileRole = useAuthStore((s) => s.profileRole);
  const draftOwnerId = user?.id;

  useEffect(() => {
    if (!draftOwnerId || !tenantId) return;
    try {
      const storage = window.sessionStorage;
      const hasLegacy = Array.from({ length: storage.length }, (_, index) =>
        storage.key(index),
      ).some(
        (key) => key?.startsWith("draft:") && !key.startsWith("draft:v2:"),
      );
      if (hasLegacy)
        useToastStore
          .getState()
          .addToast(
            "warning",
            "Hay borradores antiguos sin propietario verificable. No se restaurarán ni eliminarán automáticamente; resguarde el trabajo en su sesión original.",
          );
    } catch {
      // Los formularios informan si no pueden respaldarse al editar.
    }
  }, [tenantId, draftOwnerId]);

  const membership = useMemberships("convivencia");
  const saveStatus = useCausasStore((s) => s.saveStatus);
  const requestSaveRetry = useCausasStore((s) => s.requestSaveRetry);
  const setSelectedFaseFilter = useCausasStore((s) => s.setSelectedFaseFilter);
  const handleReopenCausaAction = useCausasStore((s) => s.handleReopenCausa);

  const currentView = useUIStore((s) => s.currentView);
  const setCurrentView = useUIStore((s) => s.setCurrentView);
  const isSidebarCollapsed = useUIStore((s) => s.isSidebarCollapsed);
  const setIsSidebarCollapsed = useUIStore((s) => s.setIsSidebarCollapsed);
  const setMobileShowDetail = useUIStore((s) => s.setMobileShowDetail);
  const privacyMode = useUIStore((s) => s.privacyMode);
  const togglePrivacyMode = useUIStore((s) => s.togglePrivacyMode);
  const showShortcuts = useUIStore((s) => s.showShortcuts);
  const setShowShortcuts = useUIStore((s) => s.setShowShortcuts);

  const {
    canAccessAdmin,
    canAccessReports,
    canAccessPlatform,
    onboardingEnabled,
  } = useRoleGates({
    isAuthenticated,
    tenantId,
    userId: user?.id,
    profileRole,
    appRole,
  });
  const {
    causas,
    selectedCausaId,
    setSelectedCausaId,
    selectedCausa,
    filteredCausas,
    loadError,
    retryLoad,
    hasMoreCausas,
    isLoadingMoreCausas,
    loadMoreCausas,
    isCausaDetailLoading,
    isCausasLoading,
  } = useCausaWorkspace({
    isAuthenticated,
    tenantId,
    setCurrentView,
    setMobileShowDetail,
  });
  const aulaSeguraCount = useMemo(
    () => causas.filter((c) => c.comprometeAulaSegura).length,
    [causas],
  );
  const { navigateToView, navigateToCausa, navigateHome, closeLoginModal } =
    useUrlRouting({
      user,
      currentView,
      selectedCausaId,
      canAccessAdmin,
      canAccessReports,
      canAccessPlatform,
      setCurrentView,
      setSelectedCausaId,
      setShowLoginModal,
    });

  const {
    requireAuth,
    handleLogout,
    handleViewChange,
    handleReopenCausa,
    handleSelectCausaFromDashboard,
    handleViewAllNotifications,
  } = useAppNavigation({
    user,
    canAccessAdmin,
    canAccessReports,
    canAccessPlatform,
    clearSessionExpired,
    setShowLoginModal,
    setCurrentView,
    setSelectedCausaId,
    setMobileShowDetail,
    setShowShortcuts,
    setSelectedFaseFilter,
    handleReopenCausaAction,
    navigateToView,
    navigateToCausa,
    navigateHome,
  });

  const showCausasView = useCallback(() => {
    navigateToView("causas");
  }, [navigateToView]);
  const closeCausaDetail = useCallback(() => {
    setSelectedCausaId("");
    if (currentView === "causas") navigateToView("causas");
  }, [currentView, navigateToView, setSelectedCausaId]);
  const {
    showCreateForm,
    openCreateForm,
    closeCreateForm,
    toggleCreateForm,
    openGroupForm,
    coursesCount,
    modal: newCausaModal,
  } = useNewCausaModalController({
    requireAuth,
    onOpened: showCausasView,
    onCreated: showCausasView,
  });

  useAppShortcuts({
    openCreateForm,
    closeCreateForm,
    closeLoginModal,
    setShowShortcuts,
    showCreateForm,
    showLoginModal,
    showShortcuts,
  });

  if (authLoading) return <AppLoadingFallback />;

  if (!user) {
    return (
      <ToastProvider>
        <AppProvider>
          <div className="min-h-dvh bg-surface">
            <Suspense fallback={<ModalSkeleton />}>
              <Lazy.LoginPage required />
            </Suspense>
          </div>
        </AppProvider>
      </ToastProvider>
    );
  }

  if (user && !membership.loaded && membership.authMode !== "legacy") {
    return (
      <MembershipLoading
        authMode={membership.authMode}
        legacyFallbackUsed={membership.legacyFallbackUsed}
      />
    );
  }

  if (user && membership.loaded && !membership.hasAccess) {
    return (
      <MembershipAccessDenied
        authMode={membership.authMode}
        legacyFallbackUsed={membership.legacyFallbackUsed}
        membershipError={membership.error}
      />
    );
  }

  return (
    <ToastProvider>
      <AppProvider>
        <div className="flex h-dvh min-h-0 overflow-hidden bg-surface font-sans text-neutral-800 antialiased">
          <SkipToContent />
          <Suspense fallback={<CommandPaletteSkeleton />}>
            <Lazy.CommandPalette
              causas={causas}
              privacyMode={privacyMode}
              onNavigate={handleViewChange}
              onSelectCausa={handleSelectCausaFromDashboard}
            />
          </Suspense>
          <Suspense fallback={<SidebarSkeleton />}>
            <Lazy.Sidebar
              currentView={currentView}
              onViewChange={handleViewChange}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={() =>
                setIsSidebarCollapsed(!isSidebarCollapsed)
              }
              activeCount={filteredCausas.length}
              aulaSeguraCount={aulaSeguraCount}
              user={user}
              profileName={profileName}
              profileRole={profileRole}
              privacyMode={privacyMode}
              onTogglePrivacyMode={togglePrivacyMode}
              onLogin={() => setShowLoginModal(true)}
              onLogout={handleLogout}
              canAccessAdmin={canAccessAdmin}
              canAccessReports={canAccessReports}
              canAccessPlatform={canAccessPlatform}
            />
          </Suspense>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <Suspense fallback={<HeaderSkeleton />}>
              <Lazy.Header
                privacyMode={privacyMode}
                onTogglePrivacyMode={togglePrivacyMode}
                saveStatus={saveStatus}
                onRetrySave={requestSaveRetry}
                currentView={currentView}
                causas={causas}
                user={user}
                profileName={profileName}
                profileRole={profileRole}
                canAccessAdmin={canAccessAdmin}
                onLogout={handleLogout}
                onViewChange={handleViewChange}
                onNotificationClick={handleSelectCausaFromDashboard}
                onViewAllNotifications={handleViewAllNotifications}
              />
            </Suspense>
            {loadError && (
              <AppLoadError message={loadError} onRetry={retryLoad} />
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <Suspense fallback={<MainContentSkeleton />}>
                <Lazy.MainContent
                  currentView={currentView}
                  causaWorkspace={{
                    causas,
                    selectedCausaId,
                    setSelectedCausaId,
                    selectedCausa,
                    isCausaDetailLoading,
                    isCausasLoading,
                    loadError,
                    retryLoad,
                    filteredCausas,
                    hasMoreCausas,
                    isLoadingMoreCausas,
                    onLoadMoreCausas: loadMoreCausas,
                  }}
                  createCausa={{
                    onOpen: openCreateForm,
                    onToggle: toggleCreateForm,
                    onOpenGroup: openGroupForm,
                  }}
                  navigation={{
                    onNavigate: handleViewChange,
                    onReopenCausa: handleReopenCausa,
                    onSelectCausaFromDashboard: handleSelectCausaFromDashboard,
                  }}
                  onboardingEnabled={onboardingEnabled}
                  coursesCount={coursesCount}
                />
              </Suspense>
              <AppFooter />
            </div>
          </div>
          {newCausaModal}
          <Suspense fallback={<ModalSkeleton />}>
            <Lazy.CausaDetailModal
              causa={selectedCausa ?? undefined}
              privacyMode={privacyMode}
              isLoading={isCausaDetailLoading}
              onClose={closeCausaDetail}
            />
          </Suspense>
          {showShortcuts && (
            <Suspense fallback={<ModalSkeleton />}>
              <Lazy.ShortcutsModal onClose={() => setShowShortcuts(false)} />
            </Suspense>
          )}
          {showLoginModal && (
            <Suspense fallback={<ModalSkeleton />}>
              <Lazy.LoginPage onClose={closeLoginModal} />
            </Suspense>
          )}
        </div>
      </AppProvider>
    </ToastProvider>
  );
}
