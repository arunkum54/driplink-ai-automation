import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { BarChart3, Check, Sparkles, TrendingUp, FileText, Target } from "lucide-react";

export const metadata: Metadata = {
  title: "Per-post analytics & brand PDF reports | DripLink",
  description:
    "See exactly which Reel drove how many DMs, clicks, and leads. UTM attribution per post. Auto-generate white-label brand PDF reports for sponsors in one click.",
  alternates: { canonical: "https://driplink.in/features/analytics" },
  openGraph: {
    title: "Instagram analytics & PDF reports for Indian creators | DripLink",
    description: "Per-post funnel tracking, UTM attribution, and brand-ready PDF reports. Know your ROI per Reel.",
    url: "https://driplink.in/features/analytics",
  },
};

const highlights = [
  { icon: <Target size={18} />, title: "Per-post UTM tracking", desc: "Every Reel, post, and Story gets a unique UTM. See exact DMs, link clicks, and leads generated per piece of content." },
  { icon: <TrendingUp size={18} />, title: "Full funnel visibility", desc: "Comment → DM → link click → lead capture → sale. Every step tracked with conversion rates per post." },
  { icon: <BarChart3 size={18} />, title: "Real-time dashboard", desc: "Live view of active AutoDM rules, DMs in queue, leads captured today, and revenue via Razorpay." },
  { icon: <FileText size={18} />, title: "Brand PDF reports", desc: "One-click PDF report showing campaign performance. White-labelled on Agency plan. Send to sponsors in seconds." },
];

const features = [
  "Per-post DM, click, and lead metrics",
  "Full funnel conversion rates",
  "UTM source/medium/campaign per rule",
  "Date range filtering",
  "Export leads as CSV",
  "Auto-generated brand PDF reports",
  "White-label reports on Agency plan",
  "30-day, 90-day, and all-time views",
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "DripLink Analytics & Reports",
  description: "Per-post Instagram analytics with UTM tracking and auto-generated brand PDF reports for creators.",
  url: "https://driplink.in/features/analytics",
  applicationCategory: "BusinessApplication",
  offers: { "@type": "Offer", price: "199", priceCurrency: "INR" },
};

export default function AnalyticsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto">

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] text-[var(--text-muted)] mb-8">
            <Link href="/" className="hover:text-[var(--text-primary)] transition-colors">Home</Link>
            <span>/</span>
            <Link href="/features" className="hover:text-[var(--text-primary)] transition-colors">Features</Link>
            <span>/</span>
            <span className="text-[var(--text-secondary)]">Analytics & reports</span>
          </nav>

          <div className="mb-14">
            <div className="w-12 h-12 rounded-[var(--radius-sm)] flex items-center justify-center mb-5" style={{ background: "var(--yellow)20", color: "var(--yellow)" }}>
              <BarChart3 size={24} aria-hidden="true" />
            </div>
            <Badge variant="default" className="mb-4">Analytics & reports</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              Know exactly which Reel made you money
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl mb-6">
              Most creators post and guess. DripLink tracks every step of your funnel per post — comments, DMs sent, link clicks, leads captured, and revenue — so you know what's working and can double down on it. Brand PDF reports let you prove ROI to sponsors in one click.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start tracking your content free</Button>
            </Link>
          </div>

          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">What you can track</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-14">
            {highlights.map((h, i) => (
              <div key={i} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="w-9 h-9 rounded-md flex items-center justify-center mb-3 text-[var(--yellow)]" style={{ background: "var(--yellow)15" }}>
                  {h.icon}
                </div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] mb-1">{h.title}</h3>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{h.desc}</p>
              </div>
            ))}
          </div>

          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">Full analytics feature list</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-14">
            {features.map((f) => (
              <div key={f} className="flex items-center gap-3 p-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <Check size={15} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" />
                <span className="text-[13px] text-[var(--text-secondary)]">{f}</span>
              </div>
            ))}
          </div>

          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[20px] font-extrabold text-[var(--text-primary)] mb-2">Stop guessing. Start tracking.</h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">Analytics included from Starter (₹199/mo). PDF reports on Pro.</p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
