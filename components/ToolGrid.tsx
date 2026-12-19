"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { Tool } from "@/lib/tools";
import { isPopularTool } from "@/lib/toolMeta";
import ToolCard from "./ToolCard";
import { EmptyState } from "@/components/ui/aivora/EmptyState";
import { SecondaryButton } from "@/components/ui/aivora/SecondaryButton";

type FilterMode = "all" | "popular" | "new";

export default function ToolGrid({ tools }: { tools: Tool[] }) {
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");

  const hasPopular = useMemo(
    () => tools.some((t) => isPopularTool(t.slug)),
    [tools],
  );
  const hasNew = useMemo(() => tools.some((t) => t.isNew), [tools]);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    return tools.filter((t) => {
      if (filterMode === "new" && !t.isNew) return false;
      if (filterMode === "popular" && !isPopularTool(t.slug)) return false;
      if (!q) return true;
      return `${t.name} ${t.blurb}`.toLowerCase().includes(q);
    });
  }, [tools, filterMode, q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-[#303336] bg-[#141618] px-3.5 transition-[border-color,box-shadow] duration-150 focus-within:border-[#D9F238] focus-within:shadow-[0_0_0_3px_rgba(217,242,56,0.12)] sm:max-w-sm">
          <Search className="h-4 w-4 shrink-0 text-[#71717A]" strokeWidth={1.75} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filter ${tools.length} tools…`}
            aria-label="Filter tools in category"
            className="w-full bg-transparent text-[13px] text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
              className="text-[#71717A] hover:text-[#F5F5F5]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {(hasPopular || hasNew) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All"],
                ...(hasPopular ? ([["popular", "Popular"]] as const) : []),
                ...(hasNew ? ([["new", "New"]] as const) : []),
              ] as const
            ).map(([mode, label]) => {
              const active = filterMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`h-8 rounded-lg border px-3 text-[12px] font-medium transition-colors duration-150 ${
                    active
                      ? "border-[#D9F238]/35 bg-[#D9F238]/10 text-[#D9F238]"
                      : "border-[#303336] bg-[#202326] text-[#A1A1AA] hover:bg-[#282B2E] hover:text-[#F5F5F5]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching tools"
          description={`No tools in this category matched "${query}".`}
          action={
            <SecondaryButton
              type="button"
              size="sm"
              onClick={() => {
                setQuery("");
                setFilterMode("all");
              }}
            >
              Reset filters
            </SecondaryButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((t) => (
            <ToolCard key={t.slug} tool={t} showCategory={false} />
          ))}
        </div>
      )}
    </div>
  );
}
