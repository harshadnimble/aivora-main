"use client";

import dynamic from "next/dynamic";

const AcroStudio = dynamic(() => import("./acrostudio/App"), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-[640px] place-items-center rounded-2xl border border-[var(--border)] bg-white text-sm text-[var(--muted)]">
      Loading PDF Studio…
    </div>
  ),
});

export default function AcroStudioRunner() {
  return <AcroStudio />;
}
