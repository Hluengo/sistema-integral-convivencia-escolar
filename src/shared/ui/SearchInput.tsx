/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Campo de búsqueda global con icono, placeholder y estados de foco.
 * Diseñado para la Command Palette y los listados de expedientes/estudiantes.
 */

import { Search, X } from "lucide-react";
import { useCallback, useRef, useState, useId } from "react";
import type { InputHTMLAttributes } from "react";

interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  placeholder?: string;
  onSearch?: (value: string) => void;
  onClear?: () => void;
  clearable?: boolean;
}

export default function SearchInput({
  placeholder = "Buscar…",
  onSearch,
  onClear,
  clearable = true,
  className = "",
  ...props
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(props.defaultValue ?? "");
  const searchInputId = useId();

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setValue(event.target.value);
      onSearch?.(event.target.value);
    },
    [onSearch],
  );

  const handleClear = useCallback(() => {
    setValue("");
    inputRef.current?.focus();
    onClear?.();
    onSearch?.("");
  }, [onClear, onSearch]);

  return (
    <div
      className={`relative flex-1 min-w-0 ${className}`}
    >
      <input
        ref={inputRef}
        type="search"
        id={searchInputId}
        name={searchInputId}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        aria-label={placeholder}
        className={`w-full min-h-10 rounded-lg border bg-white text-neutral-800 outline-none transition-colors pl-9 pr-8 ${clearable ? "pr-10" : "pr-4"} text-sm placeholder:text-neutral-500 border-neutral-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500`}
        {...props}
      />
      <Search
        className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-neutral-400`}
        aria-hidden="true"
      />
      {clearable && value && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Limpiar búsqueda"
          className="absolute right-3 top-1/2 -translate-y-1/2 shrink-0 flex min-h-9 min-w-9 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

SearchInput.displayName = "SearchInput";
