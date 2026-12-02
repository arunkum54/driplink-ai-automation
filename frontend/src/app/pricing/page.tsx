import type { Metadata } from "next";
import Link from "next/link";
import { Check, X, ArrowRight, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PricingSection } from "@/components/sections/PricingSection";
import { mockPlans } from "@/lib/mock-data";

export const metadata: Metadata = {
  title: "Pricing — DripLink plans from free to ₹1,499/month",
  description:
    "DripLink pricing: Free (500 DMs), Link Pro ₹199/mo, DM Starter ₹299/mo, Creator ₹599/mo, Creator Pro ₹999/mo, Agency ₹1,499/mo. Pay via UPI. No card needed to start.",
  alternates: { canonical: "https://driplink.in/pricing" },
  openGraph: {
    title: "DripLink Pricing — AutoDM plans from free to ₹1,499/month",
    description: "6 plans. Free forever to ₹1,499/mo. UPI, Razorpay, GST invoices. No card needed.",
    url: "https://driplink.in/pricing",
  },
};


const plans = mockPlans;

const faqs = [
  { q: "Is there a free plan forever?", a: "Yes — the Free plan is free forever with 500 DMs/month and 1 AutoDM rule. No credit card needed to start." },
  { q: "What's the difference between Creator and Creator Pro?", a: "Creator Pro gives you 3× more DMs (75,000 vs 25,000), WhatsApp broadcast sync, white-label PDF reports, and the comment management inbox. Best for creators running multiple campaigns simultaneously." },
  { q: "Can I pay via UPI?", a: "Yes. We accept UPI, Razorpay, debit/credit cards, and net banking. No USD or international card required on any India plan." },
  { q: "Do you provide GST invoices?", a: "Yes. GST invoices are provided on all paid plans. Agency plan includes them automatically; other plans can request via Settings → Billing." },
  { q: "Will my Instagram account get banned?", a: "No. DripLink uses Meta's official Messaging API — the same infrastructure as ManyChat. We are an Official Meta Tech Partner. Your account is safe." },
  { q: "What is the AI DM Concierge?", a: "An AI assistant (powered by Claude Haiku 4.5) trained on your FAQ that automatically replies to follow-up DMs in Hindi or English. Available on Creator, Creator Pro, and Agency plans." },
  { q: "Can I switch plans anytime?", a: "Yes. Upgrade or downgrade anytime from your dashboard. Upgrades are prorated immediately. Downgrades take effect at end of billing period." },
  { q: "Do you offer annual billing?", a: "Yes — annual billing gives you 2 months free (saves ~17%). Toggle to Annual on this page or switch in dashboard Settings → Billing." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@type": "SoftwareApplication",
      name: "DripLink",
      url: "https://driplink.in",
      offers: plans.map((p: any) => ({
        "@type": "Offer",
        name: p.name,
        price: p.price.toString(),
        priceCurrency: "INR",
        description: p.description,
      })),
    },
  ],
};

