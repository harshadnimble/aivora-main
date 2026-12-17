import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ArrowRight, X } from 'lucide-react';
import { ALL_TOOLS, TOOL_CATEGORIES, ToolCategoryId, ToolDefinition, searchTools } from '../lib/tools/catalog';

interface TopToolSearchBarProps {
  activeToolId: string;
  activeCategory: 'all' | ToolCategoryId;
  onSelectCategory: (cat: 'all' | ToolCategoryId) => void;
  onSelectTool: (tool: ToolDefinition) => void;
}

export const TopToolSearchBar: React.FC<TopToolSearchBarProps> = ({
  activeToolId,
  activeCategory,
  onSelectCategory,
  onSelectTool,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const list = searchTools(query);
    return list.slice(0, 14);
  }, [query]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query]);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const handleOutsideClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleGlobalKey);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const pickTool = (tool: ToolDefinition) => {
    onSelectTool(tool);
    setOpen(false);
    setQuery('');
  };

  const activeTool = ALL_TOOLS.find((t) => t.id === activeToolId);

  return (
    <div ref={containerRef} className="space-y-3">
      {/* Direct Search Input Bar */}
      <div className="relative">
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (!open) setOpen(true);
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && results[highlightIndex]) {
                e.preventDefault();
                pickTool(results[highlightIndex]);
              }
            }}
            placeholder="Search any tool or conversion (e.g. Compress PNG, Merge PDF, Crop Image, MP3 to WAV, JSON, QR Code)..."
            aria-label="Search tools and conversions"
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />

          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <span className="hidden sm:inline-block font-mono text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              Ctrl K
            </span>
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {open && (
          <div className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden max-h-[380px] overflow-y-auto">
            {results.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No tools matched "{query}". Try searching "PDF", "Image", "Audio", "JSON", or "QR".
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {results.map((tool, idx) => {
                  const isHighlighted = idx === highlightIndex;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onMouseEnter={() => setHighlightIndex(idx)}
                      onClick={() => pickTool(tool)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {tool.name}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-indigo-600 dark:text-indigo-400 whitespace-nowrap shrink-0">
                            {tool.categoryLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {tool.description}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Category Switcher Bar + Active Tool Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full">
          {TOOL_CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {activeTool && (
          <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Active: <span className="font-medium text-slate-800 dark:text-slate-200">{activeTool.name}</span>
          </div>
        )}
      </div>
    </div>
  );
};
