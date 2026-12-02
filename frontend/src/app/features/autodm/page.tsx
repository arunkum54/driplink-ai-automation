import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Zap, Check, Sparkles, MessageCircle, Users, Shield } from "lucide-react";

export const metadata: Metadata = {
  title: "AutoDM engine — Instagram keyword-triggered DMs | DripLink",
  description:
    "Set a keyword on any Reel or post. When a follower comments it, DripLink sends them an automatic DM in under 30 seconds via Meta's official API. No bans, no delays.",
  alternates: { canonical: "https://driplink.in/features/autodm" },
  openGraph: {
    title: "AutoDM engine — comment to DM in 30 seconds | DripLink",
    description: "Keyword triggers on Reels, posts, and Stories. Follower gates. Multiple active rules. India's fastest AutoDM.",
    url: "https://driplink.in/features/autodm",
  },
};

const howItWorks = [
  { icon: <MessageCircle size={20} />, title: "Set a keyword", desc: "Choose any word — 'LINK', 'FREE', 'GUIDE'. Pin it in your Reel caption or comment." },
  { icon: <Zap size={20} />, title: "Follower comments it", desc: "When anyone comments your keyword, DripLink detects it instantly via Meta's Webhook." },
  { icon: <Users size={20} />, title: "AutoDM fires in 30 seconds", desc: "A personalised DM is sent automatically. You can include a link, an image, or a lead capture URL." },
  { icon: <Shield size={20} />, title: "Safe via official API", desc: "DripLink uses Meta's official Messaging API. No third-party scraping, no ban risk, fully compliant." },
];

const features = [
  "Unlimited AutoDM rules on Pro plan",
  "Works on Reels, feed posts, and Stories",
  "Follower-gate (only followers get the DM)",
  "Personalise DM with first name token",
  "Multiple keywords per rule",
  "DM queue management and throttle control",
  "Instant delivery via Meta Webhook",
  "Rule-level analytics (DMs sent, opens, clicks)",
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "DripLink AutoDM engine",
  description: "Instagram keyword-triggered DM automation. Comment a keyword, get a DM in 30 seconds. Official Meta API.",
  url: "https://driplink.in/features/autodm",
  applicationCategory: "BusinessApplication",
  offers: { "@type": "Offer", price: "199", priceCurrency: "INR" },
};

export default function AutoDMPage() {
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
            <span className="text-[var(--text-secondary)]">AutoDM engine</span>
          </nav>

          {/* Hero */}
          <div className="mb-14">
            <div className="w-12 h-12 rounded-[var(--radius-sm)] bg-[var(--accent)] bg-opacity-10 flex items-center justify-center mb-5" style={{ background: "var(--accent)20", color: "var(--accent)" }}>
              <Zap size={24} className="text-[var(--accent)]" aria-hidden="true" />
            </div>
            <Badge variant="default" className="mb-4">AutoDM engine</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              Turn every comment into an automatic DM - in 30 seconds
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl mb-6">
              Set a keyword on any Instagram Reel, post, or Story. When a follower comments it, DripLink automatically sends them a personalised DM with your link, offer, or lead capture URL — via Meta's official API. No bots, no scraping, no ban risk.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Set up your first AutoDM free</Button>
            </Link>
          </div>

          {/* How it works */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">How AutoDM works</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-14">
            {howItWorks.map((step, i) => (
              <div key={i} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="w-9 h-9 rounded-md flex items-center justify-center mb-3 text-[var(--accent)]" style={{ background: "var(--accent)15" }}>
                  {step.icon}
                </div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] mb-1">{step.title}</h3>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          {/* Features list */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">Everything in the AutoDM engine</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-14">
            {features.map((f) => (
              <div key={f} className="flex items-center gap-3 p-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <Check size={15} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" />
                <span className="text-[13px] text-[var(--text-secondary)]">{f}</span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[20px] font-extrabold text-[var(--text-primary)] mb-2">Ready to automate your DMs?</h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">Free plan includes 500 AutoDMs/month. No card needed.</p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free — set up in 5 min</Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