export default function PricingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-6xl mx-auto">

          {/* Header */}
          <div className="text-center mb-14">
            <Badge variant="default" className="mb-4">Pricing</Badge>
            <h1 className="text-[36px] sm:text-[48px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4">
              Simple pricing, built for India
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] max-w-xl mx-auto mb-3">
              ManyChat charges ₹1,300+/month and doesn&apos;t support UPI, Hindi, or AI DMs.
              DripLink does all of it — starting free.
            </p>
            <p className="text-[13px] text-[var(--text-muted)]">
              All India plans include UPI autopay, GST invoices, and Hindi support. Annual saves 2 months.
            </p>
          </div>

          {/* Plan cards — same component used on the landing page */}
          <PricingSection showHeader={false} />

          {/* Full feature comparison table */}
          <div className="mb-16 mt-16">
            <h2 className="text-[24px] font-extrabold text-[var(--text-primary)] mb-6 text-center">
              Full feature comparison
            </h2>
            <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border)]">
              <table className="w-full text-[12px] min-w-[700px]">
                <thead>
                  <tr className="bg-[var(--surface)] border-b border-[var(--border)]">
                    <th className="text-left px-4 py-3 text-[var(--text-muted)] font-medium w-[30%]">Feature</th>
                    {plans.map((p: any) => (
                      <th key={p.name} className={`px-3 py-3 text-center ${p.popular ? "bg-[var(--accent-dim)]" : ""}`}>
                        <div className={`font-bold text-[13px] ${p.popular ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`}>{p.name}</div>
                        <div className="text-[10px] text-[var(--text-muted)] font-normal">
                          {p.priceINR === 0 ? "Free" : `₹${p.priceINR}/mo`}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "DMs / month",            values: ["500", "500", "5,000", "25,000", "75,000", "Unlimited"] },
                    { label: "AutoDM rules",            values: ["1", "1", "5", "Unlimited", "Unlimited", "Unlimited"] },
                    { label: "Link-in-bio",             values: ["Basic", "Custom", "Custom", "Custom", "Custom", "Custom"] },
                    { label: "Custom domain",           values: [false, true, false, true, true, true] },
                    { label: "Email lead capture",      values: [true, true, true, true, true, true] },
                    { label: "Phone lead capture",      values: [false, true, true, true, true, true] },
                    { label: "Remove branding",         values: [false, true, true, true, true, true] },
                    { label: "AI DM Concierge",         values: [false, false, false, true, true, true] },
                    { label: "Per-post analytics",      values: [false, false, false, true, true, true] },
                    { label: "Brand PDF reports",       values: [false, false, false, true, true, true] },
                    { label: "White-label PDF reports", values: [false, false, false, false, true, true] },
                    { label: "Razorpay checkout",       values: [false, false, false, true, true, true] },
                    { label: "WhatsApp broadcast sync", values: [false, false, false, false, true, true] },
                    { label: "Comment management",      values: [false, false, false, false, true, true] },
                    { label: "Multi-account (up to)",   values: ["1", "1", "1", "1", "1", "10"] },
                    { label: "GST invoices",            values: [false, false, false, false, false, true] },
                    { label: "Dedicated account mgr",   values: [false, false, false, false, false, true] },
                    { label: "Priority support",        values: [false, false, false, true, true, true] },
                  ].map((row, i) => (
                    <tr
                      key={row.label}
                      className={`border-b border-[var(--border-subtle)] ${i % 2 === 0 ? "bg-[var(--surface)]" : "bg-[var(--background)]"}`}
                    >
                      <td className="px-4 py-2.5 text-[var(--text-secondary)] font-medium">{row.label}</td>
                      {row.values.map((v, j) => (
                        <td key={j} className={`px-3 py-2.5 text-center ${plans[j]?.popular ? "bg-[var(--accent-dim)]" : ""}`}>
                          {typeof v === "boolean" ? (
                            v
                              ? <Check size={13} className="text-[var(--green)] mx-auto" aria-label="Yes" />
                              : <X size={13} className="text-[var(--text-muted)] mx-auto opacity-30" aria-label="No" />
                          ) : (
                            <span className="text-[var(--text-secondary)]">{v}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* FAQ */}
          <div className="max-w-2xl mx-auto mb-14">
            <h2 className="text-[24px] font-extrabold text-[var(--text-primary)] mb-8 text-center">
              Frequently asked questions
            </h2>
            <div className="space-y-4">
              {faqs.map((faq) => (
                <div key={faq.q} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                  <div className="flex items-start gap-3">
                    <HelpCircle size={16} className="text-[var(--accent)] mt-0.5 flex-shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-[14px] font-semibold text-[var(--text-primary)] mb-1">{faq.q}</p>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{faq.a}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CTA */}
          <div className="text-center">
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<ArrowRight size={16} />}>Start free — no card needed</Button>
            </Link>
            <p className="text-[12px] text-[var(--text-muted)] mt-3">
              Free forever · Cancel anytime · UPI accepted · GST invoices available
            </p>
          </div>
        </div>
      </div>
    </>
  );
}