import { useCallback, useEffect, useMemo, useState } from 'react';
import { BatchProcessor } from './components/BatchProcessor';
import { CodeEditorPane } from './components/CodeEditorPane';
import { Header } from './components/Header';
import { OptionsBar } from './components/OptionsBar';
import { WebsiteEmbedSection } from './components/WebsiteEmbedSection';
import {
  DEFAULT_OPTIONS,
  detectLanguageFromContent,
  detectLanguageFromFilename,
  LANGUAGES,
  measureGzipBytes,
  minifyCode,
  SAMPLES,
  type MinifyOptions,
  type MinifyResult,
  type SupportedLanguage,
} from './lib/minifiers';

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const saved = localStorage.getItem('codetrim-theme');
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [language, setLanguage] = useState<SupportedLanguage>('javascript');
  const [input, setInput] = useState<string>(SAMPLES.javascript);
  const [options, setOptions] = useState<MinifyOptions>(() => {
    try {
      const saved = localStorage.getItem('codetrim-options');
      return saved ? { ...DEFAULT_OPTIONS, ...JSON.parse(saved) } : DEFAULT_OPTIONS;
    } catch {
      return DEFAULT_OPTIONS;
    }
  });
  const [autoMinify, setAutoMinify] = useState<boolean>(true);
  const [manualResult, setManualResult] = useState<MinifyResult | null>(null);
  const [gzipBytes, setGzipBytes] = useState<number | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [suggestedLang, setSuggestedLang] = useState<SupportedLanguage | null>(null);

  // Scope the saved theme to CodeTrim so it does not affect the host app.
  useEffect(() => {
    localStorage.setItem('codetrim-theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('codetrim-options', JSON.stringify(options));
    } catch {
      // ignore storage quota
    }
  }, [options]);

  const liveResult = useMemo(
    () => minifyCode(input, language, options),
    [input, language, options]
  );

  const activeResult = autoMinify || !manualResult ? liveResult : manualResult;

  // Measure real browser gzip size asynchronously without any API
  useEffect(() => {
    let cancelled = false;
    if (!activeResult.output || activeResult.error) {
      setGzipBytes(null);
      return;
    }
    void measureGzipBytes(activeResult.output).then((bytes) => {
      if (!cancelled) {
        setGzipBytes(bytes);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeResult.output, activeResult.error]);

  // Language switch: swap sample seamlessly if current input is an unmodified sample
  const handleSelectLanguage = (nextLang: SupportedLanguage) => {
    const isUnmodifiedSample = input.trim() === SAMPLES[language].trim() || !input.trim();
    setLanguage(nextLang);
    setSuggestedLang(null);
    if (isUnmodifiedSample) {
      const nextInput = SAMPLES[nextLang];
      setInput(nextInput);
      if (!autoMinify) {
        setManualResult(minifyCode(nextInput, nextLang, options));
      }
    } else if (!autoMinify) {
      setManualResult(minifyCode(input, nextLang, options));
    }
  };

  const handleInputChange = (val: string) => {
    setInput(val);
    const detected = detectLanguageFromContent(val);
    if (detected && detected !== language && val.trim().length > 24) {
      setSuggestedLang(detected);
    } else {
      setSuggestedLang(null);
    }
  };

  const handleFileLoaded = (content: string, filename: string) => {
    const detected =
      detectLanguageFromFilename(filename) ??
      detectLanguageFromContent(content) ??
      language;
    setLanguage(detected);
    setInput(content);
    setSuggestedLang(null);
    if (!autoMinify) {
      setManualResult(minifyCode(content, detected, options));
    }
  };

  const handleManualMinify = useCallback(() => {
    setManualResult(minifyCode(input, language, options));
  }, [input, language, options]);

  const handleCopyOutput = useCallback(async () => {
    if (!activeResult.output || activeResult.error) return;
    try {
      await navigator.clipboard.writeText(activeResult.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard permissions error
    }
  }, [activeResult.output, activeResult.error]);

  const handleDownloadOutput = useCallback(() => {
    if (!activeResult.output || activeResult.error) return;
    const meta = LANGUAGES.find((l) => l.id === language) ?? LANGUAGES[0];
    const blob = new Blob([activeResult.output], { type: `${meta.mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bundle.${meta.extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [activeResult.output, activeResult.error, language]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleManualMinify();
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        void handleCopyOutput();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleManualMinify, handleCopyOutput]);

  return (
    <div id="top" className={`${theme === 'dark' ? 'dark' : ''} min-h-[calc(100svh-230px)] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100`}>
      <Header
        hasOutput={Boolean(activeResult.output && !activeResult.error)}
        copied={copied}
        onCopyOutput={() => void handleCopyOutput()}
      />

      <main className="mx-auto max-w-[1320px] space-y-12 px-4 py-8 sm:px-6 sm:py-10">
        {/* Intro Title */}
        <section id="editor" className="scroll-mt-20 space-y-5">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-1.5">
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 text-balance sm:text-3xl dark:text-slate-50">
                Client-Side Code Minimizer
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Compress JavaScript, CSS, HTML, JSON, SVG, and SQL directly in your browser with zero external API calls.
              </p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              100% local execution · Zero server uploads · Works offline
            </p>
          </div>

          <OptionsBar
            language={language}
            onSelectLanguage={handleSelectLanguage}
            options={options}
            onChangeOptions={setOptions}
            autoMinify={autoMinify}
            onToggleAutoMinify={() => {
              const next = !autoMinify;
              setAutoMinify(next);
              if (!next) {
                setManualResult(liveResult);
              }
            }}
            onManualMinify={handleManualMinify}
            onLoadSample={() => {
              setInput(SAMPLES[language]);
              setSuggestedLang(null);
            }}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            result={activeResult}
            gzipBytes={gzipBytes}
          />

          {suggestedLang && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
              <span>
                Input looks like{' '}
                <strong className="font-semibold">
                  {LANGUAGES.find((l) => l.id === suggestedLang)?.label}
                </strong>
                . Switch parser to match?
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setLanguage(suggestedLang);
                    setSuggestedLang(null);
                  }}
                  className="font-semibold text-blue-700 hover:underline dark:text-blue-300"
                >
                  Switch to {LANGUAGES.find((l) => l.id === suggestedLang)?.label}
                </button>
                <button
                  type="button"
                  onClick={() => setSuggestedLang(null)}
                  className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <CodeEditorPane
            language={language}
            input={input}
            onChangeInput={handleInputChange}
            onFileLoaded={handleFileLoaded}
            result={activeResult}
            copied={copied}
            onCopyOutput={() => void handleCopyOutput()}
            onDownloadOutput={handleDownloadOutput}
          />
        </section>

        <BatchProcessor
          options={options}
          onInspectInEditor={(source, lang) => {
            setLanguage(lang);
            setInput(source);
            setSuggestedLang(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <WebsiteEmbedSection />
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:px-6 dark:text-slate-400">
          <span>CodeTrim · Pure Browser Minification Utility</span>
          <span>No API keys · No telemetry · No external requests</span>
        </div>
      </footer>
    </div>
  );
}
