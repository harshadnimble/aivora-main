import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ALL_TOOLS, ToolCategoryId, ToolDefinition } from '../lib/tools/catalog';

interface ToolsDirectoryProps {
  activeToolId: string;
  activeCategory: 'all' | ToolCategoryId;
  onSelectTool: (tool: ToolDefinition) => void;
}

export const ToolsDirectory: React.FC<ToolsDirectoryProps> = ({
  activeToolId,
  activeCategory,
  onSelectTool,
}) => {
  const visibleTools =
    activeCategory === 'all'
      ? ALL_TOOLS
      : ALL_TOOLS.filter((t) => t.category === activeCategory);

  return (
    <section id="all-tools" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            All Conversion & Utility Tools
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Select any tool below or use the search bar at the top to launch it immediately.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 tabular-nums">
          {visibleTools.length} tools
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {visibleTools.map((tool) => {
          const isCurrent = tool.id === activeToolId;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                onSelectTool(tool);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`group text-left rounded-2xl border p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                isCurrent
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/25'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    {tool.name}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0 transition-colors" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {tool.description}
                </p>
              </div>
              <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                {tool.categoryLabel}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
