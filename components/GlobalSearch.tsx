"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { CATEGORIES, TOOLS } from "@/lib/tools";
import { categoryIcon } from "@/lib/icons";
import { getCategoryTone, isPopularTool } from "@/lib/toolMeta";
import { StatusBadge } from "@/components/ui/aivora/StatusBadge";

export interface GlobalSearchProps {
  placeholder?: string;
  compact?: boolean;
}

export function GlobalSearch({
  placeholder = "Search 80+ tools by name or category…",
  compact = false,
}: GlobalSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!q) return [];
    return TOOLS.filter((tool) => {
      const category = CATEGORIES.find((item) => item.id === tool.category)?.name ?? "";
      return `${tool.name} ${tool.blurb} ${category}`.toLowerCase().includes(q);
    }).slice(0, 7);
  }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      const inputs = Array.from(
        document.querySelectorAll<HTMLInputElement>("[data-global-tool-search]"),
      );
      const visibleInput = inputs.find((input) => input.getClientRects().length > 0);
      if (!visibleInput) return;
      event.preventDefault();
      visibleInput.focus();
    };
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      router.push(`/tools/${results[active].slug}`);
      setOpen(false);
      setQuery("");
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={boxRef} className="relative w-full">
      <div
        className={`flex items-center gap-2.5 rounded-xl border border-[#303336] bg-[#141618] px-3 transition-[border-color,box-shadow,background-color] duration-150 focus-within:border-[#D9F238] focus-within:bg-[#17191B] focus-within:shadow-[0_0_0_3px_rgba(217,242,56,0.12)] ${
          compact ? "h-9" : "h-11"
        }`}
      >
        <Search className="h-4 w-4 shrink-0 text-[#71717A]" strokeWidth={1.75} />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => query && setOpen(true)}
          onKeyDown={onKeyDown}
          data-global-tool-search
          aria-label="Search tools by name, description, or category"
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent text-[13px] text-[#F5F5F5] placeholder:text-[#71717A] focus:outline-none sm:text-[14px]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(false);
            }}
            aria-label="Clear search"
            className="grid h-5 w-5 shrink-0 place-items-center rounded text-[#71717A] hover:text-[#F5F5F5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden shrink-0 rounded-md border border-[#303336] bg-[#202326] px-1.5 py-0.5 text-[11px] font-medium text-[#71717A] sm:inline-block">
            /
          </kbd>
        )}
      </div>

      {open && q && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-[14px] border border-[#303336] bg-[#202326] p-1.5 shadow-2xl animate-fade-in">
          {results.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-[#A1A1AA]">
              No tools match “{query}”.
            </p>
          ) : (
            results.map((t, i) => {
              const cat = CATEGORIES.find((c) => c.id === t.category);
              const Icon = categoryIcon(t.category);
              const tone = getCategoryTone(t.category);
              const isSelected = i === active;
              return (
                <Link
                  key={t.slug}
                  href={`/tools/${t.slug}`}
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
                    isSelected
                      ? "bg-[#282B2E] text-[#F5F5F5]"
                      : "text-[#A1A1AA] hover:bg-[#282B2E] hover:text-[#F5F5F5]"
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${tone.badgeBg} ${tone.badgeText} ${tone.badgeBorder}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[14px] font-medium text-[#F5F5F5]">
                        {t.name}
                      </span>
                      {t.isNew && <StatusBadge tone="new">New</StatusBadge>}
                      {!t.isNew && isPopularTool(t.slug) && (
                        <StatusBadge tone="popular">Popular</StatusBadge>
                      )}
                    </span>
                    <span className="block truncate text-[12px] text-[#71717A]">
                      {cat?.name ? `${cat.name} · ` : ""}
                      {t.blurb}
                    </span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                </Link>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default GlobalSearch;
