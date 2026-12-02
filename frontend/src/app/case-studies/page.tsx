import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Sparkles, TrendingUp, Users, Zap } from "lucide-react";

export const metadata: Metadata = {
  title: "Creator stories — real results with DripLink",
  description:
    "See how Indian Instagram creators use DripLink to generate hundreds of leads per Reel. Real results from coaches, D2C brands, and content creators across India.",
  alternates: { canonical: "https://driplink.in/case-studies" },
  openGraph: {
    title: "Creator stories — real results with DripLink | India",
    description: "340 leads from one Reel. 2,000 DMs in 24 hours. Real stories from Indian creators using DripLink.",
    url: "https://driplink.in/case-studies",
  },
};

const stories = [
  {
    name: "Priya Sharma",
    handle: "@fitnesswithpriya",
    niche: "Fitness coach · Mumbai",
    result: "340 leads in 48 hours",
    stat: "340",
    statLabel: "email leads",
    color: "var(--accent)",
    icon: <TrendingUp size={20} />,
    story: "Priya posted a Reel about her 30-day abs challenge and added 'GUIDE' as the AutoDM keyword in her caption. In 48 hours, 340 followers had commented, received the DM automatically, clicked through to her lead gate, and entered their email to get the PDF guide. Her previous method: manually DMing each person.",
    tools: ["AutoDM engine", "Email lead capture", "Smart link-in-bio"],
  },
  {
    name: "Rohan Mehta",
    handle: "@digitalwithrohan",
    niche: "Digital marketing coach · Pune",
    result: "2,000 DMs sent in 24 hours",
    stat: "2,000",
    statLabel: "DMs auto-sent",
    color: "var(--pink)",
    icon: <Zap size={20} />,
    story: "Rohan's Reel on 'how to make ₹50,000/month freelancing' went semi-viral. He had set up a 'FREELANCE' keyword AutoDM. DripLink handled 2,000 DMs in under 24 hours via Meta's API — without Rohan touching his phone. His AI DM Concierge handled every follow-up question in Hindi and English.",
    tools: ["AutoDM engine", "AI DM concierge", "Analytics"],
  },
  {
    name: "Ananya Kapoor",
    handle: "@ananyaskincare",
    niche: "Skincare D2C brand · Delhi",
    result: "₹1.2L revenue from one campaign",
    stat: "₹1.2L",
    statLabel: "in 7 days",
    color: "var(--green)",
    icon: <Users size={20} />,
    story: "Ananya ran a Reel campaign for her new vitamin C serum. Keyword 'SERUM' triggered an AutoDM with a Razorpay checkout link embedded in her bio page. 847 people clicked, 134 purchased. She sent the brand PDF report to her skincare brand partner to prove campaign ROI within minutes.",
    tools: ["AutoDM engine", "Razorpay checkout", "Brand PDF reports"],
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "DripLink creator success stories",
  url: "https://driplink.in/case-studies",
  itemListElement: stories.map((s, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: `${s.name} — ${s.result}`,
    url: `https://driplink.in/case-studies`,
    description: s.story,
  })),
};

export default function CaseStudiesPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto">

          <div className="text-center mb-14">
            <Badge variant="default" className="mb-4">Creator stories</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              Real results from Indian creators
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] max-w-xl mx-auto">
              Numbers don't lie. Here's how Indian creators and brands are using DripLink to convert Reels into leads, sales, and revenue.
            </p>
          </div>

          <div className="space-y-8 mb-14">
            {stories.map((s, i) => (
              <article key={i} className="p-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-start gap-4 mb-5">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `${s.color}20`, color: s.color }}>
                    {s.icon}
                  </div>
                  <div className="flex-1">
                    <p className="text-[15px] font-bold text-[var(--text-primary)]">{s.name}</p>
                    <p className="text-[13px] text-[var(--accent)]">{s.handle}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">{s.niche}</p>
                  </div>
                  <div className="text-center sm:text-right">
                    <p className="text-[28px] font-extrabold" style={{ color: s.color }}>{s.stat}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">{s.statLabel}</p>
                  </div>
                </div>

                {/* Result badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full mb-4 text-[12px] font-semibold" style={{ background: `${s.color}15`, color: s.color }}>
                  <TrendingUp size={12} aria-hidden="true" /> {s.result}
                </div>

                {/* Story */}
                <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed mb-4">{s.story}</p>

                {/* Tools used */}
                <div className="flex flex-wrap gap-2">
                  <span className="text-[11px] text-[var(--text-muted)] mr-1">Tools used:</span>
                  {s.tools.map((t) => (
                    <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--background)] border border-[var(--border)] text-[var(--text-secondary)]">
                      {t}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-2">Your story starts here</h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">
              Free plan. No card needed. Set up your first AutoDM in 5 minutes.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
