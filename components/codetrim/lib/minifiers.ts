export type SupportedLanguage = 'javascript' | 'css' | 'html' | 'json' | 'svg' | 'sql';

export interface MinifyOptions {
  // Shared
  preserveLicenseComments: boolean;
  // JS
  dropConsole: boolean;
  dropDebugger: boolean;
  preserveNewlines: boolean;
  // CSS
  shortenHex: boolean;
  stripZeroUnits: boolean;
  // HTML
  minifyInlineAssets: boolean;
  collapseBooleanAttributes: boolean;
  // JSON
  stripJsonComments: boolean;
  sortJsonKeys: boolean;
  // SVG
  stripSvgMetadata: boolean;
  roundSvgDecimals: boolean;
  svgPrecision: number;
  // SQL
  uppercaseSqlKeywords: boolean;
}

export const DEFAULT_OPTIONS: MinifyOptions = {
  preserveLicenseComments: true,
  dropConsole: false,
  dropDebugger: true,
  preserveNewlines: false,
  shortenHex: true,
  stripZeroUnits: true,
  minifyInlineAssets: true,
  collapseBooleanAttributes: true,
  stripJsonComments: true,
  sortJsonKeys: false,
  stripSvgMetadata: true,
  roundSvgDecimals: true,
  svgPrecision: 2,
  uppercaseSqlKeywords: false,
};

export interface MinifyResult {
  output: string;
  error: string | null;
  originalBytes: number;
  minifiedBytes: number;
  savedBytes: number;
  reductionPercent: number;
  originalLines: number;
  minifiedLines: number;
  durationMs: number;
}

export interface LanguageMeta {
  id: SupportedLanguage;
  label: string;
  shortLabel: string;
  extension: string;
  mimeType: string;
}

export const LANGUAGES: LanguageMeta[] = [
  { id: 'javascript', label: 'JavaScript', shortLabel: 'JS', extension: 'min.js', mimeType: 'application/javascript' },
  { id: 'css', label: 'CSS', shortLabel: 'CSS', extension: 'min.css', mimeType: 'text/css' },
  { id: 'html', label: 'HTML', shortLabel: 'HTML', extension: 'min.html', mimeType: 'text/html' },
  { id: 'json', label: 'JSON', shortLabel: 'JSON', extension: 'min.json', mimeType: 'application/json' },
  { id: 'svg', label: 'SVG', shortLabel: 'SVG', extension: 'min.svg', mimeType: 'image/svg+xml' },
  { id: 'sql', label: 'SQL', shortLabel: 'SQL', extension: 'min.sql', mimeType: 'application/sql' },
];

