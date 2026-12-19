// Central registry. Tools can be added here as data.

export type FieldType = "text" | "textarea" | "select" | "number";

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  options?: string[];
  required?: boolean;
  /** textarea rows */
  rows?: number;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  /** light-theme accent classes (must be literal so Tailwind keeps them) */
  accent: string;
  soft: string;
  ring: string;
  dot: string;
}

export interface Tool {
  slug: string;
  category: string;
  name: string;
  blurb: string;
  fields: Field[];
  system: string;
  resource?: { label: string; href: string };
  instruction: string;
  isNew?: boolean;
}

export const CATEGORIES: Category[] = [];

export const TOOLS: Tool[] = [
  {
    slug: "pdf-suite",
    category: "pdf",
    name: "PDF Suite",
    blurb:
      "View, organize, annotate, merge, split, optimize, sign, watermark, redact, and convert PDF documents directly in your browser.",
    fields: [],
    system: "",
    instruction: "",
    isNew: true,
  },
  {
    slug: "reelcraft-studio",
    category: "video",
    name: "Reels Editor",
    blurb:
      "Short-form vertical video editor with real-time timeline compositing, overlays, filters, and beat-synced templates.",
    fields: [],
    system: "",
    instruction: "",
    isNew: true,
  },
];

export const getTool = (slug: string) => TOOLS.find((t) => t.slug === slug);
export const getCategory = (id: string) => CATEGORIES.find((c) => c.id === id);
export const toolsByCategory = (id: string) =>
  TOOLS.filter((t) => t.category === id);
