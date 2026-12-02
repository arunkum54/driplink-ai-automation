import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Check, X, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "LinkDM vs DripLink — Better AutoDM alternative India 2026",
  description:
    "LinkDM costs ₹1,580/month with no AI DMs, no link-in-bio, and no lead capture. DripLink gives you all of that at ₹599/month with UPI payment.",
  alternates: { canonical: "https://driplink.in/compare/linkdm-vs-driplink" },
  openGraph: {
    title: "LinkDM vs DripLink — Feature & price comparison India",
    description: "DripLink is 2.6× cheaper than LinkDM and adds AI DMs, lead capture, and smart link-in-bio.",
    url: "https://driplink.in/compare/linkdm-vs-driplink",
  },
};

const rows = [
  { feature: "Comment-to-DM automation", dl: true, ld: true },
  { feature: "AI DM follow-up (Hindi + English)", dl: true, ld: false },
  { feature: "Smart link-in-bio", dl: true, ld: false },
  { feature: "Email / phone lead capture", dl: true, ld: false },
  { feature: "Per-post UTM analytics", dl: true, ld: false },
  { feature: "Brand PDF reports", dl: true, ld: false },
  { feature: "UPI / Razorpay checkout", dl: true, ld: false },
  { feature: "INR pricing", dl: true, ld: false },
  { feature: "Hindi / regional UI", dl: true, ld: false },
  { feature: "Free plan", dl: true, ld: false },
  { feature: "Starting price (INR)", dl: "₹199", ld: "₹1,580" },
];

const renderCell = (val: boolean | string) => {
  if (val === true) return <Check size={15} className="text-[var(--green)] mx-auto" aria-label="Yes" />;
  if (val === false) return <X size={15} className="text-[var(--text-muted)] mx-auto" aria-label="No" />;
  return <span className="text-[13px] font-semibold text-[var(--text-primary)] block text-center">{val}</span>;
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "LinkDM vs DripLink — AutoDM tool comparison India 2026",
  description: "LinkDM vs DripLink full feature and pricing comparison for Indian Instagram creators.",
  url: "https://driplink.in/compare/linkdm-vs-driplink",
  author: { "@type": "Organization", name: "DripLink" },
};

export default function LinkdmVsDriplink() {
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
            <span className="text-[var(--text-secondary)]">LinkDM vs DripLink</span>
          </nav>

          <div className="mb-12">
            <Badge variant="info" className="mb-4">Comparison</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              LinkDM vs DripLink — is LinkDM worth ₹1,580/month?
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              LinkDM does one thing: send AutoDMs when someone comments a keyword. That's it. There's no link-in-bio, no lead capture gate, no AI follow-up, and no analytics beyond basic counts. DripLink includes all of that at ₹599/month — 2.6× cheaper — with UPI payment and Hindi AI support.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-12">
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
              <p className="text-[11px] font-semibold text-[var(--accent)] uppercase tracking-widest mb-2">DripLink wins on</p>
              <ul className="space-y-1.5">
                {["Price (₹599 vs ₹1,580)", "AI DM follow-up in Hindi", "Lead capture (email/phone gate)", "Smart link-in-bio with Razorpay", "Per-post analytics & PDF reports"].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                    <Check size={13} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" /> {i}
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
              <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-widest mb-2">LinkDM — Consider if</p>
              <ul className="space-y-1.5">
                {["You only need basic comment AutoDM", "You already have a separate bio link tool", "You don't need analytics or AI"].map((i) => (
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
                    LinkDM
                    <div className="text-[11px] text-[var(--text-muted)] font-normal">₹1,580/mo</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className={`border-b border-[var(--border-subtle)] ${i % 2 === 0 ? "bg-[var(--surface)]" : "bg-[var(--background)]"}`}>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">{row.feature}</td>
                    <td className="px-5 py-3 bg-[var(--accent-dim)]">{renderCell(row.dl)}</td>
                    <td className="px-5 py-3">{renderCell(row.ld)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-2">Get more for less</h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">
              DripLink replaces LinkDM and adds AI, lead capture, analytics, and link-in-bio — at 2.6× lower price.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
            <p className="text-[12px] text-[var(--text-muted)] mt-3">Free forever · UPI accepted · No card needed</p>
          </div>
        </div>
      </div>
    </>
  );
}