export const SAMPLES: Record<SupportedLanguage, string> = {
  javascript: `/*!
 * Analytics Beacon Helper
 * Zero-dependency browser utility
 */
function buildPayload(eventName, metadata = {}) {
  const timestamp = Date.now();
  const path = window.location.pathname || "/";
  const pattern = /^\\/app\\/[a-z0-9-]+$/i;

  if (!eventName || typeof eventName !== "string") {
    console.warn("Invalid event name provided");
    return null;
  }

  // Normalize query parameters cleanly
  const isAppRoute = pattern.test(path);
  const label = \`event:\${eventName}:\${isAppRoute ? "app" : "web"}\`;

  return {
    label,
    path,
    timestamp,
    meta: { ...metadata },
  };
}

export { buildPayload };`,

  css: `/*! Base Card Layout Styles */
.pricing-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0px, 1fr));
  gap: 24px;
  padding: 0px 16px 32px 16px;
  background-color: #ffffff;
  border: 1px solid #e2e8f0;
}

/* Responsive breakpoint adjustments */
@media (max-width: 768px) {
  .pricing-grid {
    grid-template-columns: 1fr;
    width: calc(100% - 32px);
    margin: 0px auto;
  }
}

.pricing-grid .card-title {
  color: #0f172a;
  font-size: 18px;
  line-height: 1.4;
  margin-bottom: 8px;
}`,

  html: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Landing Page</title>
    <!-- Primary Inline Theme Styles -->
    <style>
      body {
        margin: 0px;
        font-family: sans-serif;
        color: #112233;
      }
      .banner {
        padding: 16px 24px;
        background: #f8fafc;
      }
    </style>
  </head>
  <body>
    <!-- Hero Container -->
    <main class="banner">
      <h1>Fast Client-Side Assets</h1>
      <button type="button" disabled="disabled">Ready</button>
      <pre>
        Preserved   preformatted
        code block spacing
      </pre>
    </main>
    <script>
      // Initialize page view timestamp
      const loadedAt = Date.now();
      document.documentElement.dataset.ready = String(loadedAt);
    </script>
  </body>
</html>`,

  json: `{
  // Application bundle manifest
  "name": "website-toolkit",
  "version": "1.4.0",
  "private": true,
  "scripts": {
    "build": "vite build",
    "preview": "vite preview"
  },
  "features": [
    "offline-ready",
    "zero-api",
    "instant-compression"
  ],
  "limits": {
    "maxFileSizeKb": 5120,
    "precision": 2
  }
}`,

  svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 120.000 120.000" width="120" height="120">
  <!-- Vector Brand Emblem -->
  <metadata>Created with vector editor</metadata>
  <rect x="10.000" y="10.000" width="100.000" height="100.000" rx="16.500" fill="#2563EB" />
  <path d="M 34.125 60.456 L 52.875 78.902 L 86.250 42.108" fill="none" stroke="#FFFFFF" stroke-width="8.500" stroke-linecap="round" stroke-linejoin="round" />
</svg>`,

  sql: `-- Fetch monthly active workspace totals
SELECT
  w.id,
  w.slug,
  COUNT(e.id) AS total_events,
  MAX(e.created_at) AS last_activity
FROM workspaces w
LEFT JOIN telemetry_events e
  ON e.workspace_id = w.id
/* Exclude archived workspaces */
WHERE w.archived_at IS NULL
  AND e.created_at >= '2026-01-01'
GROUP BY w.id, w.slug
ORDER BY total_events DESC;`,
};

const textEncoder = new TextEncoder();

export function getByteLength(str: string): number {
  return textEncoder.encode(str).length;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function measureGzipBytes(str: string): Promise<number | null> {
  if (!str) return 0;
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
    const buffer = await new Response(stream).arrayBuffer();
    return buffer.byteLength;
  } catch {
    return null;
  }
}

export function detectLanguageFromFilename(filename: string): SupportedLanguage | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs') || lower.endsWith('.ts')) return 'javascript';
  if (lower.endsWith('.css') || lower.endsWith('.scss')) return 'css';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.json') || lower.endsWith('.jsonc')) return 'json';
  if (lower.endsWith('.svg') || lower.endsWith('.xml')) return 'svg';
  if (lower.endsWith('.sql')) return 'sql';
  return null;
}

export function detectLanguageFromContent(code: string): SupportedLanguage | null {
  const trimmed = code.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('<svg') || (trimmed.startsWith('<?xml') && trimmed.includes('<svg'))) return 'svg';
  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || /^<(div|main|section|head|body|table|form)\b/i.test(trimmed)) return 'html';
  if ((trimmed.startsWith('{') || trimmed.startsWith('[')) && (trimmed.endsWith('}') || trimmed.endsWith(']'))) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      // fall through
    }
  }
  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH)\b/i.test(trimmed)) return 'sql';
  if (/^\s*(@media|@import|@keyframes|:root|[.#a-zA-Z0-9_-]+\s*\{[^}]*:[^}]*\})/m.test(trimmed) && !/\b(function|const|let|var|import|export)\b/.test(trimmed)) {
    return 'css';
  }
  return null;
}

// ============================================================================
// JavaScript Minifier (Lexer + ASI-safe compact emitter)
// ============================================================================

const JS_REGEX_PREV_KEYWORDS = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof', 'in',
  'instanceof', 'new', 'else', 'do', 'yield', 'await', 'of',
]);

const JS_ASI_KEYWORDS = new Set(['return', 'throw', 'break', 'continue', 'yield']);

function isIdentStart(ch: string): boolean {
  return /[a-zA-Z_$]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[a-zA-Z0-9_$]/.test(ch);
}

