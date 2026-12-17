"use client";

import dynamic from "next/dynamic";

const ResumeBuilder = dynamic(() => import("./resumebuilder/App"), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-[620px] place-items-center rounded-2xl border border-[var(--border)] bg-[#0B0E14] text-sm text-slate-300">
      Loading AI Resume Studio…
    </div>
  ),
});

export default function ResumeBuilderRunner() {
  return <ResumeBuilder />;
}
