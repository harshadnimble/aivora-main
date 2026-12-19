import {
  ArrowLeftRight,
  Combine,
  Droplets,
  Eye,
  EyeOff,
  FileDown,
  Highlighter,
  LayoutGrid,
  Lock,
  PenTool,
  ScanText,
  Scissors,
  Search,
} from 'lucide-react';
import type { ActiveTool } from '../types';

interface ToolRailProps {
  activeTool: ActiveTool;
  onSelectTool: (tool: ActiveTool) => void;
  collapsed: boolean;
}

const TOOL_GROUPS: {
  label: string;
  items: { id: ActiveTool; label: string; icon: typeof Eye }[];
}[] = [
  {
    label: 'Review & Edit',
    items: [
      { id: 'view', label: 'View', icon: Eye },
      { id: 'search', label: 'Search', icon: Search },
      { id: 'annotate', label: 'Annotate', icon: Highlighter },
      { id: 'sign', label: 'Fill & Sign', icon: PenTool },
    ],
  },
  {
    label: 'Organize',
    items: [
      { id: 'organize', label: 'Pages', icon: LayoutGrid },
      { id: 'merge', label: 'Merge', icon: Combine },
      { id: 'split', label: 'Split', icon: Scissors },
    ],
  },
  {
    label: 'Optimize',
    items: [
      { id: 'compress', label: 'Compress', icon: FileDown },
      { id: 'convert', label: 'Convert', icon: ArrowLeftRight },
      { id: 'ocr', label: 'OCR Text', icon: ScanText },
    ],
  },
  {
    label: 'Security',
    items: [
      { id: 'watermark', label: 'Watermark', icon: Droplets },
      { id: 'redact', label: 'Redact', icon: EyeOff },
      { id: 'protect', label: 'Protect', icon: Lock },
    ],
  },
];

export function ToolRail({ activeTool, onSelectTool, collapsed }: ToolRailProps) {
  return (
    <aside
      className={`${
        collapsed ? 'w-[56px]' : 'w-[192px]'
      } shrink-0 bg-white border-r border-[#E2E8F0] flex flex-col overflow-y-auto workbench-scroll transition-[width] duration-150`}
    >
      <div className="py-3 flex flex-col gap-4">
        {TOOL_GROUPS.map((group, gIdx) => (
          <div key={group.label} className={gIdx > 0 ? 'pt-3 border-t border-[#F1F5F9]' : ''}>
            {!collapsed && (
              <div className="px-3.5 pb-1.5 text-[11px] font-medium text-[#64748B] truncate">
                {group.label}
              </div>
            )}
            <div className="px-2 flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTool(item.id)}
                    title={item.label}
                    className={`w-full flex items-center ${
                      collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
                    } h-9 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#FEF2F2] text-[#C81E1E]'
                        : 'text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C81E1E]' : 'text-[#64748B]'}`} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
