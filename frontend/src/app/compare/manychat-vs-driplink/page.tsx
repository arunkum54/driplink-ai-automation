import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Check, X, Sparkles, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "ManyChat vs DripLink — Best ManyChat alternative India 2026",
  description:
    "ManyChat costs ₹1,300+/month, has no UPI, no Hindi support, and no AI DMs. DripLink does all of it at ₹599/month. Full feature comparison with INR pricing.",
  alternates: { canonical: "https://driplink.in/compare/manychat-vs-driplink" },
  openGraph: {
    title: "ManyChat vs DripLink — Best AutoDM alternative in India",
    description: "Side-by-side comparison: features, INR pricing, UPI support, Hindi UI, AI DMs.",
    url: "https://driplink.in/compare/manychat-vs-driplink",
  },
};

const rows = [
  { feature: "Comment-to-DM automation", dl: true, mc: true },
  { feature: "AI DM follow-up (Hindi + English)", dl: true, mc: false },
  { feature: "Instagram Stories AutoDM", dl: true, mc: false },
  { feature: "Smart link-in-bio", dl: true, mc: "partial" },
  { feature: "Email / phone lead capture gate", dl: true, mc: "partial" },
  { feature: "Per-post UTM analytics", dl: true, mc: "partial" },
  { feature: "Brand PDF campaign reports", dl: true, mc: false },
  { feature: "Razorpay / UPI checkout embed", dl: true, mc: false },
  { feature: "Hindi / Tamil / Telugu UI", dl: true, mc: false },
  { feature: "INR pricing (no USD needed)", dl: true, mc: false },
  { feature: "WhatsApp broadcast sync", dl: true, mc: false },
  { feature: "Official Meta Tech Partner", dl: true, mc: true },
  { feature: "Free plan available", dl: true, mc: true },
  { feature: "Starting price (INR/month)", dl: "₹199", mc: "₹1,300+" },
];

const renderCell = (val: boolean | string) => {
  if (val === true) return <Check size={15} className="text-[var(--green)] mx-auto" aria-label="Yes" />;
  if (val === false) return <X size={15} className="text-[var(--text-muted)] mx-auto" aria-label="No" />;
  if (val === "partial") return <span className="text-[11px] text-[var(--yellow)] block text-center">Partial</span>;
  return <span className="text-[13px] font-semibold text-[var(--text-primary)] block text-center">{val}</span>;
};

const faqs = [
  { q: "Is DripLink a safe ManyChat alternative for Instagram?", a: "Yes. Like ManyChat, DripLink uses Meta's official API and is an Official Meta Tech Partner. Your account is not at risk of being banned." },
  { q: "Why is DripLink cheaper than ManyChat in India?", a: "DripLink is built in India, priced in INR, and designed specifically for the Indian creator market. ManyChat is a US product with USD pricing converted to INR at high rates." },
  { q: "Does DripLink support Hindi like ManyChat doesn't?", a: "Yes. DripLink's AI DM Concierge can reply to follower DMs in Hindi and English. ManyChat has no Hindi UI or Hindi AI support." },
  { q: "Can I switch from ManyChat to DripLink easily?", a: "Yes. DripLink's onboarding takes under 10 minutes. Our team can help migrate your keyword rules and DM templates from ManyChat." },
  { q: "Does DripLink accept UPI payments?", a: "Yes. Pay via UPI, Razorpay, or any Indian debit/credit card. ManyChat requires an international card or PayPal." },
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
      "@type": "Article",
      headline: "ManyChat vs DripLink — Best ManyChat alternative India 2026",
      description: "Full feature and pricing comparison of ManyChat vs DripLink for Indian Instagram creators.",
      url: "https://driplink.in/compare/manychat-vs-driplink",
      author: { "@type": "Organization", name: "DripLink" },
      publisher: { "@type": "Organization", name: "DripLink", logo: { "@type": "ImageObject", url: "https://driplink.in/logo.png" } },
    },
  ],
};

export default function ManychatVsDriplink() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto">

          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] text-[var(--text-muted)] mb-8">
            <Link href="/" className="hover:text-[var(--text-primary)] transition-colors">Home</Link>
            <span>/</span>
            <Link href="/compare" className="hover:text-[var(--text-primary)] transition-colors">Compare</Link>
            <span>/</span>
            <span className="text-[var(--text-secondary)]">ManyChat vs DripLink</span>
          </nav>

          {/* Header */}
          <div className="mb-12">
            <Badge variant="info" className="mb-4">Comparison</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              ManyChat vs DripLink — which is better for Indian creators?
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              ManyChat is the global leader in Instagram DM automation — but it was built for the US market. It charges ₹1,300+/month, requires an international card, has no UPI support, no Hindi UI, and no AI DM feature. DripLink was built specifically for India, costs ₹599/month on Pro, accepts UPI, and includes an AI DM Concierge that replies in Hindi and English.
            </p>
          </div>

          {/* Quick verdict */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-12">
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
              <p className="text-[11px] font-semibold text-[var(--accent)] uppercase tracking-widest mb-2">DripLink ✓ Better for</p>
              <ul className="space-y-1.5">
                {["Indian creators & D2C brands", "Hindi / regional language users", "UPI / Razorpay payments", "AI-powered DM follow-ups", "Budget-conscious teams (₹599 vs ₹1,300+)"].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                    <Check size={13} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" /> {i}
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
              <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-widest mb-2">ManyChat — Consider if</p>
              <ul className="space-y-1.5">
                {["You need Facebook Messenger automation", "You're already on their annual plan", "You need multi-channel (SMS, email) in one tool", "Your audience is outside India"].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                    <Check size={13} className="text-[var(--text-muted)] flex-shrink-0" aria-hidden="true" /> {i}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Feature table */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">Full feature comparison</h2>
          <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border)] mb-12">
            <table className="w-full text-[13px] min-w-[480px]">
              <thead>
                <tr className="bg-[var(--surface)] border-b border-[var(--border)]">
                  <th className="text-left px-5 py-3.5 text-[var(--text-muted)] font-medium">Feature</th>
                  <th className="px-5 py-3.5 text-center">
                    <span className="text-[var(--accent)] font-bold text-[14px]">DripLink</span>
                    <div className="text-[11px] text-[var(--text-muted)] font-normal">₹599/mo Pro</div>
                  </th>
                  <th className="px-5 py-3.5 text-center text-[var(--text-secondary)] font-medium">
                    ManyChat
                    <div className="text-[11px] text-[var(--text-muted)] font-normal">₹1,300+/mo</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className={`border-b border-[var(--border-subtle)] ${i % 2 === 0 ? "bg-[var(--surface)]" : "bg-[var(--background)]"}`}>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">{row.feature}</td>
                    <td className="px-5 py-3 bg-[var(--accent-dim)]">{renderCell(row.dl)}</td>
                    <td className="px-5 py-3">{renderCell(row.mc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* FAQ */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">Common questions</h2>
          <div className="space-y-4 mb-12">
            {faqs.map((faq) => (
              <div key={faq.q} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <p className="text-[14px] font-semibold text-[var(--text-primary)] mb-1.5">{faq.q}</p>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-2">
              Ready to switch from ManyChat?
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">
              Set up in 5 minutes. Free plan available. No international card needed.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
            <p className="text-[12px] text-[var(--text-muted)] mt-3">Free forever · UPI accepted · Cancel anytime</p>
          </div>
        </div>
      </div>
    </>
  );
}
