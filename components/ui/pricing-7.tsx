"use client";

import { useState } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";

import { Badge } from "@/components/ui/pricing-7-utils/badge";
import { Button } from "@/components/ui/pricing-7-utils/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/pricing-7-utils/toggle-group";
import { FancyButton } from "@/components/ui/pricing-7-utils/fancy-button";
import {
  ArrowUpRightIcon,
  CheckIcon,
  CreditCard,
  Lock,
  Sparkles,
  X,
} from "lucide-react";

const animVariant: Variants = {
  initial: { opacity: 0, y: 14, filter: "blur(2px)" },
  animate: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", damping: 22, stiffness: 320 },
  },
  exit: {
    opacity: 0,
    y: -10,
    filter: "blur(2px)",
    transition: { duration: 0.15 },
  },
};

export type PricingTier = {
  value: string;
  label: string;
  price: number;
  description: string;
  features: string[];
};

const tiers: PricingTier[] = [
  {
    value: "starter",
    label: "Starter",
    price: 29,
    description:
      "For solo founders validating ideas and building initial traction.",
    features: [
      "Up to 3 projects",
      "Basic analytics",
      "Email support",
      "5 GB storage",
      "Community access",
    ],
  },
  {
    value: "growth",
    label: "Growth",
    price: 79,
    description: "For small teams scaling their product with advanced tooling.",
    features: [
      "Unlimited projects",
      "Advanced analytics & funnels",
      "Priority support (8h SLA)",
      "50 GB storage",
      "Custom integrations",
      "Team collaboration",
      "API access",
    ],
  },
  {
    value: "scale",
    label: "Scale",
    price: 199,
    description:
      "For established teams needing enterprise-grade infrastructure.",
    features: [
      "Everything in Growth",
      "Dedicated account manager",
      "500 GB storage",
      "SSO & SAML",
      "Audit logs",
      "Custom SLA",
      "Unlimited API calls",
      "On-premise deployment",
    ],
  },
];

export interface PricingProps {
  onSelectTier?: (tier: PricingTier) => void;
}

