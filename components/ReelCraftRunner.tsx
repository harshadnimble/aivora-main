"use client";

import dynamic from "next/dynamic";

const ReelCraftApp = dynamic(() => import("./reelcraft-studio/App"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[calc(100svh-4rem)] min-h-[600px] w-full place-items-center bg-[#17191B] text-[14px] text-[#A1A1AA]">
      Loading Reels Editor…
    </div>
  ),
});

export default function ReelCraftRunner() {
  return <ReelCraftApp />;
}
