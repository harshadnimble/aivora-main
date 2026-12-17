import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { FORMAT_MATRIX, FileCategory } from '../lib/converter/types';

const CATEGORY_TABS: { id: 'all' | FileCategory; label: string }[] = [
  { id: 'all', label: 'All Formats' },
  { id: 'image', label: 'Images' },
  { id: 'data', label: 'Data' },
  { id: 'document', label: 'Documents' },
  { id: 'subtitle', label: 'Subtitles' },
  { id: 'audio', label: 'Audio' },
  { id: 'palette', label: 'Palettes' },
  { id: 'archive', label: 'Archives' },
];

export const FormatMatrix: React.FC = () => {
  const [filter, setFilter] = useState<'all' | FileCategory>('all');
  const [query, setQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FORMAT_MATRIX.filter((g) => {
      if (filter !== 'all' && g.category !== filter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.note.toLowerCase().includes(q) ||
        g.inputs.some((x) => x.toLowerCase().includes(q)) ||
        g.outputs.some((x) => x.toLowerCase().includes(q))
      );
    });
  }, [filter, query]);

  return (
    <section id="formats" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Supported Format Matrix
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Every conversion runs client-side using Web Canvas, Web Audio, pdf-lib, and pure TypeScript encoders.
          </p>
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search format (e.g. WEBP, YAML)"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        {CATEGORY_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Matrix Grid */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No formats matched "{query}". Try clearing the search filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGroups.map((group) => (
            <div
              key={group.category}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {group.title}
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {group.inputs.length} in · {group.outputs.length} out
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {group.note}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-baseline gap-2">
                  <span className="text-slate-500 dark:text-slate-400 w-14 shrink-0">Reads</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {group.inputs.join(' · ')}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-slate-500 dark:text-slate-400 w-14 shrink-0">Writes</span>
                  <span className="font-mono text-indigo-700 dark:text-indigo-400">
                    {group.outputs.join(' · ')}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
