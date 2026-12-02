import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Check, X, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "SuperProfile vs DripLink — AutoDM + link-in-bio comparison India",
  description:
    "SuperProfile is a link-in-bio tool. DripLink adds AutoDM, AI DM concierge, lead capture, and per-post analytics — at just ₹100 more per month.",
  alternates: { canonical: "https://driplink.in/compare/superprofile-vs-driplink" },
  openGraph: {
    title: "SuperProfile vs DripLink — which is better for Indian creators?",
    description: "SuperProfile focuses on link-in-bio. DripLink adds AutoDM, AI follow-ups, and full funnel analytics.",
    url: "https://driplink.in/compare/superprofile-vs-driplink",
  },
};

const rows = [
  { feature: "Smart link-in-bio", dl: true, sp: true },
  { feature: "UPI / Razorpay checkout embed", dl: true, sp: true },
  { feature: "INR pricing", dl: true, sp: true },
  { feature: "Comment-to-DM automation", dl: true, sp: "partial" },
  { feature: "AI DM follow-up (Hindi + English)", dl: true, sp: false },
  { feature: "Email / phone lead capture gate", dl: true, sp: false },
  { feature: "Per-post UTM analytics", dl: true, sp: false },
  { feature: "Brand PDF reports", dl: true, sp: false },
  { feature: "Hindi / regional language UI", dl: true, sp: false },
  { feature: "Story AutoDM", dl: true, sp: false },
  { feature: "WhatsApp broadcast sync", dl: true, sp: false },
  { feature: "Free plan", dl: true, sp: true },
  { feature: "Pro price (INR/month)", dl: "₹599", sp: "₹499" },
];

const renderCell = (val: boolean | string) => {
  if (val === true) return <Check size={15} className="text-[var(--green)] mx-auto" aria-label="Yes" />;
  if (val === false) return <X size={15} className="text-[var(--text-muted)] mx-auto" aria-label="No" />;
  if (val === "partial") return <span className="text-[11px] text-[var(--yellow)] block text-center">Partial</span>;
  return <span className="text-[13px] font-semibold text-[var(--text-primary)] block text-center">{val}</span>;
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "SuperProfile vs DripLink — AutoDM and link-in-bio comparison India 2026",
  description: "Full comparison of SuperProfile vs DripLink for Indian Instagram creators.",
  url: "https://driplink.in/compare/superprofile-vs-driplink",
  author: { "@type": "Organization", name: "DripLink" },
};

export default function SuperprofileVsDriplink() {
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
            <span className="text-[var(--text-secondary)]">SuperProfile vs DripLink</span>
          </nav>

          <div className="mb-12">
            <Badge variant="info" className="mb-4">Comparison</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              SuperProfile vs DripLink — is ₹100/month worth it?
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              SuperProfile is a strong Indian link-in-bio tool with Razorpay checkout and INR pricing at ₹499/month. But it stops there. DripLink adds full AutoDM automation, an AI DM Concierge in Hindi and English, email/phone lead capture, per-post analytics, and brand PDF reports — for just ₹100 more per month. If you want the whole funnel, not just the bio page, DripLink is the answer.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-12">
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
              <p className="text-[11px] font-semibold text-[var(--accent)] uppercase tracking-widest mb-2">DripLink adds over SuperProfile</p>
              <ul className="space-y-1.5">
                {[
                  "Full AutoDM engine (comments → DMs)",
                  "AI DM concierge in Hindi + English",
                  "Email / phone lead capture gate",
                  "Per-post UTM analytics",
                  "Brand PDF reports for sponsors",
                  "Story AutoDM triggers",
                ].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                    <Check size={13} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" /> {i}
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
              <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-widest mb-2">SuperProfile — Consider if</p>
              <ul className="space-y-1.5">
                {[
                  "You only need a link-in-bio page",
                  "No plans to run DM automation",
                  "Saving ₹100/month matters most",
                ].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                    <Check size={13} className="text-[var(--text-muted)] flex-shrink-0" aria-hidden="true" /> {i}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">Feature comparison</h2>
          <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border)] mb-12">
            <table className="w-full text-[13px] min-w-[440px]">
              <thead>
                <tr className="bg-[var(--surface)] border-b border-[var(--border)]">
                  <th className="text-left px-5 py-3.5 text-[var(--text-muted)] font-medium">Feature</th>
                  <th className="px-5 py-3.5 text-center">
                    <span className="text-[var(--accent)] font-bold text-[14px]">DripLink</span>
                    <div className="text-[11px] text-[var(--text-muted)] font-normal">₹599/mo</div>
                  </th>
                  <th className="px-5 py-3.5 text-center text-[var(--text-secondary)] font-medium">
                    SuperProfile
                    <div className="text-[11px] text-[var(--text-muted)] font-normal">₹499/mo</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className={`border-b border-[var(--border-subtle)] ${i % 2 === 0 ? "bg-[var(--surface)]" : "bg-[var(--background)]"}`}>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">{row.feature}</td>
                    <td className="px-5 py-3 bg-[var(--accent-dim)]">{renderCell(row.dl)}</td>
                    <td className="px-5 py-3">{renderCell(row.sp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-2">
              Get the full funnel for ₹100 more
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">
              AutoDM + AI + link-in-bio + analytics. Everything SuperProfile doesn't have.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
            <p className="text-[12px] text-[var(--text-muted)] mt-3">Free plan available · UPI accepted · No card needed</p>
          </div>
        </div>
      </div>
    </>
  );
}
