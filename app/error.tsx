"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Aivora] Route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-[14px] border border-[#303336] bg-[#202326] p-6 text-center">
        <span className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-[#F16C6C]/30 bg-[#F16C6C]/10 text-[#F16C6C]">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <h2 className="text-[20px] font-semibold tracking-tight text-[#F5F5F5]">
          Something went wrong
        </h2>
        <p className="mt-1.5 text-[14px] text-[#A1A1AA]">
          {error.message || "An unexpected error occurred while rendering this page."}
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#D9F238] px-4 text-[13px] font-semibold text-[#17191B] transition hover:bg-[#CBE52D]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-xl border border-[#303336] bg-[#141618] px-4 text-[13px] font-semibold text-[#F5F5F5] transition hover:bg-[#282B2E]"
          >
            All tools
          </Link>
        </div>
      </div>
    </div>
  );
}
