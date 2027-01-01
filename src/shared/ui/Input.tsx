/** @license SPDX-License-Identifier: Apache-2.0 */

import { forwardRef, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  compact?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", invalid = false, compact = false, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || props["aria-invalid"]}
      className={`w-full rounded-lg border border-border-default bg-white text-neutral-800 outline-none transition-[border-color,box-shadow,background-color] placeholder:text-neutral-600 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-600 ${compact ? "min-h-10 px-2.5 py-1.5 text-13px" : "min-h-11 px-3 py-2.5 text-sm"} ${
        invalid
          ? "border-gravisima-300 focus:border-gravisima-500 focus:ring-2 focus:ring-gravisima-500/20"
          : "border-border-default focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
      } ${className}`}
      {...props}
    />
  ),
);

Input.displayName = "Input";

export default Input;
