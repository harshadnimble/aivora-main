import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

const EMBED_SNIPPET = `<div id="site-minimizer" style="max-width:720px;font-family:system-ui,sans-serif">
  <select id="cm-lang">
    <option value="css">CSS</option>
    <option value="html">HTML</option>
    <option value="json">JSON</option>
  </select>
  <textarea id="cm-in" rows="6" style="width:100%;margin:8px 0;font-family:monospace" placeholder="Paste code..."></textarea>
  <button id="cm-run" type="button">Minify Code</button>
  <span id="cm-stats" style="margin-left:10px;font-size:12px"></span>
  <textarea id="cm-out" rows="6" readonly style="width:100%;margin-top:8px;font-family:monospace"></textarea>
</div>
<script>
  document.getElementById("cm-run").addEventListener("click", () => {
    const lang = document.getElementById("cm-lang").value;
    const raw = document.getElementById("cm-in").value;
    let out = raw;
    if (lang === "json") {
      out = JSON.stringify(JSON.parse(raw));
    } else if (lang === "css") {
      out = raw.replace(/\\/\\*[\\s\\S]*?\\*\\//g, "").replace(/\\s+/g, " ")
        .replace(/\\s*([{}:;,])\\s*/g, "$1").replace(/;}/g, "}").trim();
    } else if (lang === "html") {
      out = raw.replace(/<!--[\\s\\S]*?-->/g, "").replace(/>\\s+</g, "><")
        .replace(/\\s{2,}/g, " ").trim();
    }
    document.getElementById("cm-out").value = out;
    const pct = raw.length ? (((raw.length - out.length) / raw.length) * 100).toFixed(1) : "0.0";
    document.getElementById("cm-stats").textContent = raw.length + "B -> " + out.length + "B (-" + pct + "%)";
  });
</script>`;

export function WebsiteEmbedSection() {
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(EMBED_SNIPPET);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // ignore clipboard block
    }
  };

  return (
    <div className="space-y-12 border-t border-slate-200 pt-10 dark:border-slate-800">
      {/* Embed Snippet Section */}
      <section id="embed" className="scroll-mt-20 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Zero-API Website Embed
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Need a lightweight minifier widget directly inside your own static site, docs portal, or CMS?
            Copy this standalone snippet—it runs 100% client-side with zero external scripts, keys, or network calls.
          </p>
          <div className="space-y-2 pt-2 text-xs text-slate-600 dark:text-slate-400">
            <p>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Self-hosted ready:</span>{' '}
              Works on static HTML, GitHub Pages, Netlify, Vercel, or offline intranets.
            </p>
            <p>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Zero external requests:</span>{' '}
              All tokenization and compression runs inside the visitor&apos;s browser tab.
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/90">
            <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-300">
              embed-minimizer.html
            </span>
            <button
              type="button"
              onClick={handleCopySnippet}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-200/70 hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {copiedSnippet ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedSnippet ? 'Snippet Copied' : 'Copy Snippet'}</span>
            </button>
          </div>
          <pre className="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
            <code>{EMBED_SNIPPET}</code>
          </pre>
        </div>
      </section>

      {/* Reference & Shortcuts */}
      <section
        id="reference"
        className="scroll-mt-20 grid grid-cols-1 gap-8 border-t border-slate-200 pt-10 md:grid-cols-3 dark:border-slate-800"
      >
        <div className="space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Supported Formats
          </h3>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            JavaScript and TypeScript (.js, .mjs, .ts), CSS (.css), HTML (.html) with inline style/script
            minification, JSON and JSONC (.json, .jsonc), SVG (.svg), and SQL (.sql).
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Safe Lexer Guarantees
          </h3>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Preserves string literals, template interpolations, regex literals, CSS calc() operator spacing,
            and HTML pre/textarea/code blocks without sending bytes to any external API.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Keyboard Shortcuts
          </h3>
          <dl className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center justify-between gap-4">
              <dt>Run Minify (Manual mode)</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">Ctrl / Cmd + Enter</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt>Copy Minified Output</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">Ctrl / Cmd + Shift + C</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt>Indent Inside Editor</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">Tab</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
