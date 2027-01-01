/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Panel lateral deslizable (drawer) para filtros secundarios en móvil y
 * secciones contextuales en escritorio. Gestiona el foco al abrir/cerrar.
 */

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useCallback, useRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

interface DrawerProps extends ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  placement?: "left" | "right";
  size?: "sm" | "md" | "lg";
}

const WIDTH: Record<NonNullable<DrawerProps["size"]>, string> = {
  sm: "w-[min(320px,100vw)]",
  md: "w-[min(400px,100vw)]",
  lg: "w-[min(520px,100vw)]",
};

export default function Drawer({
  open,
  onOpenChange,
  title,
  description,
  placement = "right",
  size = "md",
  className = "",
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  onOpenAutoFocus,
  onCloseAutoFocus,
  onEscapeKeyDown,
  onPointerDownOutside,
  onInteractOutside,
  children,
  ...contentProps
}: DrawerProps) {
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);
  const handleOpenAutoFocus = useCallback(
    (event: Event) => {
      previouslyFocusedElement.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      onOpenAutoFocus?.(event);
    },
    [onOpenAutoFocus],
  );
  const handleCloseAutoFocus = useCallback(
    (event: Event) => {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented) return;

      event.preventDefault();
      previouslyFocusedElement.current?.focus();
      previouslyFocusedElement.current = null;
    },
    [onCloseAutoFocus],
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} modal>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 cursor-default bg-black/60 backdrop-blur-sm data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out motion-reduce:animate-none" />
        <DialogPrimitive.Content
          {...contentProps}
          aria-label={title ? undefined : (ariaLabel ?? "Panel lateral")}
          aria-describedby={description ? undefined : ariaDescribedBy}
          onOpenAutoFocus={handleOpenAutoFocus}
          onCloseAutoFocus={handleCloseAutoFocus}
          onEscapeKeyDown={onEscapeKeyDown}
          onPointerDownOutside={onPointerDownOutside}
          onInteractOutside={onInteractOutside}
          className={`fixed inset-y-0 z-50 flex max-h-[100dvh] min-h-0 flex-col overflow-hidden border-l border-neutral-200 bg-white shadow-2xl shadow-neutral-900/10 outline-none [transition:transform_300ms_ease-out] motion-reduce:transition-none data-[state=open]:[transform:translateX(0)] data-[state=closed]:pointer-events-none ${
            placement === "left"
              ? `left-0 data-[state=closed]:[transform:translateX(-100%)] ${WIDTH[size]}`
              : `right-0 data-[state=closed]:[transform:translateX(100%)] ${WIDTH[size]}`
          } ${className}`}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-4">
            <div className="min-w-0">
              {title && (
                <DialogPrimitive.Title className="font-semibold text-neutral-900 text-sm">
                  {title}
                </DialogPrimitive.Title>
              )}
              {description && (
                <DialogPrimitive.Description className="mt-0.5 text-neutral-500 text-xs">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              type="button"
              aria-label="Cerrar panel"
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

Drawer.displayName = "Drawer";
