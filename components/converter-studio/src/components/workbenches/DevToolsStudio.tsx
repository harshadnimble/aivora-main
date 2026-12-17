import React, { useEffect, useMemo, useState } from 'react';
import { load as yamlLoad, dump as yamlDump } from 'js-yaml';
import { Copy, Check, RefreshCw } from 'lucide-react';
import { parseTOML, serializeTOML } from '../../lib/converter/encoders';

export type DevToolMode = 'formatter' | 'encoders' | 'security' | 'text-regex' | 'hex';

interface DevToolsStudioProps {
  initialMode?: DevToolMode;
}

const MODES: { id: DevToolMode; label: string }[] = [
  { id: 'formatter', label: 'Code Formatters' },
  { id: 'encoders', label: 'Base64 / URL / JWT' },
  { id: 'security', label: 'Hash / UUID / Password' },
  { id: 'text-regex', label: 'Regex / Diff / Case' },
  { id: 'hex', label: 'Hex Dump' },
];

export const DevToolsStudio: React.FC<DevToolsStudioProps> = ({ initialMode = 'formatter' }) => {
  const [mode, setMode] = useState<DevToolMode>(initialMode);
  const [copied, setCopied] = useState(false);

  // Formatter state
  const [lang, setLang] = useState<'json' | 'yaml' | 'toml' | 'css' | 'html' | 'sql'>('json');
  const [fmtInput, setFmtInput] = useState('{"service":"Filee Web","local":true,"tools":["convert","compress","merge"]}');
  const [fmtOutput, setFmtOutput] = useState('');
  const [fmtError, setFmtError] = useState<string | null>(null);

  // Encoders state
  const [encType, setEncType] = useState<'base64' | 'url' | 'html' | 'jwt'>('base64');
  const [encInput, setEncInput] = useState('Hello Filee Web!');
  const [encOutput, setEncOutput] = useState('');

  // Security state
  const [hashInput, setHashInput] = useState('filee-web-secret-payload');
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [generatedIds, setGeneratedIds] = useState<string[]>([]);

  // Regex / Diff / Case state
  const [regexPattern, setRegexPattern] = useState('\\b[A-Z][a-z]+\\b');
  const [regexFlags, setRegexFlags] = useState('g');
  const [regexText, setRegexText] = useState('Filee Web converts Images, Documents, Audio, and Subtitles.');
  const [diffA, setDiffA] = useState('version: 1.0\nmode: fast\ncache: false');
  const [diffB, setDiffB] = useState('version: 1.1\nmode: fast\ncache: true');
  const [caseText, setCaseText] = useState('Drag and drop radial file converter');

  // Hex dump state
  const [hexRows, setHexRows] = useState<string[]>([]);
  const [hexName, setHexName] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const runFormat = (minify = false) => {
    setFmtError(null);
    try {
      if (lang === 'json') {
        const parsed = JSON.parse(fmtInput);
        setFmtOutput(minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2));
      } else if (lang === 'yaml') {
        const parsed = yamlLoad(fmtInput);
        setFmtOutput(yamlDump(parsed, { lineWidth: 100 }));
      } else if (lang === 'toml') {
        const parsed = parseTOML(fmtInput);
        setFmtOutput(serializeTOML(parsed));
      } else if (lang === 'css') {
        if (minify) {
          setFmtOutput(fmtInput.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1').trim());
        } else {
          setFmtOutput(
            fmtInput
              .replace(/\s*{\s*/g, ' {\n  ')
              .replace(/;\s*/g, ';\n  ')
              .replace(/\s*}\s*/g, '\n}\n')
              .trim()
          );
        }
      } else if (lang === 'html') {
        if (minify) {
          setFmtOutput(fmtInput.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim());
        } else {
          setFmtOutput(fmtInput.replace(/>\s*</g, '>\n<').trim());
        }
      } else if (lang === 'sql') {
        const keywords = /\b(SELECT|FROM|WHERE|AND|OR|ORDER BY|GROUP BY|INSERT INTO|VALUES|UPDATE|SET|JOIN|LEFT JOIN|LIMIT)\b/gi;
        setFmtOutput(
          minify
            ? fmtInput.replace(/\s+/g, ' ').trim()
            : fmtInput.replace(keywords, (m) => `\n${m.toUpperCase()}`).trim()
        );
      }
    } catch (e) {
      setFmtError(e instanceof Error ? e.message : 'Invalid syntax');
    }
  };

  const runEncode = (direction: 'encode' | 'decode') => {
    try {
      if (encType === 'base64') {
        if (direction === 'encode') {
          const bytes = new TextEncoder().encode(encInput);
          let bin = '';
          bytes.forEach((b) => (bin += String.fromCharCode(b)));
          setEncOutput(btoa(bin));
        } else {
          const bin = atob(encInput.trim());
          const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
          setEncOutput(new TextDecoder().decode(bytes));
        }
      } else if (encType === 'url') {
        setEncOutput(direction === 'encode' ? encodeURIComponent(encInput) : decodeURIComponent(encInput));
      } else if (encType === 'html') {
        if (direction === 'encode') {
          setEncOutput(
            encInput
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;')
          );
        } else {
          const doc = new DOMParser().parseFromString(encInput, 'text/html');
          setEncOutput(doc.documentElement.textContent || '');
        }
      } else if (encType === 'jwt') {
        const parts = encInput.trim().split('.');
        if (parts.length < 2) throw new Error('Expected JWT format: header.payload.signature');
        const decodeB64Url = (s: string) => {
          const padded = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
          return JSON.parse(atob(padded));
        };
        setEncOutput(
          JSON.stringify(
            { header: decodeB64Url(parts[0]), payload: decodeB64Url(parts[1]), signaturePresent: Boolean(parts[2]) },
            null,
            2
          )
        );
      }
    } catch (e) {
      setEncOutput(`Error: ${e instanceof Error ? e.message : 'Invalid input'}`);
    }
  };

  useEffect(() => {
    const computeHashes = async () => {
      const data = new TextEncoder().encode(hashInput);
      const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
      const out: Record<string, string> = {};
      for (const alg of algos) {
        const digest = await crypto.subtle.digest(alg, data);
        out[alg] = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }
      setHashes(out);
    };
    void computeHashes();
  }, [hashInput]);

  const generateTokens = (kind: 'uuid' | 'nanoid' | 'password') => {
    const list: string[] = [];
    for (let i = 0; i < 5; i++) {
      if (kind === 'uuid') {
        list.push(crypto.randomUUID());
      } else if (kind === 'nanoid') {
        const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';
        const rnd = crypto.getRandomValues(new Uint8Array(21));
        list.push(Array.from(rnd, (b) => chars[b % chars.length]).join(''));
      } else {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
        const rnd = crypto.getRandomValues(new Uint8Array(18));
        list.push(Array.from(rnd, (b) => chars[b % chars.length]).join(''));
      }
    }
    setGeneratedIds(list);
  };

  const regexMatches = useMemo(() => {
    try {
      const re = new RegExp(regexPattern, regexFlags);
      return Array.from(regexText.matchAll(re)).map((m) => m[0]);
    } catch {
      return [];
    }
  }, [regexPattern, regexFlags, regexText]);

  const diffLines = useMemo(() => {
    const a = diffA.split('\n');
    const b = diffB.split('\n');
    const max = Math.max(a.length, b.length);
    const rows: { line: number; status: 'same' | 'changed'; left: string; right: string }[] = [];
    for (let i = 0; i < max; i++) {
      const left = a[i] ?? '';
      const right = b[i] ?? '';
      rows.push({ line: i + 1, status: left === right ? 'same' : 'changed', left, right });
    }
    return rows;
  }, [diffA, diffB]);

  const inspectHex = async (file: File) => {
    const bytes = new Uint8Array((await file.slice(0, 1024).arrayBuffer()));
    const rows: string[] = [];
    for (let i = 0; i < bytes.length; i += 16) {
      const slice = bytes.slice(i, i + 16);
      const offset = i.toString(16).padStart(6, '0');
      const hex = Array.from(slice, (b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ');
      const ascii = Array.from(slice, (b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.')).join('');
      rows.push(`${offset}  ${hex}  |${ascii}|`);
    }
    setHexName(`${file.name} (first ${bytes.length} bytes)`);
    setHexRows(rows);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto w-fit max-w-full">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              mode === m.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'formatter' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['json', 'yaml', 'toml', 'css', 'html', 'sql'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase border cursor-pointer ${
                  lang === l ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {l}
              </button>
            ))}
            <button
              type="button"
              onClick={() => runFormat(false)}
              className="ml-auto px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
            >
              Format / Validate
            </button>
            <button
              type="button"
              onClick={() => runFormat(true)}
              className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              Minify
            </button>
          </div>

          {fmtError && <p className="text-xs text-red-600 font-mono">{fmtError}</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <textarea
              rows={8}
              value={fmtInput}
              onChange={(e) => setFmtInput(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
            />
            <div className="relative">
              <textarea
                rows={8}
                readOnly
                value={fmtOutput}
                placeholder="Formatted output appears here..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
              />
              {fmtOutput && (
                <button
                  type="button"
                  onClick={() => copyText(fmtOutput)}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {mode === 'encoders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'base64', label: 'Base64' },
              { id: 'url', label: 'URL Encode' },
              { id: 'html', label: 'HTML Entities' },
              { id: 'jwt', label: 'JWT Decoder' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setEncType(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  encType === t.id ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
            {encType !== 'jwt' && (
              <button
                type="button"
                onClick={() => runEncode('encode')}
                className="ml-auto px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
              >
                Encode
              </button>
            )}
            <button
              type="button"
              onClick={() => runEncode('decode')}
              className={`${encType === 'jwt' ? 'ml-auto bg-indigo-600 text-white' : 'border border-slate-200 dark:border-slate-700'} px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer`}
            >
              Decode
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <textarea
              rows={6}
              value={encInput}
              onChange={(e) => setEncInput(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
            />
            <textarea
              rows={6}
              readOnly
              value={encOutput}
              placeholder="Result..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
            />
          </div>
        </div>
      )}

      {mode === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <label className="text-xs font-medium block">Text to Hash (Web Crypto API)</label>
            <input
              type="text"
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
            />
            <div className="space-y-2">
              {Object.entries(hashes).map(([alg, digest]) => (
                <div key={alg} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                    <span>{alg}</span>
                    <button type="button" onClick={() => copyText(digest)} className="text-indigo-600 cursor-pointer">
                      Copy
                    </button>
                  </div>
                  <div className="font-mono text-[11px] break-all text-slate-800 dark:text-slate-200">{digest}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-medium">ID & Secure Password Generator</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => generateTokens('uuid')} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate UUID v4</span>
              </button>
              <button type="button" onClick={() => generateTokens('nanoid')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
                Generate NanoID
              </button>
              <button type="button" onClick={() => generateTokens('password')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
                Strong Passwords
              </button>
            </div>
            {generatedIds.length > 0 && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                {generatedIds.map((val, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2 text-xs font-mono">
                    <span className="truncate">{val}</span>
                    <button type="button" onClick={() => copyText(val)} className="text-indigo-600 ml-2 shrink-0 cursor-pointer">
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'text-regex' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="text-xs font-medium">Regex Tester</div>
              <div className="flex gap-2">
                <input type="text" value={regexPattern} onChange={(e) => setRegexPattern(e.target.value)} className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-xs" />
                <input type="text" value={regexFlags} onChange={(e) => setRegexFlags(e.target.value)} className="w-16 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-xs" />
              </div>
              <textarea rows={3} value={regexText} onChange={(e) => setRegexText(e.target.value)} className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
              <div className="text-xs text-slate-500 font-mono">
                {regexMatches.length} match(es): {regexMatches.join(' · ') || 'None'}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium">Case Converter & Word Counter</div>
              <textarea rows={3} value={caseText} onChange={(e) => setCaseText(e.target.value)} className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setCaseText(caseText.toUpperCase())} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer">UPPER</button>
                <button type="button" onClick={() => setCaseText(caseText.toLowerCase())} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer">lower</button>
                <button type="button" onClick={() => setCaseText(caseText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer">slug-case</button>
                <button type="button" onClick={() => setCaseText(caseText.replace(/\b\w/g, (c) => c.toUpperCase()))} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer">Title Case</button>
              </div>
              <div className="text-xs font-mono text-slate-500 tabular-nums">
                {caseText.trim() ? caseText.trim().split(/\s+/).length : 0} words · {caseText.length} chars
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-medium">Text Diff Checker</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea rows={4} value={diffA} onChange={(e) => setDiffA(e.target.value)} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-xs" />
              <textarea rows={4} value={diffB} onChange={(e) => setDiffB(e.target.value)} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-xs" />
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
              {diffLines.map((r) => (
                <div key={r.line} className={`grid grid-cols-12 px-3 py-1.5 ${r.status === 'changed' ? 'bg-amber-50 dark:bg-amber-950/30' : ''}`}>
                  <span className="col-span-1 text-slate-400 tabular-nums">{r.line}</span>
                  <span className="col-span-5 truncate pr-2">{r.left}</span>
                  <span className="col-span-6 truncate text-indigo-700 dark:text-indigo-300">{r.right}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'hex' && (
        <div className="space-y-4">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-medium cursor-pointer">
            <span>Select Any File for Hex Dump</span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void inspectHex(f);
                e.target.value = '';
              }}
            />
          </label>
          {hexRows.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-mono text-slate-500">{hexName}</div>
              <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {hexRows.join('\n')}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
