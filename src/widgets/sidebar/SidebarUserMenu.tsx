/** @license SPDX-License-Identifier: Apache-2.0 */

import {
  AlertTriangle,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  Settings,
  User,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { SidebarView } from "../../shared/lib/navigation";

interface SidebarUserMenuProps {
  user: SupabaseUser | null;
  profileName?: string | null;
  profileRole?: string | null;
  isCollapsed: boolean;
  mobile?: boolean;
  mobileHeader?: boolean;
  privacyMode: boolean;
  canAccessAdmin?: boolean;
  onTogglePrivacyMode: () => void;
  onLogin?: () => void;
  onLogout?: () => void;
  onViewChange?: (view: SidebarView) => void;
}

interface SidebarAulaSeguraAlertProps {
  count: number;
  isCollapsed: boolean;
  mobile?: boolean;
}

function metadataString(
  metadata: SupabaseUser["user_metadata"],
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = metadata?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toLocaleUpperCase(
      "es-CL",
    );
  }
  return (parts[0]?.slice(0, 2) || "U").toLocaleUpperCase("es-CL");
}

function roleLabel(role: string): string {
  const normalized = role.replace(/[_-]+/g, " ").trim();
  return normalized
    ? normalized[0]!.toLocaleUpperCase("es-CL") + normalized.slice(1)
    : "";
}

