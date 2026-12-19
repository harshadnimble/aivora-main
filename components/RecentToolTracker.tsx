"use client";

import { useEffect } from "react";
import { recordRecentTool } from "@/lib/toolMeta";

export default function RecentToolTracker({ slug }: { slug: string }) {
  useEffect(() => {
    recordRecentTool(slug);
  }, [slug]);

  return null;
}
