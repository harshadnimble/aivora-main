"use client";

import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { TOOLS } from "@/lib/tools";
import {
  getRecentToolSlugs,
  RECENT_TOOLS_EVENT,
} from "@/lib/toolMeta";
import ToolCard from "./ToolCard";

export default function RecentlyUsedTools() {
  const [slugs, setSlugs] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setSlugs(getRecentToolSlugs());
    sync();
    window.addEventListener(RECENT_TOOLS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(RECENT_TOOLS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const recentTools = slugs
    .map((slug) => TOOLS.find((t) => t.slug === slug))
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
    .slice(0, 4);

  if (recentTools.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#D9F238]" />
          <h2 className="text-[22px] font-semibold tracking-tight text-[#F5F5F5]">
            Recently used
          </h2>
        </div>
        <span className="text-[12px] text-[#71717A]">
          Saved locally in your browser
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {recentTools.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </section>
  );
}