export function SidebarUserMenu({
  user,
  profileName,
  profileRole,
  isCollapsed,
  mobile = false,
  mobileHeader = false,
  privacyMode,
  canAccessAdmin = false,
  onTogglePrivacyMode,
  onLogin,
  onLogout,
  onViewChange,
}: SidebarUserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [isOpen]);
  const handleEscape = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || !isOpen) return;
    event.preventDefault();
    event.stopPropagation();
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  if (!user) {
    if (mobileHeader) return null;
    return (
      <div className={`px-3 ${isCollapsed && !mobile ? "pt-3" : "pt-4"}`}>
        <button
          type="button"
          onClick={onLogin}
          className={`flex min-h-11 w-full cursor-pointer select-none items-center gap-2.5 rounded-lg font-semibold text-sm transition-colors ${
            isCollapsed && !mobile
              ? "justify-center bg-navy-700 px-0 text-white hover:bg-navy-600"
              : "bg-navy-700 px-3.5 text-white hover:bg-navy-600"
          }`}
        >
          <LogIn className="size-4 shrink-0" aria-hidden="true" />
          {(!isCollapsed || mobile) && <span>Iniciar sesión</span>}
        </button>
      </div>
    );
  }

  const metadataName = metadataString(user.user_metadata, [
    "full_name",
    "name",
    "display_name",
  ]);
  const name = privacyMode
    ? "Identidad protegida"
    : profileName?.trim() || metadataName || user.email || "Usuario";
  const role = privacyMode ? "" : profileRole ? roleLabel(profileRole) : "";
  const photoUrl = privacyMode
    ? null
    : metadataString(user.user_metadata, ["avatar_url", "picture"]);
  const compact = isCollapsed && !mobile && !mobileHeader;
  const avatar = (
    <span
      className={`flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border font-semibold text-sm ${
        mobileHeader
          ? "size-9 border-brand-100 bg-brand-50 text-brand-800"
          : "border-white/15 bg-navy-700 text-white"
      }`}
      aria-hidden="true"
    >
      {photoUrl ? (
        <img src={photoUrl} alt="" className="size-full object-cover" />
      ) : privacyMode ? (
        <User className="size-[17px]" />
      ) : (
        getInitials(name)
      )}
    </span>
  );
  const accessibleLabel = privacyMode
    ? "Identidad protegida"
    : `Cuenta de ${name}`;

  return (
    <div
      ref={rootRef}
      className={`relative ${
        mobileHeader ? "lg:hidden" : compact ? "px-2 py-3" : "px-3 py-3"
      }`}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={handleEscape}
        className={`group flex min-h-[64px] w-full items-center rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          compact
            ? "min-h-11 justify-center border-transparent bg-transparent p-0 text-white hover:bg-white/10"
            : mobileHeader
              ? "min-h-11 w-11 justify-center border-transparent bg-transparent p-0 text-neutral-800 hover:bg-slate-100"
              : "gap-2.5 border-white/10 bg-white/[0.06] text-white hover:bg-white/[0.1]"
        }`}
        aria-label={accessibleLabel}
        aria-expanded={isOpen}
        title={compact ? accessibleLabel : undefined}
      >
        {avatar}
        {!compact && !mobileHeader && (
          <>
            <span className="min-w-0 flex-1">
              <span
                title={privacyMode ? undefined : name}
                className={`block min-w-0 whitespace-normal break-words text-sm font-semibold leading-5 ${mobileHeader ? "text-neutral-800" : "text-white"}`}
              >
                {name}
              </span>
              {role && (
                <span
                  className={`mt-0.5 block min-w-0 whitespace-normal break-words text-[13px] leading-4 ${mobileHeader ? "text-neutral-600" : "text-slate-300"}`}
                >
                  {role}
                </span>
              )}
            </span>
            <ChevronDown
              className={`size-4 shrink-0 transition-transform ${mobileHeader ? "text-neutral-500" : "text-slate-300"} ${
                isOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {isOpen && (
        <div
          role="group"
          aria-label="Opciones de cuenta"
          className={`absolute z-[60] min-w-56 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg shadow-neutral-900/10 ${
            compact
              ? "left-full top-0 ml-2 w-60"
              : mobileHeader
                ? "top-full right-0 mt-2 w-64"
                : "top-full left-3 right-3 mt-2"
          }`}
        >
          <div className="border-neutral-100 border-b px-3 py-2.5">
            <p className="break-words font-semibold text-neutral-800 text-sm">
              {name}
            </p>
            {role && (
              <p className="mt-0.5 break-words text-neutral-600 text-[13px]">
                {role}
              </p>
            )}
            {!privacyMode && user.email && (
              <p
                title={user.email}
                className="mt-0.5 break-all text-neutral-500 text-[13px]"
              >
                {user.email}
              </p>
            )}
          </div>
          {canAccessAdmin && (
            <button
              type="button"
              onKeyDown={handleEscape}
              onClick={() => {
                setIsOpen(false);
                onViewChange?.("admin");
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <Settings
                className="size-4 text-neutral-500"
                aria-hidden="true"
              />
              Configuración
            </button>
          )}
          <button
            type="button"
            onKeyDown={handleEscape}
            onClick={() => {
              onTogglePrivacyMode();
              setIsOpen(false);
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {privacyMode ? (
              <Eye className="size-4 text-neutral-500" aria-hidden="true" />
            ) : (
              <EyeOff className="size-4 text-neutral-500" aria-hidden="true" />
            )}
            <span className="flex-1">Modo privacidad</span>
            {privacyMode && (
              <Check className="size-4 text-brand-700" aria-label="Activado" />
            )}
          </button>
          <div className="my-1 border-neutral-100 border-t" />
          <button
            type="button"
            onKeyDown={handleEscape}
            onClick={() => {
              setIsOpen(false);
              onLogout?.();
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-gravisima-700 transition-colors hover:bg-gravisima-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gravisima-500"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}

export function SidebarAulaSeguraAlert({
  count,
  isCollapsed,
  mobile = false,
}: SidebarAulaSeguraAlertProps) {
  if (count <= 0) return null;

  if (isCollapsed && !mobile) {
    return (
      <div className="mt-4 flex justify-center">
        <div
          className="h-2 w-2 animate-pulse rounded-full bg-gravisima-500 ring-2 ring-gravisima-500/30"
          aria-hidden="true"
          title={`${count} alerta${count !== 1 ? "s" : ""} de Aula Segura`}
        />
      </div>
    );
  }

  return (
    <div className="mx-3 mt-4 flex items-center gap-2.5 rounded-xl border border-gravisima-200 bg-gravisima-50 px-3.5 py-3">
      <div className="shrink-0 rounded-lg bg-gravisima-100 p-1.5">
        <AlertTriangle
          className="h-3.5 w-3.5 text-gravisima-600"
          aria-hidden="true"
        />
      </div>
      <div className="min-w-0">
        <p className="font-bold text-gravisima-700 text-[13px] leading-tight">
          {count} alerta{count !== 1 ? "s" : ""} crítica{count !== 1 ? "s" : ""}
        </p>
        <p className="mt-0.5 font-medium text-[13px] text-gravisima-700 leading-tight">
          Ley Aula Segura · Acción urgente
        </p>
      </div>
    </div>
  );
}
