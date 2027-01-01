/** @license SPDX-License-Identifier: Apache-2.0 */

import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  metric?: ReactNode;
  action?: ReactNode;
  compactOnMobile?: boolean;
}

export default function PageHeader({
  eyebrow,
  title,
  description,
  metric,
  action,
  compactOnMobile = false,
}: PageHeaderProps) {
  return (
    <header
      className={`card border-l-[3px] border-l-navy-700 ${compactOnMobile ? "px-3 py-3 sm:px-6 sm:py-6" : "px-5 py-5 sm:px-6 sm:py-6"}`}
    >
      <div
        className={`flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between ${compactOnMobile ? "sm:gap-4" : "gap-4"}`}
      >
        <div className="min-w-0">
          {eyebrow ? (
            <p
              className={`mb-1.5 font-semibold text-brand-700 text-[13px] uppercase tracking-[0.1em] ${compactOnMobile ? "hidden sm:block" : ""}`}
            >
              {eyebrow}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <h1
              className={`font-bold leading-tight tracking-[-0.025em] text-neutral-950 ${compactOnMobile ? "text-xl sm:text-[28px]" : "text-[25px] sm:text-[28px]"}`}
            >
              {title}
            </h1>
            {metric}
          </div>
          {description ? (
            <p
              className={`mt-2 max-w-3xl text-neutral-600 text-sm leading-relaxed ${compactOnMobile ? "hidden sm:block" : ""}`}
            >
              {description}
            </p>
          ) : null}
        </div>
        {action ? (
          <div className="flex shrink-0 items-center gap-2">{action}</div>
        ) : null}
      </div>
    </header>
  );
}
