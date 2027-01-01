/** @license SPDX-License-Identifier: Apache-2.0 */

import { create } from "zustand";
import type { SidebarView } from "../navigation";

/** Clave única para recordar si el usuario prefiere el sidebar colapsado. */
const SIDEBAR_COLLAPSED_KEY = "gestion-casos:sidebar-collapsed";

interface UIState {
  currentView: SidebarView;
  isSidebarCollapsed: boolean;
  mobileShowDetail: boolean;
  privacyMode: boolean;
  showShortcuts: boolean;

  setCurrentView: (view: SidebarView) => void;
  setIsSidebarCollapsed: (v: boolean) => void;
  setMobileShowDetail: (v: boolean) => void;
  setPrivacyMode: (v: boolean) => void;
  togglePrivacyMode: () => void;
  setShowShortcuts: (v: boolean | ((prev: boolean) => boolean)) => void;
}

function readSidebarCollapsed(): boolean {
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return false;
  }
  try {
    const raw = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    return raw === "true";
  } catch {
    return false;
  }
}

export const useUIStore = create<UIState>((set) => ({
  currentView: initialViewFromPathname(),
  isSidebarCollapsed: readSidebarCollapsed(),
  mobileShowDetail: false,
  privacyMode: false,
  showShortcuts: false,

  setCurrentView: (view) => set({ currentView: view }),
  setIsSidebarCollapsed: (v) => {
    set({ isSidebarCollapsed: v });
    if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(!!v));
      } catch {
        // localStorage no disponible o denegado; la preferencia solo dura la sesión.
      }
    }
  },
  setMobileShowDetail: (v) => set({ mobileShowDetail: v }),
  setPrivacyMode: (v) => set({ privacyMode: v }),
  togglePrivacyMode: () =>
    set((state) => ({ privacyMode: !state.privacyMode })),
  setShowShortcuts: (v) =>
    set((state) => ({
      showShortcuts:
        typeof v === "function"
          ? (v as (prev: boolean) => boolean)(state.showShortcuts)
          : v,
    })),
}));

/**
 * Vista inicial derivada del pathname: evita que al deep-linkear
 * `/expedientes/:id` se pinte un frame del dashboard con su loader antes de
 * que el enrutador aplique la intención de la URL.
 */
function initialViewFromPathname(): SidebarView {
  if (typeof window === "undefined") return "dashboard";
  try {
    const { pathname } = window.location;
    if (pathname.startsWith("/expedientes")) return "causas";
    if (pathname.startsWith("/anotaciones")) return "anotaciones";
    if (pathname.startsWith("/alumnos")) return "alumnos";
    if (pathname.startsWith("/informes")) return "informes";
    if (pathname.startsWith("/reportes")) return "reportes";
    if (pathname.startsWith("/admin")) return "admin";
    if (pathname.startsWith("/plataforma")) return "platform";
  } catch {
    // window.location no disponible; usar dashboard por defecto.
  }
  return "dashboard";
}
