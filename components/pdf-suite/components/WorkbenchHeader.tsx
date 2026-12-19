import { Upload } from 'lucide-react';

export type WorkspaceTab = 'home' | 'workbench' | 'jobs' | 'spec';

interface WorkbenchHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  hasActiveDoc: boolean;
  onTriggerUpload: () => void;
  activeJobCount: number;
}

export function WorkbenchHeader({
  activeTab,
  onSelectTab,
  hasActiveDoc,
  onTriggerUpload,
  activeJobCount,
}: WorkbenchHeaderProps) {
  const navItems: { id: WorkspaceTab; label: string }[] = [
    { id: 'home', label: 'Files' },
    { id: 'workbench', label: hasActiveDoc ? 'Workbench' : 'Editor' },
    { id: 'jobs', label: activeJobCount > 0 ? `Jobs (${activeJobCount})` : 'Jobs' },
  ];

  return (
    <div className="h-13 shrink-0 border-b border-[#303336] bg-[#202326] px-4 sm:px-5 flex items-center justify-between gap-4">
      <nav className="flex items-center gap-5 overflow-x-auto" aria-label="PDF workspace views">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-3.5 inline-flex items-center text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                isActive
                  ? 'text-[#D9F238]'
                  : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D9F238]" />
              )}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={onTriggerUpload}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#D9F238] px-3.5 text-[12px] font-semibold text-[#17191B] transition-colors hover:bg-[#CBE52D] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5" />
        <span>Upload PDF</span>
      </button>
    </div>
  );
}
