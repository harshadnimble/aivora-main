import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft, ArrowRight } from "lucide-react";
import { TOOLS, getTool, getCategory, toolsByCategory } from "@/lib/tools";
import { categoryIcon } from "@/lib/icons";
import ToolRunner from "@/components/ToolRunner";
import ImageToolRunner from "@/components/ImageToolRunner";
import VideoToolRunner from "@/components/VideoToolRunner";
import VideoCaptionToolRunner from "@/components/VideoCaptionToolRunner";
import UpscaleToolRunner from "@/components/UpscaleToolRunner";
import BackgroundRemovalToolRunner from "@/components/BackgroundRemovalToolRunner";
import FontPairingToolRunner from "@/components/FontPairingToolRunner";
import PresentationRunner from "@/components/PresentationRunner";
import TailwindShadeGeneratorRunner from "@/components/tools/tailwind-shade-generator/TailwindShadeGeneratorRunner";
import QRStudioRunner from "@/components/qr-studio/QRStudioRunner";
import VoxAIRunner from "@/components/voxai/VoxAIRunner";
import LinkedInCarouselRunner from "@/components/linkedin-carousel/LinkedInCarouselRunner";
import TrendRadarRunner from "@/components/trendradar/TrendRadarRunner";
import ConverterToolRunner from "@/components/ConverterToolRunner";
import AcroStudioRunner from "@/components/AcroStudioRunner";
import CodeTrimRunner from "@/components/CodeTrimRunner";
import ResumeBuilderRunner from "@/components/ResumeBuilderRunner";
import NextGenUpRunner from "@/components/NextGenUpRunner";
import JsonLd from "@/components/JsonLd";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return { title: "Tool not found" };
  const url = `${SITE.url}/tools/${tool.slug}`;
  const description = tool.isFileConverterTool
    ? `${tool.blurb} Free browser-based file converter on ${SITE.name}.`
    : tool.isFontPairingTool
    ? `${tool.blurb} Free interactive font pairing tool on ${SITE.name}.`
    : `${tool.blurb} Free ${tool.name.toLowerCase()} powered by AI — run it in your browser on ${SITE.name}.`;
  return {
    title: tool.name,
    description,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: {
      type: "website",
      title: `${tool.name} · ${SITE.name}`,
      description,
      url,
    },
    twitter: {
      card: "summary_large_image",
      title: `${tool.name} · ${SITE.name}`,
      description,
    },
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  const cat = getCategory(tool.category)!;
  const Icon = categoryIcon(tool.category);
  const related = toolsByCategory(tool.category)
    .filter((t) => t.slug !== tool.slug)
    .slice(0, 6);

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
      {
        "@type": "ListItem",
        position: 2,
        name: cat.name,
        item: `${SITE.url}/category/${cat.id}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: tool.name,
        item: `${SITE.url}/tools/${tool.slug}`,
      },
    ],
  };

  const appLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: tool.blurb,
    url: `${SITE.url}/tools/${tool.slug}`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.url },
  };

  return (
    <div className="animate-fade-up">
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={appLd} />
      {/* breadcrumb */}
      <div className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-[var(--faint)]">
        <Link href="/" className="hover:text-[var(--ink)]">
          Home
        </Link>
        <ChevronLeft className="h-3.5 w-3.5 rotate-180" />
        <Link
          href={`/category/${cat.id}`}
          className="hover:text-[var(--ink)]"
        >
          {cat.name}
        </Link>
        <ChevronLeft className="h-3.5 w-3.5 rotate-180" />
        <span className="text-[var(--muted)]">{tool.name}</span>
      </div>

      {/* header */}
      <div className="mb-7 flex items-start gap-3.5 sm:gap-4">
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl sm:h-14 sm:w-14 ${cat.soft} ${cat.accent} ring-1 ${cat.ring}`}
        >
          <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.6} />
        </span>
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {tool.name}
            </h1>
            {tool.isNew && (
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-600 ring-1 ring-emerald-100">
                New
              </span>
            )}
          </div>
          <p className="max-w-2xl text-[var(--muted)]">{tool.blurb}</p>
          {tool.resource && (
            <a
              href={tool.resource.href}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline"
            >
              {tool.resource.label} <ArrowRight className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {tool.slug === "ai-presentation-generator" ? (
        <PresentationRunner />
      ) : tool.isResumeBuilderTool ? (
        <ResumeBuilderRunner />
      ) : tool.isNextGenUpTool ? (
        <NextGenUpRunner />
      ) : tool.isCodeMinimizerTool ? (
        <CodeTrimRunner />
      ) : tool.isPdfStudioTool ? (
        <AcroStudioRunner />
      ) : tool.isFileConverterTool ? (
        <ConverterToolRunner />
      ) : tool.isTrendRadarTool ? (
        <TrendRadarRunner />
      ) : tool.isLinkedInCarouselTool ? (
        <LinkedInCarouselRunner />
      ) : tool.slug === "tailwind-shade-generator" ? (
        <TailwindShadeGeneratorRunner />
      ) : tool.isQRStudioTool ? (
        <QRStudioRunner />
      ) : tool.isVoxAITool ? (
        <VoxAIRunner />
      ) : tool.isFontPairingTool ? (
        <FontPairingToolRunner />
      ) : tool.isBackgroundRemovalTool ? (
        <BackgroundRemovalToolRunner />
      ) : tool.isUpscaleTool ? (
        <UpscaleToolRunner />
      ) : tool.isVideoTool ? (
        <VideoToolRunner tool={tool} />
      ) : tool.isImageTool ? (
        <ImageToolRunner tool={tool} />
      ) : tool.isEmbeddedTool ? (
        <VideoCaptionToolRunner />
      ) : (
        <ToolRunner tool={tool} />
      )}

      {/* related */}
      {related.length > 0 && (
        <div className="mt-14">
          <p className="eyebrow mb-4">More {cat.name} tools</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((t) => (
              <Link
                key={t.slug}
                href={`/tools/${t.slug}`}
                className="card card-hover group flex flex-col p-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-[var(--ink)]">{t.name}</h3>
                  {t.isNew && (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-600 ring-1 ring-emerald-100">
                      New
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
                  {t.blurb}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)]">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
