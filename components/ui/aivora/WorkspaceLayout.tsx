import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import type { Category, Tool } from "@/lib/tools";
import { categoryIcon } from "@/lib/icons";
import { getCategoryTone, isPopularTool } from "@/lib/toolMeta";
import { StatusBadge } from "./StatusBadge";

export interface WorkspaceLayoutProps {
  tool: Tool;
  category: Category;
  children: React.ReactNode;
}

export function WorkspaceLayout({
  tool,
  category,
  children,
}: WorkspaceLayoutProps) {
  const Icon = categoryIcon(tool.category);
  const tone = getCategoryTone(tool.category);
  const popular = isPopularTool(tool.slug);

  return (
    <div className="animate-fade-up space-y-6">
      <nav
        aria-label="Breadcrumb"
        data-embed-hide="1"
        className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#71717A]"
      >
        <Link
          href="/"
          className="transition-colors duration-150 hover:text-[#F5F5F5]"
        >
          All Tools
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate font-medium text-[#A1A1AA]">{tool.name}</span>
      </nav>

      <header
        data-embed-compact-hide="1"
        className="flex flex-col gap-4 rounded-[14px] border border-[#303336] bg-[#202326] p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3.5 sm:gap-4">
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border sm:h-12 sm:w-12 ${tone.badgeBg} ${tone.badgeText} ${tone.badgeBorder}`}
          >
            <Icon className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] font-bold leading-tight tracking-[-0.025em] text-[#F5F5F5] sm:text-[28px]">
                {tool.name}
              </h1>
              {tool.isNew && <StatusBadge tone="new">New</StatusBadge>}
              {!tool.isNew && popular && (
                <StatusBadge tone="popular">Popular</StatusBadge>
              )}
            </div>
            <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-[#A1A1AA]">
              {tool.blurb}
            </p>
          </div>
        </div>

        {tool.resource && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={tool.resource.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#303336] bg-[#141618] px-3.5 text-[13px] font-semibold text-[#D9F238] transition-colors duration-150 hover:border-[#3E4246] hover:bg-[#282B2E]"
            >
              {tool.resource.label}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </header>

      <div className="min-w-0">{children}</div>
    </div>
  );
}
