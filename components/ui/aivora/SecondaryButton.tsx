import * as React from "react";
import { cn } from "@/lib/utils";

export interface SecondaryButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
}

export const SecondaryButton = React.forwardRef<
  HTMLButtonElement,
  SecondaryButtonProps
>(({ className, variant = "secondary", size = "md", children, ...props }, ref) => {
  const sizeClasses =
    size === "sm"
      ? "h-8 px-3 text-[12px] rounded-lg"
      : size === "lg"
        ? "h-11 px-5 text-[13px] rounded-xl"
        : "h-9 px-3.5 text-[13px] rounded-xl";

  const variantClasses =
    variant === "ghost"
      ? "border border-transparent bg-transparent text-[#A1A1AA] hover:bg-[#282B2E] hover:text-[#F5F5F5]"
      : "border border-[#303336] bg-[#202326] text-[#F5F5F5] hover:border-[#3E4246] hover:bg-[#282B2E]";

  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold transition-[background-color,border-color,color,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9F238] focus-visible:ring-offset-2 focus-visible:ring-offset-[#17191B] disabled:cursor-not-allowed disabled:opacity-50",
        sizeClasses,
        variantClasses,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});
SecondaryButton.displayName = "SecondaryButton";
