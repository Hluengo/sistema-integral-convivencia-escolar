/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Panel lateral deslizable (drawer) para filtros secundarios en móvil y
 * secciones contextuales en escritorio. Gestiona el foco al abrir/cerrar.
 */

import { useCallback, useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { HTMLAttributes } from "react";

interface DrawerProps extends HTMLAttributes<HTMLDivElement> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  placement?: "left" | "right";
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
}

const WIDTH: Record<string, string> = {
  sm: "w-[320px]",
  md: "w-[400px]",
  lg: "w-[520px]",
};

export default function Drawer({
  open,
  onOpenChange,
  title,
  description,
  placement = "right",
  size = "md",
  className = "",
  children,
}: DrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    },
    [close],
  );

  useEffect(() => {
    if (!open) return;
    previousActiveElement.current = document.activeElement as HTMLElement | null;
    drawerRef.current?.focus();
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousActiveElement.current?.focus?.();
    };
  }, [open, handleKeyDown]);

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 cursor-default bg-black/60 backdrop-blur-sm"
        aria-hidden="true"
        onClick={close}
      />
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title ?? "Panel lateral"}
        tabIndex={-1}
        className={`fixed inset-y-0 z-50 flex flex-col max-h-full transition-transform duration-300 ease-out ${
          placement === "left"
            ? "left-0 translate-x-full sm:translate-x-0"
            : "right-0 -translate-x-full sm:translate-x-0"
        } ${WIDTH[size]} border-l border-neutral-200 bg-white shadow-2xl shadow-neutral-900/10 ${className}`}
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 bg-neutral-50">
          <div>
            {title && (
              <h2 className="font-semibold text-neutral-900 text-sm">{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-neutral-500 text-xs">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar panel"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </>
  );
}

Drawer.displayName = "Drawer";
