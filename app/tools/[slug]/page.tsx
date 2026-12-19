import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TOOLS, getTool } from "@/lib/tools";
import PdfSuiteRunner from "@/components/PdfSuiteRunner";
import ReelCraftRunner from "@/components/ReelCraftRunner";
import RecentToolTracker from "@/components/RecentToolTracker";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return { title: "Tool not found" };
  return {
    title: tool.name,
    description: `${tool.blurb} Available on ${SITE.name}.`,
    alternates: { canonical: `/tools/${tool.slug}` },
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  return (
    <>
      <RecentToolTracker slug={tool.slug} />
      {tool.slug === "pdf-suite" ? (
        <PdfSuiteRunner />
      ) : tool.slug === "reelcraft-studio" ? (
        <ReelCraftRunner />
      ) : null}
    </>
  );
}
