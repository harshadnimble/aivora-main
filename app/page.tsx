import type { Metadata } from "next";
import { Sparkles, TrendingUp } from "lucide-react";
import { TOOLS } from "@/lib/tools";
import { isPopularTool } from "@/lib/toolMeta";
import GlobalSearch from "@/components/GlobalSearch";
import RecentlyUsedTools from "@/components/RecentlyUsedTools";
import ToolCard from "@/components/ToolCard";
import { StatusBadge } from "@/components/ui/aivora/StatusBadge";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    absolute: `${SITE.name} — All-in-One AI Productivity & Creator Workspace`,
  },
  description: SITE.description,
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const newTools = TOOLS.filter((t) => t.isNew).slice(0, 8);
  const popularTools = TOOLS.filter((t) => isPopularTool(t.slug)).slice(0, 8);

  return (
    <div className="animate-fade-up space-y-12">
      {/* Workspace Hero */}
      <section className="rounded-[14px] border border-[#303336] bg-[#202326] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <StatusBadge tone="accent" className="w-fit">
              Aivora by CodePalette · {TOOLS.length} tools
            </StatusBadge>
            <h1 className="text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-[#F5F5F5] sm:text-[32px]">
              Your workspace, upgraded.
            </h1>
            <p className="text-[14px] leading-relaxed text-[#A1A1AA] sm:text-[15px]">
              Everything you need to create, convert and get work done.
            </p>
          </div>

          <div className="w-full lg:max-w-md">
            <GlobalSearch placeholder="Search tools…" />
          </div>
        </div>
      </section>

      {/* Recently used (shown dynamically from localStorage) */}
      <RecentlyUsedTools />

      {TOOLS.length === 0 && (
        <section className="rounded-[14px] border border-[#303336] bg-[#202326] p-8 text-center">
          <h2 className="text-[18px] font-semibold text-[#F5F5F5]">
            No tools in the workspace yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-[14px] text-[#A1A1AA]">
            All tools and categories have been removed. Add new tools to{" "}
            <code className="rounded bg-[#141618] px-1.5 py-0.5 text-[12px] text-[#D9F238]">
              lib/tools.ts
            </code>{" "}
            whenever you are ready.
          </p>
        </section>
      )}

      {/* Popular & New */}
      {(popularTools.length > 0 || newTools.length > 0) && (
        <section className="space-y-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                Workspace Tools
              </p>
              <h2 className="mt-1 flex items-center gap-2 text-[22px] font-semibold tracking-tight text-[#F5F5F5]">
                {popularTools.length > 0 ? (
                  <TrendingUp className="h-4 w-4 text-[#35C98A]" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[#D9F238]" />
                )}
                Popular &amp; new tools
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...popularTools, ...newTools]
              .filter(
                (tool, idx, arr) =>
                  arr.findIndex((t) => t.slug === tool.slug) === idx,
              )
              .slice(0, 8)
              .map((tool) => (
                <ToolCard key={tool.slug} tool={tool} />
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
