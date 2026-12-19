"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Code2, Copy, ExternalLink, X } from "lucide-react";
import { CATEGORIES, TOOLS } from "@/lib/tools";

export interface ToolEmbedButtonProps {
  toolSlug: string;
  toolName: string;
  label?: string;
}

function toComponentName(slug: string): string {
  const words = slug
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
  const base = words.join("") || "AivoraTool";
  return `${/^\d/.test(base) ? `Tool${base}` : base}Embed`;
}

export function ToolEmbedButton({
  toolSlug,
  toolName,
  label = "Embed",
}: ToolEmbedButtonProps) {
  const [open, setOpen] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState(toolSlug);
  const [embedTheme, setEmbedTheme] = useState<"dark" | "light">("dark");
  const [compactMode, setCompactMode] = useState(true);
  const [heightPx, setHeightPx] = useState(640);
  const [copiedType, setCopiedType] = useState<"url" | "iframe" | "react" | null>(
    null,
  );

  useEffect(() => {
    setSelectedSlug(toolSlug);
  }, [toolSlug]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const activeTool = useMemo(
    () => TOOLS.find((t) => t.slug === selectedSlug) ?? { slug: toolSlug, name: toolName },
    [selectedSlug, toolSlug, toolName],
  );

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://aivora.vercel.app";
  const embedPath = `/tools/${activeTool.slug}?embed=1&theme=${embedTheme}&compact=${
    compactMode ? "1" : "0"
  }`;
  const embedSrc = `${origin}${embedPath}`;
  const safeHeight = Math.min(1600, Math.max(360, Number(heightPx) || 640));
  const borderStyle =
    embedTheme === "dark" ? "1px solid #303336" : "1px solid #e2e8f0";

  const iframeSnippet = `<iframe
  src="${embedSrc}"
  title="Aivora · ${activeTool.name}"
  width="100%"
  height="${safeHeight}"
  style="border: ${borderStyle}; border-radius: 14px; overflow: hidden;"
  loading="lazy"
  allow="clipboard-write; microphone"
></iframe>`;

  const componentName = toComponentName(activeTool.slug);
  const reactSnippet = `export function ${componentName}() {
  return (
    <iframe
      src="${embedSrc}"
      title="Aivora · ${activeTool.name}"
      className="w-full rounded-[14px] border ${
        embedTheme === "dark" ? "border-[#303336]" : "border-slate-200"
      }"
      style={{ height: ${safeHeight} }}
      loading="lazy"
      allow="clipboard-write; microphone"
    />
  );
}`;

  async function handleCopy(text: string, type: "url" | "iframe" | "react") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  if (TOOLS.length === 0) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#303336] bg-[#141618] px-3.5 text-[13px] font-semibold text-[#F5F5F5] transition-colors duration-150 hover:border-[#3E4246] hover:bg-[#282B2E]"
      >
        <Code2 className="h-3.5 w-3.5 text-[#D9F238]" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Embed ${activeTool.name}`}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#303336] bg-[#202326] text-[#F5F5F5] shadow-2xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#303336] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg border border-[#303336] bg-[#141618] text-[#D9F238]">
                  <Code2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-[16px] font-semibold text-[#F5F5F5]">
                    Embed {activeTool.name} on Your Website
                  </h2>
                  <p className="text-[12px] text-[#71717A]">
                    Works cleanly in any site, docs portal, or React/Next.js app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close embed modal"
                className="grid h-8 w-8 place-items-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#282B2E] hover:text-[#F5F5F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[78vh] space-y-5 overflow-y-auto p-6">
              <p className="text-[13px] leading-relaxed text-[#A1A1AA]">
                Loading any tool with{" "}
                <code className="rounded border border-[#303336] bg-[#141618] px-1.5 py-0.5 text-[12px] text-[#D9F238]">
                  ?embed=1
                </code>{" "}
                automatically hides the sidebar, header, and related links so only the interactive workspace canvas renders.
              </p>

              {/* Controls */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="block text-[12px] font-medium text-[#A1A1AA]">
                    Tool to Embed
                  </span>
                  <select
                    value={selectedSlug}
                    onChange={(e) => setSelectedSlug(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#303336] bg-[#141618] px-3 text-[13px] text-[#F5F5F5] focus:border-[#D9F238] focus:outline-none"
                  >
                    {CATEGORIES.length > 0
                      ? CATEGORIES.map((cat) => (
                          <optgroup key={cat.id} label={cat.name}>
                            {TOOLS.filter((t) => t.category === cat.id).map((t) => (
                              <option key={t.slug} value={t.slug}>
                                {t.name}
                              </option>
                            ))}
                          </optgroup>
                        ))
                      : TOOLS.map((t) => (
                          <option key={t.slug} value={t.slug}>
                            {t.name}
                          </option>
                        ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="block text-[12px] font-medium text-[#A1A1AA]">
                    Widget Theme
                  </span>
                  <select
                    value={embedTheme}
                    onChange={(e) =>
                      setEmbedTheme(e.target.value as "dark" | "light")
                    }
                    className="h-10 w-full rounded-xl border border-[#303336] bg-[#141618] px-3 text-[13px] text-[#F5F5F5] focus:border-[#D9F238] focus:outline-none"
                  >
                    <option value="dark">Aivora Dark (#17191B)</option>
                    <option value="light">Light Canvas</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="block text-[12px] font-medium text-[#A1A1AA]">
                      Layout Density
                    </span>
                    <select
                      value={compactMode ? "compact" : "full"}
                      onChange={(e) => setCompactMode(e.target.value === "compact")}
                      className="h-10 w-full rounded-xl border border-[#303336] bg-[#141618] px-3 text-[13px] text-[#F5F5F5] focus:border-[#D9F238] focus:outline-none"
                    >
                      <option value="compact">Clean Canvas</option>
                      <option value="full">Canvas + Title</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-[12px] font-medium text-[#A1A1AA]">
                      Height (px)
                    </span>
                    <input
                      type="number"
                      min={360}
                      max={1600}
                      step={20}
                      value={heightPx}
                      onChange={(e) => setHeightPx(Number(e.target.value) || 640)}
                      className="h-10 w-full rounded-xl border border-[#303336] bg-[#141618] px-3 font-mono text-[13px] text-[#F5F5F5] focus:border-[#D9F238] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Direct URL */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#303336] bg-[#141618] px-3.5 py-2.5">
                <span className="truncate font-mono text-[12px] text-[#A1A1AA]">
                  {embedSrc}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleCopy(embedSrc, "url")}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#D9F238] hover:underline"
                  >
                    {copiedType === "url" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#35C98A]" />
                        <span className="text-[#35C98A]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                  <a
                    href={embedPath}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#A1A1AA] hover:text-[#F5F5F5]"
                  >
                    <span>Preview</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* HTML Iframe */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#A1A1AA]">
                    HTML Embed Code
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(iframeSnippet, "iframe")}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D9F238] hover:underline"
                  >
                    {copiedType === "iframe" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#35C98A]" />
                        <span className="text-[#35C98A]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy HTML</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-[#303336] bg-[#141618] p-4 font-mono text-[12px] leading-relaxed text-[#F5F5F5]">
                  {iframeSnippet}
                </pre>
              </div>

              {/* React Component */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#A1A1AA]">
                    React / Next.js Component
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(reactSnippet, "react")}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D9F238] hover:underline"
                  >
                    {copiedType === "react" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#35C98A]" />
                        <span className="text-[#35C98A]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy JSX</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-[#303336] bg-[#141618] p-4 font-mono text-[12px] leading-relaxed text-[#F5F5F5]">
                  {reactSnippet}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
