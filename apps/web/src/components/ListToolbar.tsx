"use client";

import type { ReactNode } from "react";

import { inputCls } from "@/components/FormField";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Search field + actions above an admin list. The list's name and total
 * live in the page header (`PageHeader count`); this row only shows the
 * filtered count while a search is active.
 */
export function ListToolbar({
  query,
  onQueryChange,
  placeholder,
  clearLabel,
  shown,
  total,
  children,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  shown: number;
  total: number;
  /** Actions on the right, e.g. an add button. */
  children?: ReactNode;
}) {
  const filtering = query.trim().length >= 2;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(inputCls, "min-w-48 flex-1")}
      />
      {query ? (
        <button
          type="button"
          onClick={() => onQueryChange("")}
          className={buttonVariants({ variant: "outline", size: "xl" })}
        >
          {clearLabel}
        </button>
      ) : null}
      {filtering ? (
        <span className="text-sm tabular-nums text-muted" aria-live="polite">
          {shown} / {total}
        </span>
      ) : null}
      {children}
    </div>
  );
}
