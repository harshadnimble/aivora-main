"use client";

import dynamic from "next/dynamic";

const CodeTrim = dynamic(() => import("./codetrim/App"), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-[560px] place-items-center rounded-2xl border border-[var(--border)] bg-white text-sm text-[var(--muted)]">
      Loading Code Minimizer…
    </div>
  ),
});

export default function CodeTrimRunner() {
  return <CodeTrim />;
}