export function Pricing({ onSelectTier }: PricingProps = {}) {
  const [selected, setSelected] = useState("growth");
  const [modalMode, setModalMode] = useState<"checkout" | "contact" | null>(
    null,
  );
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const currentTier = tiers.find((t) => t.value === selected) ?? tiers[1];
  const effectiveMonthly =
    billing === "yearly"
      ? Math.round(currentTier.price * 0.8)
      : currentTier.price;

  function openCheckout() {
    if (onSelectTier) {
      onSelectTier(currentTier);
      return;
    }
    setSubmitted(false);
    setModalMode("checkout");
  }

  function openContact() {
    setSubmitted(false);
    setModalMode("contact");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
  }

  return (
    <section aria-label="Pricing" className="mx-auto w-full max-w-4xl">
      <div className="flex flex-col items-center gap-6 sm:gap-8">
        <div className="flex flex-col items-center gap-3 text-center sm:gap-4">
          <Badge variant="secondary" className="w-fit">
            Pricing
          </Badge>
          <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            Select your growth stage
          </h2>
          <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
            Pick a plan that matches where you are today. Upgrade seamlessly as
            your product and team evolve.
          </p>
        </div>

        <div className="flex w-full justify-center sm:w-auto">
          <ToggleGroup
            value={[selected]}
            onValueChange={(val) => {
              if (val[0]) setSelected(val[0]);
            }}
            spacing={1}
            className="h-auto w-full max-w-sm rounded-full bg-muted p-1 sm:w-auto sm:max-w-none"
          >
            {tiers.map((tier) => (
              <ToggleGroupItem
                key={tier.value}
                value={tier.value}
                className="flex-1 rounded-full border-0 px-3 py-2 text-xs text-muted-foreground data-pressed:bg-card data-pressed:text-foreground data-pressed:shadow-sm sm:min-w-28 sm:flex-initial sm:px-6 sm:text-sm"
              >
                {tier.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="w-full max-w-3xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentTier.value}
              variants={animVariant}
              initial="initial"
              animate="animate"
              exit="exit"
              className="rounded-3xl bg-muted p-1 sm:rounded-4xl"
            >
              <div className="grid grid-cols-1 items-start gap-6 rounded-[1.35rem] bg-card p-5 shadow-elevated-lg sm:rounded-3xl sm:p-8 md:grid-cols-[1.15fr_auto_1fr] md:gap-8">
                <div className="flex flex-col gap-5 sm:gap-6 md:order-3">
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xl font-medium text-foreground">
                      {currentTier.label} plan
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {currentTier.description}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-baseline gap-1">
                      <span className="text-5xl font-semibold tracking-tight text-foreground tabular-nums sm:text-6xl">
                        ${currentTier.price}
                      </span>
                      <span className="text-base text-muted-foreground sm:text-lg">
                        /month
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      billed monthly
                    </p>
                  </div>

                  <FancyButton
                    size="lg"
                    className="w-full"
                    type="button"
                    onClick={openCheckout}
                  >
                    Subscribe
                    <ArrowUpRightIcon />
                  </FancyButton>
                </div>

                <div className="hidden w-px self-stretch bg-border/50 md:order-2 md:block" />

                <div className="flex flex-col gap-4 md:order-1">
                  <ul className="flex flex-col gap-3">
                    {currentTier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <div className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary">
                          <CheckIcon className="size-3 text-primary-foreground" />
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-base text-muted-foreground">
            Not sure which plan is right? We&apos;re happy to help.
          </p>
          <Button
            variant="link"
            type="button"
            onClick={openContact}
            className="gap-1 p-0 text-primary"
          >
            Talk to our team
            <ArrowUpRightIcon className="size-3.5" />
          </Button>
        </div>
      </div>

      {modalMode && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setModalMode(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              modalMode === "checkout"
                ? `Subscribe to ${currentTier.label} plan`
                : "Talk to our team"
            }
            className="card max-h-[90vh] w-full max-w-md overflow-y-auto p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                  {modalMode === "checkout" ? (
                    <CreditCard className="size-4" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                </span>
                <h3 className="font-display text-lg font-semibold text-foreground">
                  {modalMode === "checkout"
                    ? `${currentTier.label} subscription`
                    : "Talk to our team"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close dialog"
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-[#282B2E] hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {submitted ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
                  <CheckIcon className="size-5" />
                </div>
                <div>
                  <p className="font-medium text-foreground">
                    {modalMode === "checkout"
                      ? `${currentTier.label} plan selected`
                      : "Message received"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {modalMode === "checkout"
                      ? `Trial request for ${email} ($${effectiveMonthly}/mo, ${billing}) is ready. Connect a Stripe Checkout or payment endpoint to complete live billing.`
                      : `We’ll reply to ${email} shortly with recommendations for your team.`}
                  </p>
                </div>
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => setModalMode(null)}
                >
                  Done
                </Button>
              </div>
            ) : modalMode === "checkout" ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center justify-between rounded-xl bg-muted p-3 text-sm">
                  <div>
                    <p className="font-medium text-foreground">
                      {currentTier.label} plan · 14-day free trial
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Then ${effectiveMonthly}/month{" "}
                      {billing === "yearly" ? "(billed annually)" : "(monthly)"}
                    </p>
                  </div>
                  <div className="flex rounded-lg bg-card p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setBilling("monthly")}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                        billing === "monthly"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setBilling("yearly")}
                      className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                        billing === "yearly"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      -20%
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Full name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    required
                    className="field w-full px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Work email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                    required
                    className="field w-full px-3.5 py-2 text-sm"
                  />
                </div>

                <FancyButton size="lg" type="submit" className="w-full">
                  Subscribe (${effectiveMonthly}/mo)
                  <ArrowUpRightIcon />
                </FancyButton>

                <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Lock className="size-3" />
                  Cancel anytime during your 14-day trial
                </p>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Work email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                    required
                    className="field w-full px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    How can we help?
                  </label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your team size, usage, or custom SLA needs…"
                    className="field w-full resize-y px-3.5 py-2 text-sm"
                  />
                </div>
                <Button type="submit" className="w-full">
                  Send message
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default Pricing;
