import Link from "next/link";
import { ArrowRight, Check, KeyRound, Wallet } from "lucide-react";

const included = [
  "Access to the full AI tools library",
  "Your prompts and API key stay in your browser",
  "No account or Aivora subscription required",
];

export default function PricingSection() {
  return (
    <section id="pricing" className="mt-12 scroll-mt-24">
      <div className="mb-5 max-w-2xl">
        <p className="eyebrow mb-1">Pricing</p>
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Aivora is free to use.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
          Bring your own provider API key and pay the provider directly for any
          usage. Aivora adds no subscription or markup.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="card flex flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[var(--muted)]">Aivora</p>
              <h3 className="mt-2 font-display text-3xl font-semibold tracking-tight">
                $0<span className="font-sans text-sm font-normal text-[var(--muted)]"> / forever</span>
              </h3>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent)]/[0.08] text-[var(--accent)]">
              <Check className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-sm text-[var(--muted)]">
            The tools and workspace, with no Aivora plan to upgrade.
          </p>
          <ul className="mt-5 space-y-3 border-t border-[var(--border)] pt-5 text-sm">
            {included.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link href="#tools" className="btn-ink mt-6 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
            Explore the tools <ArrowRight className="h-4 w-4" />
          </Link>
        </article>

        <article className="card flex flex-col p-5 sm:p-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#303336] bg-[#141618] text-[#F5F5F5]">
            <KeyRound className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-lg font-semibold">Your AI provider</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            AI requests use the key you add in your browser. Provider rates,
            free allowances, and billing terms vary, so check your provider’s
            pricing before running requests.
          </p>
          <div className="mt-auto flex items-start gap-3 border-t border-[var(--border)] pt-5">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              You control the key and provider account. Aivora never charges
              for AI usage.
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
