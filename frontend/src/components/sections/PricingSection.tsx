//components/sections/PricingSection.tsx 
"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { mockPlans } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const intlPrices: Record<string, number> = {
  "Link Pro": 7,
  "DM Starter": 12,
  Creator: 19,
  "Creator Pro": 35,
  Agency: 79,
};

type Currency = "INR" | "USD";
type Billing = "monthly" | "annual";

// ─── Shared price logic ────────────────────────────────────────────────────
function usePricingState() {
  const [currency, setCurrency] = useState<Currency>("INR");
  const [billing, setBilling] = useState<Billing>("monthly");

  const getPrice = useCallback(
    (planName: string, basePrice: number) => {
      const monthly = currency === "USD" ? intlPrices[planName] ?? 0 : basePrice;
      const annualTotal = Math.round(monthly * 10);
      const annualSavings = monthly * 2;
      return {
        monthly,
        annualTotal,
        annualSavings,
        headlinePrice: monthly,
      };
    },
    [currency]
  );

  return { currency, setCurrency, billing, setBilling, getPrice };
}

// ─── Toggle group ────────────────────────────────────────────────────────
function ToggleGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
        {label}
      </span>
      <div className="inline-flex items-center gap-1 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-2)] p-1 shadow-sm">
        {children}
      </div>
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "px-4 py-1.5 rounded-[7px] text-[13px] font-medium transition-all duration-200 whitespace-nowrap",
        "border",
        active
          ? "bg-[var(--surface-3)] text-[var(--text-primary)] border-[var(--border-subtle)] shadow-sm"
          : "bg-transparent text-[var(--text-muted)] border-transparent hover:bg-[var(--surface-1)] hover:text-[var(--text-primary)] cursor-pointer"
      )}
    >
      {children}
    </button>
  );
}

function DesktopToggles({
  currency,
  setCurrency,
  billing,
  setBilling,
}: {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  billing: Billing;
  setBilling: (b: Billing) => void;
}) {
  return (
    <div className="hidden lg:flex items-start justify-center gap-4">
      <ToggleGroup label="Region">
        <ToggleButton active={currency === "INR"} onClick={() => setCurrency("INR")}>
          🇮🇳 India · ₹ INR
        </ToggleButton>
        <ToggleButton active={currency === "USD"} onClick={() => setCurrency("USD")}>
          🌍 Global · $ USD
        </ToggleButton>
      </ToggleGroup>

      <ToggleGroup label="Billing cycle">
        <ToggleButton active={billing === "monthly"} onClick={() => setBilling("monthly")}>
          Monthly
        </ToggleButton>
        <ToggleButton active={billing === "annual"} onClick={() => setBilling("annual")}>
          <span className="flex items-center gap-1.5">
            Annual
            <Badge variant="success" className="text-[10px] font-normal">
              2 months free
            </Badge>
          </span>
        </ToggleButton>
      </ToggleGroup>
    </div>
  );
}

function MobileSegmentedControl({
  currency,
  setCurrency,
  billing,
  setBilling,
}: {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  billing: Billing;
  setBilling: (b: Billing) => void;
}) {
  return (
    <div className="lg:hidden flex flex-col gap-3 max-w-sm mx-auto">
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)] text-center">
          Region
        </span>
        <SegmentPair
          value={currency}
          options={[
            { value: "INR", label: "🇮🇳 India · ₹" },
            { value: "USD", label: "🌍 Global · $" },
          ]}
          onChange={(v) => setCurrency(v as Currency)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)] text-center">
          Billing cycle
        </span>
        <SegmentPair
          value={billing}
          options={[
            { value: "monthly", label: "Monthly" },
            { value: "annual", label: "Annual · save 2mo" },
          ]}
          onChange={(v) => setBilling(v as Billing)}
        />
      </div>
    </div>
  );
}

