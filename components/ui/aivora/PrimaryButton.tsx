import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PrimaryButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  size?: "sm" | "md" | "lg";
}

export const PrimaryButton = React.forwardRef<HTMLButtonElement, PrimaryButtonProps>(
  ({ className, loading = false, disabled, size = "md", children, ...props }, ref) => {
    const sizeClasses =
      size === "sm"
        ? "h-8 px-3 text-[12px] rounded-lg"
        : size === "lg"
          ? "h-11 px-5 text-[13px] rounded-xl"
          : "h-9 px-4 text-[13px] rounded-xl";

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center gap-2 bg-[#D9F238] font-semibold text-[#17191B] transition-[background-color,transform,opacity] duration-150 hover:bg-[#CBE52D] active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9F238] focus-visible:ring-offset-2 focus-visible:ring-offset-[#17191B] disabled:cursor-not-allowed disabled:opacity-50",
          sizeClasses,
          className,
        )}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {children}
      </button>
    );
  },
);
PrimaryButton.displayName = "PrimaryButton";
