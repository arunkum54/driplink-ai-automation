import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { ArrowRight, Check, X } from "lucide-react";

export const metadata: Metadata = {
  title: "DripLink vs Competitors — AutoDM tool comparison India",
  description:
    "Compare DripLink vs ManyChat, LinkDM, and SuperProfile. Side-by-side feature tables, INR pricing, UPI support, Hindi UI, and AI DM — all in one place.",
  alternates: { canonical: "https://driplink.in/compare" },
  openGraph: {
    title: "DripLink vs Competitors — Best AutoDM tool India 2026",
    description: "Compare features, pricing (INR), and support. ManyChat costs 2x more and has no Hindi or UPI.",
    url: "https://driplink.in/compare",
  },
};

const comparisons = [
  {
    href: "/compare/manychat-vs-driplink",
    competitor: "ManyChat",
    competitorPrice: "₹1,300/mo",
    dripPrice: "₹599/mo",
    verdict: "ManyChat has no UPI, no Hindi, no AI DMs, and costs 2× more.",
    wins: ["AI DM follow-up", "Hindi + Telugu UI", "UPI / Razorpay", "INR pricing"],
    tag: "Most searched",
  },
  {
    href: "/compare/linkdm-vs-driplink",
    competitor: "LinkDM",
    competitorPrice: "₹1,580/mo",
    dripPrice: "₹599/mo",
    verdict: "LinkDM has no AI, no link-in-bio, and no lead capture. DripLink is 2.6× cheaper.",
    wins: ["AI DM concierge", "Lead capture gate", "Smart link-in-bio", "Analytics"],
    tag: "Popular",
  },
  {
    href: "/compare/superprofile-vs-driplink",
    competitor: "SuperProfile",
    competitorPrice: "₹499/mo",
    dripPrice: "₹599/mo",
    verdict: "SuperProfile is a link-in-bio tool only. DripLink adds AutoDM, AI, and analytics.",
    wins: ["AutoDM engine", "AI DM concierge", "Per-post analytics", "PDF reports"],
    tag: "",
  },
  {
    href: "/compare/instagram-dm-automation",
    competitor: "All AutoDM tools",
    competitorPrice: "₹499–₹1,580/mo",
    dripPrice: "₹199–₹599/mo",
    verdict: "Full roundup of every Instagram DM automation tool available in India.",
    wins: ["Unbiased comparison", "INR pricing", "Feature matrix", "2026 updated"],
    tag: "Roundup",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "DripLink competitor comparisons",
  url: "https://driplink.in/compare",
  itemListElement: comparisons.map((c, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: `DripLink vs ${c.competitor}`,
    url: `https://driplink.in${c.href}`,
    description: c.verdict,
  })),
};

export default function ComparePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto">

          {/* Header */}
          <div className="text-center mb-14">
            <Badge variant="default" className="mb-4">Compare</Badge>
            <h1 className="text-[36px] sm:text-[48px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4">
              DripLink vs every AutoDM tool in India
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] max-w-xl mx-auto">
              Honest comparisons. Real INR pricing. No hidden fees. See exactly why Indian creators are switching.
            </p>
          </div>

          {/* Comparison cards */}
          <div className="space-y-4 mb-16">
            {comparisons.map((c) => (
              <Link
                key={c.href}
                href={c.href}
                className="group block p-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] transition-all duration-200"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="text-[15px] font-bold text-[var(--text-primary)]">
                        DripLink vs {c.competitor}
                      </span>
                      {c.tag && <Badge variant="info" className="text-[10px]">{c.tag}</Badge>}
                    </div>
                    <p className="text-[13px] text-[var(--text-secondary)] mb-3 leading-relaxed">{c.verdict}</p>
                    <div className="flex flex-wrap gap-2">
                      {c.wins.map((w) => (
                        <span
                          key={w}
                          className="flex items-center gap-1 text-[12px] text-[var(--green)] bg-[var(--background)] border border-[var(--border)] px-2 py-0.5 rounded-full"
                        >
                          <Check size={10} aria-hidden="true" /> {w}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end gap-3 sm:gap-1 flex-shrink-0">
                    <div className="text-center sm:text-right">
                      <p className="text-[11px] text-[var(--text-muted)]">DripLink</p>
                      <p className="text-[16px] font-bold text-[var(--accent)]">{c.dripPrice}</p>
                    </div>
                    <X size={12} className="text-[var(--text-muted)] rotate-0 sm:hidden" aria-hidden="true" />
                    <div className="text-center sm:text-right">
                      <p className="text-[11px] text-[var(--text-muted)]">{c.competitor}</p>
                      <p className="text-[16px] font-bold text-[var(--text-secondary)] line-through">{c.competitorPrice}</p>
                    </div>
                    <ArrowRight
                      size={18}
                      aria-hidden="true"
                      className="hidden sm:block text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors mt-2"
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