function isWordToken(tok: string): boolean {
  return /^[a-zA-Z0-9_$]+/.test(tok) || /^[0-9]/.test(tok);
}

function canEndStatement(tok: string): boolean {
  if (!tok) return false;
  if (tok === ')' || tok === ']' || tok === '++' || tok === '--' || tok === '}') return true;
  if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`') || tok.startsWith('/')) return true;
  if (isWordToken(tok)) {
    const nonEndKeywords = new Set([
      'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'try', 'catch',
      'finally', 'function', 'class', 'const', 'let', 'var', 'import', 'export',
      'typeof', 'void', 'delete', 'in', 'instanceof', 'new', 'of',
    ]);
    return !nonEndKeywords.has(tok);
  }
  return false;
}

function canStartStatement(tok: string): boolean {
  if (!tok) return false;
  if (tok === '(' || tok === '[' || tok === '{' || tok === '!' || tok === '~' || tok === '+' || tok === '-' || tok === '++' || tok === '--') return true;
  if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`') || tok.startsWith('/')) return true;
  return isWordToken(tok);
}

function canPrecedeRegex(prevTok: string): boolean {
  if (!prevTok) return true;
  if (JS_REGEX_PREV_KEYWORDS.has(prevTok)) return true;
  const lastChar = prevTok[prevTok.length - 1];
  return '([,{;:=?!~&|^+-%<>'.includes(lastChar) || prevTok === '/';
}

type JsToken = {
  type: 'code' | 'comment' | 'newline';
  value: string;
};

function tokenizeJS(input: string): JsToken[] {
  const tokens: JsToken[] = [];
  const len = input.length;
  let i = 0;
  let lastSignificant = '';
  const templateBraceStack: number[] = [];

  const pushCode = (val: string) => {
    tokens.push({ type: 'code', value: val });
    lastSignificant = val;
  };

  while (i < len) {
    const ch = input[i];

    // Template literal continuation if closing brace matches template interpolation
    if (ch === '}' && templateBraceStack.length > 0) {
      const top = templateBraceStack[templateBraceStack.length - 1];
      if (top === 1) {
        templateBraceStack.pop();
        let tpl = '}';
        i++;
        while (i < len) {
          const tc = input[i];
          if (tc === '\\' && i + 1 < len) {
            tpl += tc + input[i + 1];
            i += 2;
          } else if (tc === '$' && input[i + 1] === '{') {
            tpl += '${';
            i += 2;
            templateBraceStack.push(1);
            break;
          } else if (tc === '`') {
            tpl += '`';
            i++;
            break;
          } else {
            tpl += tc;
            i++;
          }
        }
        pushCode(tpl);
        continue;
      } else {
        templateBraceStack[templateBraceStack.length - 1] = top - 1;
        pushCode('}');
        i++;
        continue;
      }
    }

    if (ch === '{' && templateBraceStack.length > 0) {
      templateBraceStack[templateBraceStack.length - 1]++;
      pushCode('{');
      i++;
      continue;
    }

    // Newlines
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      i++;
      if (tokens.length > 0 && tokens[tokens.length - 1].type !== 'newline') {
        tokens.push({ type: 'newline', value: '\n' });
      }
      continue;
    }

    // Horizontal whitespace
    if (ch === ' ' || ch === '\t' || ch === '\f' || ch === '\v') {
      i++;
      continue;
    }

    // Comments
    if (ch === '/' && input[i + 1] === '/') {
      const start = i;
      i += 2;
      while (i < len && input[i] !== '\n' && input[i] !== '\r') i++;
      tokens.push({ type: 'comment', value: input.slice(start, i) });
      continue;
    }

    if (ch === '/' && input[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < len && !(input[i] === '*' && input[i + 1] === '/')) i++;
      i = Math.min(len, i + 2);
      tokens.push({ type: 'comment', value: input.slice(start, i) });
      continue;
    }

    // Regex literal
    if (ch === '/' && canPrecedeRegex(lastSignificant)) {
      let reg = '/';
      i++;
      let inClass = false;
      while (i < len) {
        const rc = input[i];
        if (rc === '\\' && i + 1 < len) {
          reg += rc + input[i + 1];
          i += 2;
        } else if (rc === '[' && !inClass) {
          inClass = true;
          reg += rc;
          i++;
        } else if (rc === ']' && inClass) {
          inClass = false;
          reg += rc;
          i++;
        } else if (rc === '/' && !inClass) {
          reg += '/';
          i++;
          while (i < len && /[a-zA-Z]/.test(input[i])) {
            reg += input[i];
            i++;
          }
          break;
        } else if (rc === '\n' || rc === '\r') {
          break;
        } else {
          reg += rc;
          i++;
        }
      }
      pushCode(reg);
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = quote;
      i++;
      while (i < len) {
        const sc = input[i];
        if (sc === '\\' && i + 1 < len) {
          str += sc + input[i + 1];
          i += 2;
        } else if (sc === quote) {
          str += quote;
          i++;
          break;
        } else {
          str += sc;
          i++;
        }
      }
      pushCode(str);
      continue;
    }

    // Template literal start
    if (ch === '`') {
      let tpl = '`';
      i++;
      while (i < len) {
        const tc = input[i];
        if (tc === '\\' && i + 1 < len) {
          tpl += tc + input[i + 1];
          i += 2;
        } else if (tc === '$' && input[i + 1] === '{') {
          tpl += '${';
          i += 2;
          templateBraceStack.push(1);
          break;
        } else if (tc === '`') {
          tpl += '`';
          i++;
          break;
        } else {
          tpl += tc;
          i++;
        }
      }
      pushCode(tpl);
      continue;
    }

    // Identifiers / keywords
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(input[i])) i++;
      pushCode(input.slice(start, i));
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] || ''))) {
      const start = i;
      i++;
      while (i < len && /[a-zA-Z0-9_.]/.test(input[i])) {
        if ((input[i] === 'e' || input[i] === 'E') && (input[i + 1] === '+' || input[i + 1] === '-')) {
          i += 2;
        } else {
          i++;
        }
      }
      pushCode(input.slice(start, i));
      continue;
    }

    // Multi-char operators
    const threeChar = input.slice(i, i + 3);
    if (['===', '!==', '>>>', '<<=', '>>=', '**=', '&&=', '||=', '??=', '...'].includes(threeChar)) {
      pushCode(threeChar);
      i += 3;
      continue;
    }
    const twoChar = input.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||', '??', '++', '--', '=>', '+=', '-=', '*=', '/=', '%=', '**', '<<', '>>', '?.'].includes(twoChar)) {
      pushCode(twoChar);
      i += 2;
      continue;
    }

    pushCode(ch);
    i++;
  }

  return tokens;
}

