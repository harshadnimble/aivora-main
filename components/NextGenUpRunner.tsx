"use client";

import { useState } from "react";
import { ArrowUpRight, AudioLines, Eraser, Image, ScanFace, Sparkles, VolumeX, WandSparkles, Waves, Video } from "lucide-react";

const PROJECT_URL = "https://matily.org/nextgenup/";
const features = [
  { name: "Image Upscale", icon: Image, description: "Enlarge images up to 8K with AI, or use Enhance mode to clean up noise, blur, and JPEG artifacts." },
  { name: "Background Remover", icon: WandSparkles, description: "Remove an image background and export a transparent PNG or choose a replacement color." },
  { name: "Denoise & Deblur", icon: Waves, description: "Reduce grain and repair motion blur in photos." },
  { name: "Magic Eraser", icon: Eraser, description: "Brush over unwanted objects in a photo and remove them with AI inpainting." },
  { name: "Old Photo Restore", icon: ScanFace, description: "Colorize black-and-white photos, restore faces, and enhance detail." },
  { name: "Video Upscale", icon: Video, description: "Upscale videos to 4K, with a fast mode and an AI mode." },
  { name: "Video Tools", icon: Sparkles, description: "Clean video audio, compress clips to a target size, or make GIFs." },
  { name: "Vocal Remover", icon: AudioLines, description: "Split a song into vocal and instrumental tracks." },
  { name: "Noise Remover", icon: VolumeX, description: "Clean background noise from speech recordings." },
];

export default function NextGenUpRunner() {
  const [selected, setSelected] = useState(0);
  const feature = features[selected];
  const Icon = feature.icon;

  return (
    <div className="space-y-5">
      <section className="card p-5 sm:p-6">
        <p className="eyebrow mb-2">NextGenUp · local media tools</p>
        <h2 className="font-display text-xl font-semibold tracking-tight">Choose a tool</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          NextGenUp is a separate open-source app. These buttons show its available tools; open the project site to install it and process files on your own computer.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {features.map((item, index) => {
            const FeatureIcon = item.icon;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => setSelected(index)}
                aria-pressed={selected === index}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${selected === index ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent-ink)]" : "border-[var(--border)] bg-white text-[var(--muted)] hover:bg-black/[0.03] hover:text-[var(--ink)]"}`}
              >
                <FeatureIcon className="h-4 w-4 shrink-0" />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-5 flex flex-col gap-4 rounded-xl bg-black/[0.025] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[var(--accent)] ring-1 ring-[var(--border)]"><Icon className="h-5 w-5" /></span>
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink)]">{feature.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{feature.description}</p>
            </div>
          </div>
          <a href={PROJECT_URL} target="_blank" rel="noreferrer" className="btn-ink inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
            Get NextGenUp <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </section>
      <p className="px-1 text-xs leading-relaxed text-[var(--faint)]">
        File processing runs in the NextGenUp app on your device. This page does not upload files or run the upstream app inside this site.
      </p>
    </div>
  );
}
