import { Check, Copy } from 'lucide-react';

interface HeaderProps {
  hasOutput: boolean;
  copied: boolean;
  onCopyOutput: () => void;
}

export function Header({ hasOutput, copied, onCopyOutput }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50"
        >
          CodeTrim
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <a
            href="#editor"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
          >
            Minifier
          </a>
          <a
            href="#batch"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
          >
            Batch Files
          </a>
          <a
            href="#embed"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
          >
            Embed Snippet
          </a>
          <a
            href="#reference"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-slate-100"
          >
            Reference
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onCopyOutput}
            disabled={!hasOutput}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 dark:bg-blue-500 dark:hover:bg-blue-600"
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy Output'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
