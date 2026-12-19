import * as React from "react";
import { cn } from "@/lib/utils";

export function LoadingSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-lg bg-[#282B2E] before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer before:bg-gradient-to-r before:from-transparent before:via-white/[0.04] before:to-transparent",
        className,
      )}
    />
  );
}

export function ToolGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[14px] border border-[#303336] bg-[#202326] p-5"
        >
          <div className="flex items-center justify-between">
            <LoadingSkeleton className="h-9 w-9 rounded-lg" />
            <LoadingSkeleton className="h-5 w-14 rounded-md" />
          </div>
          <LoadingSkeleton className="mt-4 h-5 w-2/3" />
          <LoadingSkeleton className="mt-2 h-4 w-full" />
          <LoadingSkeleton className="mt-1.5 h-4 w-4/5" />
          <div className="mt-5 flex items-center justify-between border-t border-[#303336] pt-3">
            <LoadingSkeleton className="h-3.5 w-24" />
            <LoadingSkeleton className="h-4 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}