function stripConsoleCalls(tokens: JsToken[]): JsToken[] {
  const result: JsToken[] = [];
  const methods = new Set(['log', 'info', 'debug', 'warn', 'trace']);

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (
      t.type === 'code' &&
      t.value === 'console' &&
      tokens[i + 1]?.type === 'code' &&
      tokens[i + 1]?.value === '.' &&
      tokens[i + 2]?.type === 'code' &&
      methods.has(tokens[i + 2].value) &&
      tokens[i + 3]?.type === 'code' &&
      tokens[i + 3]?.value === '('
    ) {
      // Only strip if at a clean statement boundary
      let prevIdx = result.length - 1;
      while (prevIdx >= 0 && result[prevIdx].type !== 'code') prevIdx--;
      const prevVal = prevIdx >= 0 ? result[prevIdx].value : '';
      const atBoundary = !prevVal || prevVal === ';' || prevVal === '{' || prevVal === '}';

      if (atBoundary) {
        let depth = 1;
        let j = i + 4;
        while (j < tokens.length && depth > 0) {
          if (tokens[j].type === 'code') {
            if (tokens[j].value === '(') depth++;
            else if (tokens[j].value === ')') depth--;
          }
          j++;
        }
        if (tokens[j]?.type === 'code' && tokens[j].value === ';') {
          j++;
        }
        i = j - 1;
        continue;
      }
    }
    result.push(t);
  }
  return result;
}

