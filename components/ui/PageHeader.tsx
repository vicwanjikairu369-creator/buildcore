import * as React from "react";
import { Breadcrumb, type BreadcrumbItem } from "./Breadcrump";

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  breadcrumbs?: readonly BreadcrumbItem[];
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  breadcrumbs,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <header className={`border-b border-[#E4E7EC] pb-5 ${className}`}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumb items={[...breadcrumbs]} className="mb-3" />
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#65676B]">
              {eyebrow}
            </p>
          )}
          <h1 className="mt-1 text-[30px] font-semibold tracking-[-0.02em] text-[#171717]">
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-[65ch] text-sm leading-6 text-[#65676B]">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
    </header>
  );
}