function SegmentPair({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const activeIdx = options.findIndex((o) => o.value === value);
  return (
    <div className="relative bg-[var(--surface-2)] border border-[var(--border)] rounded-[10px] p-[3px] grid grid-cols-2 shadow-sm">
      <div
        className="absolute top-[3px] bottom-[3px] rounded-[8px] bg-[var(--surface-3)] shadow-sm transition-all duration-200 ease-out"
        style={{
          left: `calc(${activeIdx * 50}% + 3px)`,
          width: "calc(50% - 6px)",
        }}
        aria-hidden="true"
      />
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={cn(
            "relative z-10 py-2.5 text-[13px] font-medium rounded-[8px] transition-colors cursor-pointer",
            value === opt.value ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ─── Single pricing card ───────────────────────────────────────────────────
function PricingCard({
  plan,
  currency,
  billing,
  getPrice,
  elevated = false,
}: {
  plan: (typeof mockPlans)[number];
  currency: Currency;
  billing: Billing;
  getPrice: (
    name: string,
    base: number
  ) => { monthly: number; annualTotal: number; annualSavings: number; headlinePrice: number };
  elevated?: boolean;
}) {
  const { monthly, annualTotal, annualSavings, headlinePrice } = getPrice(plan.name, plan.price);
  const sym = currency === "INR" ? "₹" : "$";

  const dashboardHref = `/dashboard?plan=${encodeURIComponent(plan.name)}&billing=${billing}&currency=${currency}`;

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-[var(--radius-lg)] border p-5 transition-all h-full",
        plan.popular
          ? "border-[var(--accent)] bg-[var(--accent-dim)] shadow-[0_0_40px_var(--accent-dim)]"
          : "border-[var(--border)] bg-[var(--background)]",
        elevated && plan.popular && "lg:scale-[1.04] lg:shadow-2xl lg:z-10"
      )}
    >
      {plan.popular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant="info" className="shadow-lg">Most Popular</Badge>
        </div>
      )}
      {!plan.popular && plan.badge && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant={plan.badge.variant as any} className="shadow-lg whitespace-nowrap">
            {plan.badge.text}
          </Badge>
        </div>
      )}

      <div className="mb-4">
        <h3 className="text-[15px] font-bold text-[var(--text-primary)] mb-0.5">{plan.name}</h3>
        <p className="text-[12px] text-[var(--text-muted)]">{plan.description}</p>
      </div>

      <div className="mb-4">
        <div className="flex items-baseline gap-1">
          <span className="text-[28px] font-extrabold text-[var(--text-primary)]">
            {sym}{headlinePrice}
          </span>
          {headlinePrice > 0 && (
            <span className="text-[13px] text-[var(--text-muted)]">/month</span>
          )}
        </div>
        {billing === "annual" && monthly > 0 ? (
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Billed {sym}{annualTotal}/year ·{" "}
            <span className="text-[var(--green)]">save {sym}{annualSavings}</span>
          </p>
        ) : monthly > 0 ? (
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Billed monthly</p>
        ) : null}
      </div>

      <div className="flex-1 space-y-1.5 mb-5">
        {plan.features.map((f) => (
          <div key={f} className="flex items-start gap-2">
            <Check size={13} className="text-[var(--green)] flex-shrink-0 mt-0.5" />
            <span className="text-[12px] text-[var(--text-secondary)]">{f}</span>
          </div>
        ))}
        {plan.missing.map((f) => (
          <div key={f} className="flex items-start gap-2 opacity-40">
            <X size={13} className="text-[var(--text-muted)] flex-shrink-0 mt-0.5" />
            <span className="text-[12px] text-[var(--text-muted)]">{f}</span>
          </div>
        ))}
      </div>

      <Link href={dashboardHref}>
        <Button variant={plan.popular ? "primary" : "secondary"} fullWidth size="sm">
          {plan.cta}
        </Button>
      </Link>
    </div>
  );
}

// ─── Desktop grid ───────────────────────────────────────────────────────────
function DesktopGrid({
  currency,
  billing,
  getPrice,
}: {
  currency: Currency;
  billing: Billing;
  getPrice: (
    name: string,
    base: number
  ) => { monthly: number; annualTotal: number; annualSavings: number; headlinePrice: number };
}) {
  return (
    <div className="hidden lg:grid grid-cols-3 gap-x-4 gap-y-8 items-start pb-6">
      {mockPlans.map((plan) => (
        <PricingCard key={plan.name} plan={plan} currency={currency} billing={billing} getPrice={getPrice} elevated />
      ))}
    </div>
  );
}

