import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusBadgeTone =
  | "new"
  | "popular"
  | "accent"
  | "success"
  | "error"
  | "neutral";

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusBadgeTone;
}

const TONE_MAP: Record<StatusBadgeTone, string> = {
  new: "border-[#35C98A]/30 bg-[#35C98A]/10 text-[#35C98A]",
  popular: "border-[#D9F238]/30 bg-[#D9F238]/10 text-[#D9F238]",
  accent: "border-[#D9F238]/35 bg-[#D9F238]/15 text-[#D9F238]",
  success: "border-[#35C98A]/30 bg-[#35C98A]/10 text-[#35C98A]",
  error: "border-[#F16C6C]/30 bg-[#F16C6C]/10 text-[#F16C6C]",
  neutral: "border-[#303336] bg-[#141618] text-[#A1A1AA]",
};

export function StatusBadge({
  tone = "neutral",
  className,
  children,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        TONE_MAP[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
