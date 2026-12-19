import type { Category } from "@/lib/tools";

export type CategoryId = Category["id"];

export const POPULAR_TOOL_SLUGS = new Set<string>([
  "pdf-suite",
  "reelcraft-studio",
]);

export function isPopularTool(slug: string): boolean {
  return POPULAR_TOOL_SLUGS.has(slug);
}

export interface CategoryTone {
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  dot: string;
}

const DEFAULT_TONE: CategoryTone = {
  badgeBg: "bg-[#141618]",
  badgeText: "text-[#D9F238]",
  badgeBorder: "border-[#303336]",
  dot: "bg-[#D9F238]",
};

export const CATEGORY_TONES: Record<CategoryId, CategoryTone> = {
  "file-converter": {
    badgeBg: "bg-[#1D232A]",
    badgeText: "text-[#60A5FA]",
    badgeBorder: "border-[#2D3947]",
    dot: "bg-[#60A5FA]",
  },
  "ai-service": {
    badgeBg: "bg-[#252A1B]",
    badgeText: "text-[#D9F238]",
    badgeBorder: "border-[#3A4324]",
    dot: "bg-[#D9F238]",
  },
  "web-developer": {
    badgeBg: "bg-[#1B2624]",
    badgeText: "text-[#35C98A]",
    badgeBorder: "border-[#283C38]",
    dot: "bg-[#35C98A]",
  },
  "social-content": {
    badgeBg: "bg-[#282128]",
    badgeText: "text-[#F472B6]",
    badgeBorder: "border-[#3E2F3E]",
    dot: "bg-[#F472B6]",
  },
  design: {
    badgeBg: "bg-[#23202B]",
    badgeText: "text-[#A78BFA]",
    badgeBorder: "border-[#363046]",
    dot: "bg-[#A78BFA]",
  },
  video: {
    badgeBg: "bg-[#2A2220]",
    badgeText: "text-[#FB923C]",
    badgeBorder: "border-[#41322D]",
    dot: "bg-[#FB923C]",
  },
  ecommerce: {
    badgeBg: "bg-[#1E2724]",
    badgeText: "text-[#34D399]",
    badgeBorder: "border-[#2B3B35]",
    dot: "bg-[#34D399]",
  },
  "content-writing": {
    badgeBg: "bg-[#1E232B]",
    badgeText: "text-[#38BDF8]",
    badgeBorder: "border-[#2C3644]",
    dot: "bg-[#38BDF8]",
  },
  "business-tools": {
    badgeBg: "bg-[#28251E]",
    badgeText: "text-[#FBBF24]",
    badgeBorder: "border-[#3E392B]",
    dot: "bg-[#FBBF24]",
  },
};

export function getCategoryTone(categoryId: CategoryId): CategoryTone {
  return CATEGORY_TONES[categoryId] ?? DEFAULT_TONE;
}

export const RECENT_TOOLS_KEY = "aivora_recent_tools";
export const RECENT_TOOLS_EVENT = "aivora-recent-tools-change";

export function recordRecentTool(slug: string): void {
  if (typeof window === "undefined" || !slug) return;
  try {
    const raw = window.localStorage.getItem(RECENT_TOOLS_KEY);
    const prev = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(prev)
      ? prev.filter((item): item is string => typeof item === "string" && item !== slug)
      : [];
    const next = [slug, ...list].slice(0, 8);
    window.localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENT_TOOLS_EVENT));
  } catch {
    // Ignore storage errors cleanly
  }
}

export function getRecentToolSlugs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_TOOLS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}