export function minifyJS(input: string, options: MinifyOptions): string {
  let tokens = tokenizeJS(input);

  if (options.dropConsole) {
    tokens = stripConsoleCalls(tokens);
  }

  if (options.dropDebugger) {
    const filtered: JsToken[] = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === 'code' && tokens[i].value === 'debugger') {
        if (tokens[i + 1]?.type === 'code' && tokens[i + 1].value === ';') {
          i++;
        }
        continue;
      }
      filtered.push(tokens[i]);
    }
    tokens = filtered;
  }

  let out = '';
  let prevCode = '';
  let sawNewline = false;

  for (const tok of tokens) {
    if (tok.type === 'comment') {
      if (options.preserveLicenseComments && tok.value.startsWith('/*!')) {
        if (out && !out.endsWith('\n')) out += '\n';
        out += tok.value + '\n';
        prevCode = '';
        sawNewline = false;
      }
      continue;
    }

    if (tok.type === 'newline') {
      sawNewline = true;
      continue;
    }

    const val = tok.value;

    if (!prevCode) {
      out += val;
      prevCode = val;
      sawNewline = false;
      continue;
    }

    // Decide separator between prevCode and val
    const needsSpace =
      (isWordToken(prevCode) && isWordToken(val)) ||
      (prevCode.endsWith('+') && val.startsWith('+')) ||
      (prevCode.endsWith('-') && val.startsWith('-')) ||
      (prevCode === '/' && val.startsWith('/'));

    if (sawNewline) {
      if (options.preserveNewlines) {
        out += '\n' + val;
      } else if (JS_ASI_KEYWORDS.has(prevCode) && canStartStatement(val)) {
        out += '\n' + val;
      } else if (canEndStatement(prevCode) && canStartStatement(val)) {
        // Use newline to preserve ASI safely without altering runtime semantics
        out += '\n' + val;
      } else if (needsSpace) {
        out += ' ' + val;
      } else {
        out += val;
      }
    } else if (needsSpace) {
      out += ' ' + val;
    } else {
      out += val;
    }

    prevCode = val;
    sawNewline = false;
  }

  return out.trim();
}

// ============================================================================
// CSS Minifier
// ============================================================================

