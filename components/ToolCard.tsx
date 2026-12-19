import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CATEGORIES, type Tool } from "@/lib/tools";
import { categoryIcon } from "@/lib/icons";
import { getCategoryTone, isPopularTool } from "@/lib/toolMeta";
import { StatusBadge } from "@/components/ui/aivora/StatusBadge";

export default function ToolCard({
  tool,
  showCategory = true,
}: {
  tool: Tool;
  showCategory?: boolean;
}) {
  const cat = CATEGORIES.find((c) => c.id === tool.category);
  const Icon = categoryIcon(tool.category);
  const tone = getCategoryTone(tool.category);
  const popular = isPopularTool(tool.slug);

  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group flex min-h-[192px] flex-col rounded-[14px] border border-[#303336] bg-[#202326] p-5 transition-[background-color,border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-[#3E4246] hover:bg-[#282B2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9F238]"
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${tone.badgeBg} ${tone.badgeText} ${tone.badgeBorder}`}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.65} />
        </span>

        <div className="flex items-center gap-1.5">
          {tool.isNew && <StatusBadge tone="new">New</StatusBadge>}
          {!tool.isNew && popular && (
            <StatusBadge tone="popular">Popular</StatusBadge>
          )}
        </div>
      </div>

      <h3 className="mt-4 text-[16px] font-semibold leading-snug tracking-tight text-[#F5F5F5] transition-colors duration-150 group-hover:text-white">
        {tool.name}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-[#A1A1AA]">
        {tool.blurb}
      </p>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#303336] pt-3.5 text-[12px]">
        <span className="truncate text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
          {showCategory ? (cat?.name ?? tool.category) : "Workspace tool"}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#D9F238]">
          Open tool
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
