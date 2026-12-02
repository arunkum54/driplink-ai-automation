import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Check, X, Sparkles, Star } from "lucide-react";

export const metadata: Metadata = {
  title: "Best Instagram AutoDM tools in India 2026 — full comparison",
  description:
    "Complete guide to the best Instagram DM automation tools in India: DripLink, ManyChat, LinkDM, SuperProfile. INR pricing, UPI support, Hindi UI, AI features compared.",
  alternates: { canonical: "https://driplink.in/compare/instagram-dm-automation" },
  openGraph: {
    title: "Best Instagram AutoDM tools India 2026",
    description: "Full comparison: DripLink vs ManyChat vs LinkDM vs SuperProfile. INR pricing, UPI, Hindi AI.",
    url: "https://driplink.in/compare/instagram-dm-automation",
  },
};

const tools = [
  {
    rank: 1,
    name: "DripLink",
    tagline: "Best overall — built for India",
    price: "Free – ₹1,499/mo",
    rating: 4.9,
    pros: ["AI DM concierge in Hindi + English", "UPI / Razorpay payment", "Lead capture gate", "Per-post analytics", "INR pricing", "Official Meta Tech Partner"],
    cons: ["Newer product (launched 2026)", "Smaller third-party integration library vs ManyChat"],
    best: "Indian creators, coaches, D2C brands",
    href: "/login?mode=signup",
  },
  {
    rank: 2,
    name: "ManyChat",
    tagline: "Best for global teams",
    price: "₹1,300+/mo",
    rating: 4.6,
    pros: ["Mature product with wide integrations", "Facebook Messenger support", "Large template library"],
    cons: ["No UPI / Razorpay", "No Hindi UI or AI", "USD pricing (expensive in INR)", "No AI DM follow-up"],
    best: "International creators or brands with USD budget",
    href: "/compare/manychat-vs-driplink",
  },
  {
    rank: 3,
    name: "LinkDM",
    tagline: "Basic AutoDM only",
    price: "₹1,580/mo",
    rating: 3.8,
    pros: ["Simple AutoDM setup", "Clean UI"],
    cons: ["No link-in-bio", "No lead capture", "No analytics", "No AI", "Most expensive on list"],
    best: "Creators who only need basic AutoDM",
    href: "/compare/linkdm-vs-driplink",
  },
  {
    rank: 4,
    name: "SuperProfile",
    tagline: "Best link-in-bio only",
    price: "₹499/mo",
    rating: 4.1,
    pros: ["Strong link-in-bio", "UPI / Razorpay", "INR pricing", "Clean design"],
    cons: ["No full AutoDM engine", "No AI DMs", "No email/phone lead gate", "No analytics"],
    best: "Creators who only need a bio page, not DM automation",
    href: "/compare/superprofile-vs-driplink",
  },
];

const comparisonRows = [
  { feature: "AutoDM engine", values: [true, true, true, "partial"] },
  { feature: "AI DM follow-up", values: [true, false, false, false] },
  { feature: "Lead capture gate", values: [true, "partial", false, false] },
  { feature: "Link-in-bio", values: [true, "partial", false, true] },
  { feature: "Per-post analytics", values: [true, "partial", false, false] },
  { feature: "UPI / Razorpay", values: [true, false, false, true] },
  { feature: "INR pricing", values: [true, false, false, true] },
  { feature: "Hindi UI / AI", values: [true, false, false, false] },
  { feature: "PDF brand reports", values: [true, false, false, false] },
  { feature: "Free plan", values: [true, true, false, true] },
  { feature: "Price (Pro, INR/mo)", values: ["₹599", "₹1,300+", "₹1,580", "₹499"] },
];

const renderCell = (val: boolean | string) => {
  if (val === true) return <Check size={14} className="text-[var(--green)] mx-auto" aria-label="Yes" />;
  if (val === false) return <X size={14} className="text-[var(--text-muted)] mx-auto" aria-label="No" />;
  if (val === "partial") return <span className="text-[11px] text-[var(--yellow)] block text-center">Partial</span>;
  return <span className="text-[12px] font-semibold text-[var(--text-primary)] block text-center">{val}</span>;
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "Best Instagram AutoDM tools in India 2026",
  description: "Complete guide comparing DripLink, ManyChat, LinkDM, and SuperProfile for Indian Instagram creators.",
  url: "https://driplink.in/compare/instagram-dm-automation",
  author: { "@type": "Organization", name: "DripLink" },
  about: tools.map((t) => ({ "@type": "SoftwareApplication", name: t.name, offers: { "@type": "Offer", price: t.price, priceCurrency: "INR" } })),
};

