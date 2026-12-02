import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Sparkles, Shield, Globe, Heart } from "lucide-react";

export const metadata: Metadata = {
  title: "About DripLink — India's first AutoDM + AI DM platform",
  description:
    "DripLink was built in India for Indian creators. Our mission: give every creator the same DM automation tools as global brands — at INR prices, with UPI payment, in Hindi.",
  alternates: { canonical: "https://driplink.in/about" },
  openGraph: {
    title: "About DripLink — built in India, for India",
    description: "Our story, mission, and why we built India's first AutoDM + AI DM platform.",
    url: "https://driplink.in/about",
  },
};

const values = [
  { icon: <Heart size={20} />, title: "India-first", desc: "Every feature, price, and payment method is designed for Indian creators first. INR pricing, UPI, Hindi AI — not afterthoughts.", color: "var(--pink)" },
  { icon: <Shield size={20} />, title: "Safe & compliant", desc: "We use Meta's official API exclusively. No scraping, no third-party bots. Your account is never at risk.", color: "var(--green)" },
  { icon: <Globe size={20} />, title: "Creator-obsessed", desc: "We talk to 50+ creators every month. Every feature shipped is something a real Indian creator asked for.", color: "var(--accent)" },
  { icon: <Sparkles size={20} />, title: "AI-powered future", desc: "We believe AI DM automation is the next generation of creator monetisation. We're building it first, in India.", color: "var(--yellow)" },
];

const milestones = [
  { year: "2025", text: "DripLink concept born after watching Indian creators manually copy-paste DMs for hours." },
  { year: "Jan 2026", text: "Became an Official Meta Tech Partner. Built on Meta's official Messaging API." },
  { year: "Mar 2026", text: "Launched AutoDM engine and Smart link-in-bio. First 100 creators onboarded." },
  { year: "May 2026", text: "Launched AI DM Concierge powered by Claude Haiku 4.5 — first in India." },
  { year: "Jun 2026", text: "200+ creators, ₹40L+ in leads generated for our users. Still free to start." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About DripLink",
  url: "https://driplink.in/about",
  description: "DripLink is India's first AutoDM + AI DM platform built for Indian Instagram creators.",
  mainEntity: {
    "@type": "Organization",
    name: "DripLink Technologies Pvt. Ltd.",
    url: "https://driplink.in",
    foundingDate: "2026",
    areaServed: "IN",
    description: "India's first AutoDM + AI DM platform for Instagram creators.",
  },
};

export default function AboutPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-3xl mx-auto">

          <div className="text-center mb-14">
            <Badge variant="default" className="mb-4">About us</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-5 leading-tight">
              Built in India, for Indian creators
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed">
              We built DripLink because we kept watching talented Indian creators spend hours manually DMing followers, copying links into comments, and losing leads because they couldn't afford ₹1,300/month for a US tool that didn't even support UPI. That had to change.
            </p>
          </div>

          {/* Mission */}
          <div className="p-6 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)] mb-12 text-center">
            <p className="text-[18px] font-semibold text-[var(--text-primary)] leading-relaxed">
              "Every Indian creator deserves the same DM automation tools as global brands — at INR prices, in Hindi, via UPI."
            </p>
            <p className="text-[13px] text-[var(--text-muted)] mt-3">— DripLink founding mission</p>
          </div>

          {/* Values */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">What we stand for</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-14">
            {values.map((v, i) => (
              <div key={i} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="w-9 h-9 rounded-md flex items-center justify-center mb-3" style={{ background: `${v.color}20`, color: v.color }}>
                  {v.icon}
                </div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] mb-1">{v.title}</h3>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{v.desc}</p>
              </div>
            ))}
          </div>

          {/* Timeline */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">Our journey</h2>
          <div className="space-y-4 mb-14">
            {milestones.map((m, i) => (
              <div key={i} className="flex gap-4 items-start">
                <div className="flex-shrink-0 w-24 text-right">
                  <span className="text-[12px] font-semibold text-[var(--accent)]">{m.year}</span>
                </div>
                <div className="flex-shrink-0 w-px bg-[var(--border)] self-stretch relative">
                  <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[var(--accent)]" />
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed pb-4">{m.text}</p>
              </div>
            ))}
          </div>

          {/* Trust */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-12">
            {[
              { stat: "200+", label: "Creators using DripLink" },
              { stat: "₹40L+", label: "Leads generated for users" },
              { stat: "4.9/5", label: "Average creator rating" },
            ].map((s) => (
              <div key={s.stat} className="text-center p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <p className="text-[28px] font-extrabold text-[var(--accent)] mb-1">{s.stat}</p>
                <p className="text-[12px] text-[var(--text-muted)]">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="text-center">
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Join 200+ Indian creators</Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
