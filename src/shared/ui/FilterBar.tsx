/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Barra de filtros compacta para listados: buscador + chips de filtros activos
 * con acción de limpiar. Reutilizable en expedientes, anotaciones y estudiantes.
 */

import { Search, X } from "lucide-react";
import { useId } from "react";
import type React from "react";

interface ActiveFilter {
  key: string;
  label: string;
  onRemove: () => void;
}

interface FilterBarProps {
  onSearchChange: (value: string) => void;
  searchValue: string;
  activeFilters?: ActiveFilter[];
  onClearAll?: () => void;
  placeholder?: string;
  labelBusqueda?: string;
  labelFiltrosActivos?: string;
  labelLimpiar?: string;
  className?: string;
}

export default function FilterBar({
  onSearchChange,
  searchValue,
  activeFilters = [],
  onClearAll,
  placeholder = "Buscar…",
  labelBusqueda = "Buscar",
  labelFiltrosActivos = "Filtros activos",
  labelLimpiar = "Limpiar todo",
  className = "",
}: FilterBarProps) {
  const searchInputId = useId();
  const handleClearAll = () => {
    onClearAll?.();
  };

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 pb-3 ${className}`}
      role="search"
      aria-label={labelBusqueda}
    >
      <div className="relative flex-1 min-w-0">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-neutral-400"
          aria-hidden="true"
        />
        <input
          type="search"
          id={searchInputId}
          name={searchInputId}
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={placeholder}
          aria-label={labelBusqueda}
          spellCheck={false}
          autoComplete="off"
          className="w-full min-h-11 rounded-lg border border-border-default bg-white text-neutral-800 outline-none transition-colors pl-9 pr-4 text-sm placeholder:text-neutral-600 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
        />
      </div>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="flex-shrink-0 text-[13px] font-medium text-neutral-600">
            {labelFiltrosActivos}:
          </span>
          {activeFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={filter.onRemove}
              aria-label={`Eliminar filtro ${filter.label}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface-secondary px-2.5 py-1 text-[13px] font-medium text-neutral-700 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <span>{filter.label}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
          {onClearAll && (
            <button
              type="button"
              onClick={handleClearAll}
              aria-label={labelLimpiar}
              className="ml-2 min-h-10 shrink-0 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {labelLimpiar}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

FilterBar.displayName = "FilterBar";