export function minifyCSS(input: string, options: MinifyOptions): string {
  const len = input.length;
  let i = 0;
  let out = '';
  let inCalcDepth = 0;

  while (i < len) {
    const ch = input[i];

    // Comments
    if (ch === '/' && input[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < len && !(input[i] === '*' && input[i + 1] === '/')) i++;
      i = Math.min(len, i + 2);
      const comment = input.slice(start, i);
      if (options.preserveLicenseComments && comment.startsWith('/*!')) {
        out += comment;
      }
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = quote;
      i++;
      while (i < len) {
        const sc = input[i];
        if (sc === '\\' && i + 1 < len) {
          str += sc + input[i + 1];
          i += 2;
        } else if (sc === quote) {
          str += quote;
          i++;
          break;
        } else {
          str += sc;
          i++;
        }
      }
      out += str;
      continue;
    }

    // Track calc(...) / min(...) / max(...) / clamp(...) so + and - keep spaces
    if (/[a-zA-Z]/.test(ch)) {
      const slice = input.slice(i, i + 6).toLowerCase();
      if (slice.startsWith('calc(') || slice.startsWith('min(') || slice.startsWith('max(') || slice.startsWith('clamp(')) {
        const parenIdx = input.indexOf('(', i);
        out += input.slice(i, parenIdx + 1);
        i = parenIdx + 1;
        inCalcDepth++;
        continue;
      }
    }

    if (ch === '(' && inCalcDepth > 0) {
      inCalcDepth++;
      out += '(';
      i++;
      continue;
    }

    if (ch === ')' && inCalcDepth > 0) {
      inCalcDepth--;
      out += ')';
      i++;
      continue;
    }

    // Collapse whitespace
    if (/\s/.test(ch)) {
      while (i < len && /\s/.test(input[i])) i++;
      const prev = out[out.length - 1] || '';
      const next = input[i] || '';
      if (!prev || !next) continue;

      if (inCalcDepth > 0 && (prev === '+' || prev === '-' || next === '+' || next === '-')) {
        out += ' ';
        continue;
      }

      const noSpaceBefore = '{}:;,)>~';
      const noSpaceAfter = '{}:;,(>~!';
      if (noSpaceAfter.includes(prev) || noSpaceBefore.includes(next)) {
        continue;
      }

      out += ' ';
      continue;
    }

    // Drop trailing semicolon before '}'
    if (ch === '}' && out.endsWith(';')) {
      out = out.slice(0, -1) + '}';
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  // Post-process safe micro-optimizations outside quotes
  if (options.shortenHex) {
    out = out.replace(/(:\s*|,\s*|\s)#([0-9a-fA-F])\2([0-9a-fA-F])\3([0-9a-fA-F])\4\b/g, '$1#$2$3$4');
  }

  if (options.stripZeroUnits) {
    out = out.replace(/(^|[\s:,(])0(?:px|em|rem|pt|pc|in|cm|mm|ex|ch|vw|vh|vmin|vmax)\b/gi, '$10');
  }

  return out.trim();
}

// ============================================================================
// HTML Minifier
// ============================================================================

export function minifyHTML(input: string, options: MinifyOptions): string {
  const tokens: Array<{ type: 'raw' | 'tag' | 'comment' | 'text'; value: string }> = [];
  const len = input.length;
  let i = 0;

  while (i < len) {
    if (input[i] === '<') {
      // HTML comment
      if (input.startsWith('<!--', i)) {
        const end = input.indexOf('-->', i + 4);
        const closeIdx = end === -1 ? len : end + 3;
        const comment = input.slice(i, closeIdx);
        tokens.push({ type: 'comment', value: comment });
        i = closeIdx;
        continue;
      }

      // Raw preserved blocks: pre, textarea, code, script, style
      const rawMatch = input.slice(i).match(/^<(pre|textarea|code|script|style)(\b[^>]*)>/i);
      if (rawMatch) {
        const tagName = rawMatch[1].toLowerCase();
        const openTag = rawMatch[0];
        const closeRegex = new RegExp(`</${tagName}\\s*>`, 'i');
        const rest = input.slice(i + openTag.length);
        const closeMatch = rest.match(closeRegex);
        if (closeMatch && closeMatch.index !== undefined) {
          const inner = rest.slice(0, closeMatch.index);
          const closeTag = `</${tagName}>`;
          let processedInner = inner;

          if (options.minifyInlineAssets) {
            if (tagName === 'style') {
              processedInner = minifyCSS(inner, options);
            } else if (tagName === 'script') {
              const typeMatch = openTag.match(/\btype\s*=\s*["']?([^"'\s>]+)/i);
              const scriptType = typeMatch ? typeMatch[1].toLowerCase() : '';
              if (!scriptType || scriptType.includes('javascript') || scriptType === 'module') {
                processedInner = minifyJS(inner, options);
              } else if (scriptType.includes('json')) {
                try {
                  processedInner = JSON.stringify(JSON.parse(inner));
                } catch {
                  processedInner = inner.trim();
                }
              }
            }
          }

          tokens.push({ type: 'tag', value: openTag });
          tokens.push({ type: 'raw', value: processedInner });
          tokens.push({ type: 'tag', value: closeTag });
          i += openTag.length + closeMatch.index + closeMatch[0].length;
          continue;
        }
      }

      // Normal tag or DOCTYPE
      let j = i + 1;
      let quote: string | null = null;
      while (j < len) {
        const c = input[j];
        if (quote) {
          if (c === quote) quote = null;
        } else {
          if (c === '"' || c === "'") quote = c;
          else if (c === '>') {
            j++;
            break;
          }
        }
        j++;
      }
      tokens.push({ type: 'tag', value: input.slice(i, j) });
      i = j;
    } else {
      const nextTag = input.indexOf('<', i);
      const end = nextTag === -1 ? len : nextTag;
      tokens.push({ type: 'text', value: input.slice(i, end) });
      i = end;
    }
  }

  let out = '';
  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    if (tok.type === 'comment') {
      if (tok.value.startsWith('<!--[if') || tok.value.includes('<![endif]')) {
        out += tok.value;
      }
      continue;
    }
    if (tok.type === 'raw') {
      out += tok.value;
      continue;
    }
    if (tok.type === 'tag') {
      let tag = tok.value.replace(/\s+/g, ' ').replace(/\s+>/g, '>').replace(/\s+\/>/g, '/>');
      if (options.collapseBooleanAttributes) {
        tag = tag.replace(
          /\b(disabled|checked|readonly|required|multiple|selected|hidden|autofocus|novalidate|open|defer|async)\s*=\s*(?:"\1"|'\1'|\1)/gi,
          '$1'
        );
      }
      out += tag;
      continue;
    }
    // Text node
    const collapsed = tok.value.replace(/\s+/g, ' ');
    if (collapsed === ' ') {
      const prev = tokens[idx - 1];
      const next = tokens[idx + 1];
      // Preserve single space between inline elements/words, drop pure indentation between tags
      if (prev?.type === 'tag' && next?.type === 'tag') {
        const inlineRegex = /^<\/?(?:a|abbr|b|bdi|bdo|br|cite|code|data|em|i|kbd|mark|q|s|samp|small|span|strong|sub|sup|time|u|var|button|label|input|select|textarea)\b/i;
        if (inlineRegex.test(prev.value) || inlineRegex.test(next.value)) {
          out += ' ';
        }
      }
    } else {
      out += collapsed;
    }
  }

  return out.trim();
}

// ============================================================================
// JSON / JSONC Minifier
// ============================================================================

function stripJsonCommentsAndTrailingCommas(input: string): string {
  let out = '';
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (ch === '"') {
      out += '"';
      i++;
      while (i < len) {
        const sc = input[i];
        out += sc;
        i++;
        if (sc === '\\' && i < len) {
          out += input[i];
          i++;
        } else if (sc === '"') {
          break;
        }
      }
      continue;
    }
    if (ch === '/' && input[i + 1] === '/') {
      i += 2;
      while (i < len && input[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && input[i + 1] === '*') {
      i += 2;
      while (i < len && !(input[i] === '*' && input[i + 1] === '/')) i++;
      i = Math.min(len, i + 2);
      continue;
    }
    out += ch;
    i++;
  }

  // Remove trailing commas safely outside strings
  let clean = '';
  let inStr = false;
  for (let j = 0; j < out.length; j++) {
    const c = out[j];
    if (c === '"' && out[j - 1] !== '\\') {
      inStr = !inStr;
      clean += c;
      continue;
    }
    if (!inStr && c === ',') {
      let k = j + 1;
      while (k < out.length && /\s/.test(out[k])) k++;
      if (out[k] === '}' || out[k] === ']') {
        continue;
      }
    }
    clean += c;
  }

  return clean;
}

function sortJsonDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortJsonDeep);
  if (val !== null && typeof val === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(val as Record<string, unknown>).sort()) {
      sorted[key] = sortJsonDeep((val as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return val;
}

export function minifyJSON(input: string, options: MinifyOptions): { output: string; error: string | null } {
  if (!input.trim()) return { output: '', error: null };
  try {
    const prepared = options.stripJsonComments ? stripJsonCommentsAndTrailingCommas(input) : input;
    const parsed = JSON.parse(prepared);
    const finalObj = options.sortJsonKeys ? sortJsonDeep(parsed) : parsed;
    return { output: JSON.stringify(finalObj), error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return { output: '', error: msg };
  }
}

// ============================================================================
// SVG / XML Minifier
// ============================================================================

export function minifySVG(input: string, options: MinifyOptions): string {
  let out = input;

  // Remove XML comments
  out = out.replace(/<!--[\s\S]*?-->/g, '');

  if (options.stripSvgMetadata) {
    out = out.replace(/<metadata\b[^>]*>[\s\S]*?<\/metadata>/gi, '');
    out = out.replace(/\s+(?:xmlns:)?(?:inkscape|sodipodi|sketch):[a-zA-Z0-9_-]+="[^"]*"/g, '');
    out = out.replace(/\s+xmlns:(?:inkscape|sodipodi|sketch)="[^"]*"/g, '');
  }

  // Collapse whitespace inside tags & between tags
  out = out.replace(/>\s+</g, '><');
  out = out.replace(/<([^>]+)>/g, (_, inside: string) => {
    const normalized = inside.replace(/\s+/g, ' ').replace(/\s+\/$/, '/').trim();
    return `<${normalized}>`;
  });

  if (options.roundSvgDecimals) {
    const precision = Math.max(0, Math.min(4, options.svgPrecision));
    out = out.replace(/\b(d|points|viewBox|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|stroke-width)="([^"]+)"/g, (_, attr: string, val: string) => {
      const rounded = val.replace(/-?\d+\.\d+/g, (num) => {
        const parsed = Number(parseFloat(num).toFixed(precision));
        return String(parsed);
      });
      return `${attr}="${rounded}"`;
    });
  }

  return out.trim();
}

// ============================================================================
// SQL Minifier
// ============================================================================

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'AS',
  'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'ON', 'USING',
  'GROUP', 'BY', 'HAVING', 'ORDER', 'ASC', 'DESC', 'LIMIT', 'OFFSET',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE',
  'ALTER', 'DROP', 'INDEX', 'VIEW', 'WITH', 'UNION', 'ALL', 'DISTINCT',
  'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
]);

export function minifySQL(input: string, options: MinifyOptions): string {
  const len = input.length;
  let i = 0;
  let out = '';

  while (i < len) {
    const ch = input[i];

    // Quoted strings or identifiers
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      let str = quote;
      i++;
      while (i < len) {
        const sc = input[i];
        str += sc;
        i++;
        if (sc === quote) {
          if (input[i] === quote) {
            str += quote;
            i++;
          } else {
            break;
          }
        }
      }
      out += str;
      continue;
    }

    // Line comments --
    if (ch === '-' && input[i + 1] === '-') {
      i += 2;
      while (i < len && input[i] !== '\n') i++;
      continue;
    }

    // Block comments /* */
    if (ch === '/' && input[i + 1] === '*') {
      i += 2;
      while (i < len && !(input[i] === '*' && input[i + 1] === '/')) i++;
      i = Math.min(len, i + 2);
      continue;
    }

    // Whitespace
    if (/\s/.test(ch)) {
      while (i < len && /\s/.test(input[i])) i++;
      const prev = out[out.length - 1] || '';
      const next = input[i] || '';
      if (!prev || !next) continue;
      if (prev === '(' || prev === ',' || prev === ';' || next === ')' || next === ',' || next === ';') {
        continue;
      }
      out += ' ';
      continue;
    }

    // Words for optional keyword uppercasing
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      i++;
      while (i < len && /[a-zA-Z0-9_$]/.test(input[i])) i++;
      const word = input.slice(start, i);
      if (options.uppercaseSqlKeywords && SQL_KEYWORDS.has(word.toUpperCase())) {
        out += word.toUpperCase();
      } else {
        out += word;
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out.trim();
}

// ============================================================================
// Unified Runner
// ============================================================================

export function minifyCode(
  input: string,
  language: SupportedLanguage,
  options: MinifyOptions
): MinifyResult {
  const startTime = performance.now();
  const originalBytes = getByteLength(input);
  const originalLines = input ? input.split(/\r\n|\r|\n/).length : 0;

  let output = '';
  let error: string | null = null;

  if (input.trim()) {
    switch (language) {
      case 'javascript':
        output = minifyJS(input, options);
        break;
      case 'css':
        output = minifyCSS(input, options);
        break;
      case 'html':
        output = minifyHTML(input, options);
        break;
      case 'json': {
        const res = minifyJSON(input, options);
        output = res.output;
        error = res.error;
        break;
      }
      case 'svg':
        output = minifySVG(input, options);
        break;
      case 'sql':
        output = minifySQL(input, options);
        break;
    }
  }

  const minifiedBytes = getByteLength(output);
  const savedBytes = error ? 0 : Math.max(0, originalBytes - minifiedBytes);
  const reductionPercent =
    error || originalBytes === 0 ? 0 : Math.max(0, (savedBytes / originalBytes) * 100);
  const minifiedLines = output ? output.split(/\r\n|\r|\n/).length : 0;
  const durationMs = Math.max(0.1, performance.now() - startTime);

  return {
    output,
    error,
    originalBytes,
    minifiedBytes,
    savedBytes,
    reductionPercent,
    originalLines,
    minifiedLines,
    durationMs,
  };
}
