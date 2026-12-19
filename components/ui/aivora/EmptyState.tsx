import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[14px] border border-[#303336] bg-[#202326] px-6 py-12 text-center",
        className,
      )}
    >
      <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-[#303336] bg-[#141618] text-[#71717A]">
        {icon ?? <Inbox className="h-5 w-5" />}
      </span>
      <p className="text-[15px] font-semibold text-[#F5F5F5]">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-[13px] text-[#A1A1AA]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