// ─── Mobile carousel ────────────────────────────────────────────────────────
function MobileCarousel({
  currency,
  billing,
  getPrice,
}: {
  currency: Currency;
  billing: Billing;
  getPrice: (
    name: string,
    base: number
  ) => { monthly: number; annualTotal: number; annualSavings: number; headlinePrice: number };
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(() => {
    const popularIdx = mockPlans.findIndex((p) => p.popular);
    return popularIdx >= 0 ? popularIdx : 0;
  });

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const card = scroller.children[activeIdx] as HTMLElement | undefined;
    if (card) {
      scroller.scrollTo({
        left: card.offsetLeft - (scroller.clientWidth - card.clientWidth) / 2,
        behavior: "instant" as ScrollBehavior,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const center = scroller.scrollLeft + scroller.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Infinity;
    Array.from(scroller.children).forEach((child, i) => {
      const el = child as HTMLElement;
      const elCenter = el.offsetLeft + el.clientWidth / 2;
      const dist = Math.abs(elCenter - center);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    });
    setActiveIdx(closestIdx);
  }, []);

  const scrollToIdx = (idx: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const card = scroller.children[idx] as HTMLElement | undefined;
    if (card) {
      scroller.scrollTo({
        left: card.offsetLeft - (scroller.clientWidth - card.clientWidth) / 2,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="lg:hidden">
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory pt-4 pb-2 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ scrollSnapType: "x mandatory" }}
      >
        {mockPlans.map((plan) => (
          <div key={plan.name} className="snap-center shrink-0 w-[82%] sm:w-[60%]">
            <PricingCard plan={plan} currency={currency} billing={billing} getPrice={getPrice} />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-1.5 mt-4 flex-wrap">
        {mockPlans.map((plan, i) => (
          <button
            key={plan.name}
            onClick={() => scrollToIdx(i)}
            aria-label={`Show ${plan.name} plan`}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === activeIdx ? "w-6 bg-[var(--accent)]" : "w-1.5 bg-[var(--border)]"
            )}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Toggles block — always rendered, used by both contexts ────────────────
function PricingToggles({
  currency,
  setCurrency,
  billing,
  setBilling,
}: {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  billing: Billing;
  setBilling: (b: Billing) => void;
}) {
  return (
    <div className="mb-8">
      <DesktopToggles
        currency={currency}
        setCurrency={setCurrency}
        billing={billing}
        setBilling={setBilling}
      />
      <MobileSegmentedControl
        currency={currency}
        setCurrency={setCurrency}
        billing={billing}
        setBilling={setBilling}
      />
    </div>
  );
}

// ─── Main exported section ──────────────────────────────────────────────────
type PricingSectionProps = {
  showHeader?: boolean;
};

export function PricingSection({ showHeader = true }: PricingSectionProps) {
  const { currency, setCurrency, billing, setBilling, getPrice } = usePricingState();

  return (
    <section id="pricing" className="py-20 px-4 bg-[var(--surface)]">
      <div className="max-w-6xl mx-auto">

        {/* Header — only rendered on landing page */}
        {showHeader && (
          <div className="text-center mb-10">
            <Badge variant="default" className="mb-3">Pricing</Badge>
            <h2 className="text-[32px] sm:text-[40px] font-extrabold text-[var(--text-primary)] mb-3 tracking-tight">
              Built for Indian creator budgets
            </h2>
            <p className="text-[16px] text-[var(--text-secondary)] max-w-xl mx-auto mb-6">
              Starts free. Paid plans from ₹199/month. 4x cheaper than Western alternatives with more features.
            </p>
          </div>
        )}

        {/* Toggles — always rendered regardless of showHeader */}
        <PricingToggles
          currency={currency}
          setCurrency={setCurrency}
          billing={billing}
          setBilling={setBilling}
        />

        <DesktopGrid currency={currency} billing={billing} getPrice={getPrice} />
        <MobileCarousel currency={currency} billing={billing} getPrice={getPrice} />

        <p className="text-center text-[12px] text-[var(--text-muted)] mt-6">
          All India plans include UPI autopay, GST invoices, and Hindi support. No card required to start free.
        </p>
      </div>
    </section>
  );
}