export default function BestAutoDMToolsIndia() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto">

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] text-[var(--text-muted)] mb-8">
            <Link href="/" className="hover:text-[var(--text-primary)] transition-colors">Home</Link>
            <span>/</span>
            <Link href="/compare" className="hover:text-[var(--text-primary)] transition-colors">Compare</Link>
            <span>/</span>
            <span className="text-[var(--text-secondary)]">Best AutoDM tools India</span>
          </nav>

          <div className="mb-12">
            <Badge variant="default" className="mb-4">Roundup · Updated June 2026</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              Best Instagram AutoDM tools in India 2026
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              Instagram DM automation is now the #1 lead generation channel for Indian creators. Comment a keyword on a Reel, get a DM instantly, capture the follower's email — it's the highest-converting funnel available without paid ads. We compared every major tool available in India by price (INR), features, UPI support, Hindi AI, and Meta compliance.
            </p>
          </div>

          {/* Tool cards */}
          <div className="space-y-5 mb-14">
            {tools.map((tool) => (
              <div
                key={tool.name}
                className={`p-6 rounded-[var(--radius-lg)] border ${tool.rank === 1 ? "border-[var(--accent)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--background)]"}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[13px] font-bold text-[var(--text-muted)]">
                    {tool.rank}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h2 className="text-[18px] font-extrabold text-[var(--text-primary)]">{tool.name}</h2>
                      {tool.rank === 1 && <Badge variant="info" className="text-[10px]">Editor's pick</Badge>}
                      <div className="flex items-center gap-1 ml-auto">
                        <Star size={13} className="text-[var(--yellow)] fill-[var(--yellow)]" aria-hidden="true" />
                        <span className="text-[13px] font-semibold text-[var(--text-primary)]">{tool.rating}</span>
                      </div>
                    </div>
                    <p className="text-[13px] text-[var(--text-muted)] mb-1">{tool.tagline}</p>
                    <p className="text-[13px] font-semibold text-[var(--accent)] mb-3">{tool.price}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                      <div>
                        <p className="text-[11px] font-semibold text-[var(--green)] uppercase tracking-wider mb-1.5">Pros</p>
                        <ul className="space-y-1">
                          {tool.pros.map((p) => (
                            <li key={p} className="flex items-start gap-1.5 text-[12px] text-[var(--text-secondary)]">
                              <Check size={11} className="text-[var(--green)] mt-0.5 flex-shrink-0" aria-hidden="true" /> {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">Cons</p>
                        <ul className="space-y-1">
                          {tool.cons.map((c) => (
                            <li key={c} className="flex items-start gap-1.5 text-[12px] text-[var(--text-secondary)]">
                              <X size={11} className="text-[var(--text-muted)] mt-0.5 flex-shrink-0" aria-hidden="true" /> {c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <p className="text-[12px] text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--text-secondary)]">Best for:</span> {tool.best}
                      </p>
                      <Link href={tool.href}>
                        <Button size="sm" variant={tool.rank === 1 ? "default" : "ghost"} icon={tool.rank === 1 ? <Sparkles size={12} /> : undefined}>
                          {tool.rank === 1 ? "Start free" : "See comparison"}
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Full comparison matrix */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">Full feature matrix</h2>
          <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border)] mb-14">
            <table className="w-full text-[12px] min-w-[560px]">
              <thead>
                <tr className="bg-[var(--surface)] border-b border-[var(--border)]">
                  <th className="text-left px-4 py-3 text-[var(--text-muted)] font-medium">Feature</th>
                  {["DripLink", "ManyChat", "LinkDM", "SuperProfile"].map((n, i) => (
                    <th key={n} className="px-3 py-3 text-center">
                      <span className={i === 0 ? "text-[var(--accent)] font-bold" : "text-[var(--text-secondary)] font-medium"}>{n}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row, i) => (
                  <tr key={i} className={`border-b border-[var(--border-subtle)] ${i % 2 === 0 ? "bg-[var(--surface)]" : "bg-[var(--background)]"}`}>
                    <td className="px-4 py-2.5 text-[var(--text-secondary)]">{row.feature}</td>
                    {row.values.map((v, j) => (
                      <td key={j} className={`px-3 py-2.5 ${j === 0 ? "bg-[var(--accent-dim)]" : ""}`}>
                        {renderCell(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* CTA */}
          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-2">
              India's best AutoDM tool is free to start
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">
              DripLink — AI + AutoDM + lead capture. 500 DMs/month free. No card needed.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
            <p className="text-[12px] text-[var(--text-muted)] mt-3">Free forever · UPI accepted · Official Meta Tech Partner</p>
          </div>
        </div>
      </div>
    </>
  );
}
