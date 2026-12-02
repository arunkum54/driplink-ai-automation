import type { Metadata } from "next";
import Link from "next/link";
import {
  Zap, Bot, Link2, BarChart3, FileText, MessageSquare,
  ArrowRight, Check, Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Features — DripLink AutoDM, AI DM, link-in-bio & analytics",
  description:
    "Everything DripLink does: AutoDM engine, AI DM Concierge in Hindi & English, smart lead-capture link-in-bio, per-post analytics, brand PDF reports, and comment management. All for Indian creators.",
  alternates: { canonical: "https://driplink.in/features" },
  openGraph: {
    title: "DripLink features — India's most complete Instagram automation platform",
    description:
      "AutoDM + AI DM + link-in-bio + analytics + PDF reports + comment management. Built for India. Starting free.",
    url: "https://driplink.in/features",
  },
};

const features = [
  {
    icon: <Zap size={28} />,
    color: "var(--accent)",
    tag: "Core",
    tagVariant: "default",
    href: "/features/autodm",
    title: "AutoDM engine",
    subtitle: "Comment a keyword → DM fires in 30 seconds",
    desc: "Set any keyword on a Reel, post, or Story. The moment a follower comments it, DripLink sends them a personalised DM via Meta's official API — no bots, no delays, no ban risk. Unlimited rules on Creator plan and above.",
    bullets: [
      "Works on Reels, feed posts, and Stories",
      "Follower-gate (only followers get the DM)",
      "Personalise DM with first name",
      "Multiple keywords per rule",
      "Rule-level analytics per post",
      "Unlimited rules on Creator+",
    ],
    plans: "All plans · Free starts with 1 rule",
  },
  {
    icon: <Bot size={28} />,
    color: "var(--pink)",
    tag: "India-exclusive",
    tagVariant: "purple",
    href: "/features/ai-dm",
    title: "AI DM concierge",
    subtitle: "AI answers follow-up DMs in Hindi and English",
    desc: "After your AutoDM fires, followers reply with questions. DripLink's AI Concierge — powered by Claude Haiku 4.5 — reads your FAQ and answers instantly in the language the follower used. No competitor in India offers this.",
    bullets: [
      "Detects Hindi, English, and Hinglish",
      "Trained on your own FAQ document",
      "Customisable tone (formal / casual)",
      "Escalates unanswerable questions to you",
      "Handles unlimited simultaneous conversations",
      "Zero extra cost per conversation",
    ],
    plans: "Creator · Creator Pro · Agency",
  },
  {
    icon: <Link2 size={28} />,
    color: "var(--green)",
    tag: "Core",
    tagVariant: "default",
    href: "/features/link-in-bio",
    title: "Smart link-in-bio",
    subtitle: "Gate content behind email or phone — own every lead",
    desc: "Not just a list of links. DripLink's bio page makes visitors enter their email or phone before they see your content. Add Razorpay checkout to sell directly. Use a custom domain. Works as the landing target for every AutoDM you send.",
    bullets: [
      "Email gate or phone gate (or both)",
      "Razorpay checkout embed for direct sales",
      "Custom domain on Link Pro+",
      "Multiple page themes",
      "Embed YouTube, Spotify, Calendly",
      "WhatsApp broadcast list sync",
    ],
    plans: "All plans · Custom domain from Link Pro",
  },
  {
    icon: <BarChart3 size={28} />,
    color: "var(--yellow)",
    tag: "Core",
    tagVariant: "default",
    href: "/features/analytics",
    title: "Analytics & reports",
    subtitle: "Know exactly which Reel made you money",
    desc: "Every Reel gets a unique UTM. See comments → DMs → clicks → leads → revenue per post. The per-post funnel view tells you what content to make more of. Export leads as CSV, or generate a brand-ready PDF report in one click.",
    bullets: [
      "Per-post UTM attribution",
      "Full comment → DM → lead funnel",
      "Real-time dashboard",
      "30-day, 90-day, all-time views",
      "CSV lead export",
      "Brand PDF reports on Creator+",
    ],
    plans: "Basic on DM Starter · Full on Creator+",
  },
  {
    icon: <FileText size={28} />,
    color: "var(--orange)",
    tag: "Pro",
    tagVariant: "info",
    href: "/features/analytics",
    title: "Brand PDF reports",
    subtitle: "Impress sponsors with one-click campaign reports",
    desc: "Auto-generate a polished PDF showing campaign reach, DMs sent, leads captured, and Razorpay revenue — white-labelled with your branding on Creator Pro and Agency. Send to brand partners in seconds instead of hours.",
    bullets: [
      "Auto-generated from your campaign data",
      "Your logo and branding on Creator Pro+",
      "Share as download link or email directly",
      "Cover: reach, DMs, leads, revenue",
      "Perfect for Instagram sponsorship pitches",
      "Generate unlimited reports",
    ],
    plans: "Creator · Creator Pro · Agency",
  },
  {
    icon: <MessageSquare size={28} />,
    color: "var(--accent)",
    tag: "Pro",
    tagVariant: "info",
    href: "/features/autodm",
    title: "Comment management",
    subtitle: "Unified inbox — hide spam, auto-like, route to sales",
    desc: "All your Reel and post comments in one inbox. Bulk-hide spam in one tap. Auto-like positive comments to boost engagement signals. Route comments with purchase intent directly into a separate sales DM flow.",
    bullets: [
      "Unified comment inbox across all posts",
      "Bulk spam hide with one tap",
      "Auto-like positive comments",
      "Purchase-intent routing to sales DM",
      "Keyword filters and labels",
      "Available on Creator Pro and Agency",
    ],
    plans: "Creator Pro · Agency",
  },
];

// Plan → which features it unlocks
const planHighlights = [
  {
    name: "Free",
    price: "₹0",
    color: "var(--text-muted)",
    features: ["500 DMs/month", "1 AutoDM rule", "Basic link-in-bio", "Email lead capture"],
  },
  {
    name: "Link Pro",
    price: "₹199/mo",
    color: "var(--text-secondary)",
    features: ["Custom link-in-bio", "Custom domain", "Phone lead capture", "Remove branding"],
  },
  {
    name: "DM Starter",
    price: "₹299/mo",
    color: "var(--text-secondary)",
    features: ["5,000 DMs/month", "5 AutoDM rules", "Basic analytics"],
  },
  {
    name: "Creator",
    price: "₹599/mo",
    color: "var(--accent)",
    popular: true,
    features: ["25,000 DMs/month", "Unlimited rules", "AI DM Concierge", "Per-post analytics", "Brand PDF reports", "Razorpay checkout"],
  },
  {
    name: "Creator Pro",
    price: "₹999/mo",
    color: "var(--green)",
    features: ["75,000 DMs/month", "WhatsApp broadcast sync", "White-label reports", "Comment management"],
  },
  {
    name: "Agency",
    price: "₹1,499/mo",
    color: "var(--pink)",
    features: ["Unlimited DMs", "10 Instagram accounts", "White-label dashboard", "Dedicated account manager"],
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "DripLink features",
  url: "https://driplink.in/features",
  description: "All features of DripLink — India's first AutoDM + AI DM platform for Instagram creators.",
  itemListElement: features.map((f, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: f.title,
    url: `https://driplink.in${f.href}`,
    description: f.desc,
  })),
};

export default function FeaturesPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-5xl mx-auto">

          {/* ── Header ── */}
          <div className="text-center mb-16">
            <Badge variant="default" className="mb-4">Features</Badge>
            <h1 className="text-[36px] sm:text-[50px] font-extrabold text-[var(--text-primary)] tracking-tight mb-5 leading-tight">
              Everything creators need.<br className="hidden sm:block" /> In one tool.
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed mb-8">
              Western tools solve one problem each — and charge ₹1,300+ for the privilege.
              DripLink gives you AutoDM, AI follow-ups, lead capture, analytics, and reports
              in a single platform built for India — starting free.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/login?mode=signup">
                <Button size="lg" icon={<Sparkles size={15} />}>Start free — no card needed</Button>
              </Link>
              <Link href="/pricing">
                <Button size="lg" variant="ghost" icon={<ArrowRight size={15} />}>See pricing</Button>
              </Link>
            </div>
          </div>

          {/* ── Feature deep-dives ── */}
          <div className="space-y-6 mb-20">
            {features.map((f, i) => (
              <div
                key={f.title}
                className={`rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden transition-all hover:border-[var(--accent)] group`}
              >
                <div className={`flex flex-col lg:flex-row ${i % 2 === 1 ? "lg:flex-row-reverse" : ""}`}>

                  {/* Icon panel */}
                  <div
                    className="lg:w-48 xl:w-56 flex-shrink-0 flex items-center justify-center py-10 px-8"
                    style={{ background: `${f.color}12` }}
                  >
                    <div
                      className="w-16 h-16 rounded-2xl flex items-center justify-center"
                      style={{ background: `${f.color}22`, color: f.color }}
                    >
                      {f.icon}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 p-6 lg:p-8">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Badge variant={f.tagVariant as any} className="text-[10px]">{f.tag}</Badge>
                      <span className="text-[12px] text-[var(--text-muted)]">{f.plans}</span>
                    </div>
                    <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[var(--text-primary)] mb-1 leading-tight">
                      {f.title}
                    </h2>
                    <p className="text-[14px] font-medium mb-3" style={{ color: f.color }}>
                      {f.subtitle}
                    </p>
                    <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed mb-5 max-w-xl">
                      {f.desc}
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 mb-5">
                      {f.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                          <Check size={13} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" />
                          {b}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={f.href}
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent)] hover:underline"
                    >
                      Learn more about {f.title} <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* ── Plans at a glance ── */}
          <div className="mb-16">
            <div className="text-center mb-8">
              <h2 className="text-[26px] sm:text-[32px] font-extrabold text-[var(--text-primary)] mb-2 tracking-tight">
                Which plan unlocks what?
              </h2>
              <p className="text-[15px] text-[var(--text-secondary)]">
                Every plan builds on the last. Start free and upgrade as you grow.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {planHighlights.map((plan) => (
                <div
                  key={plan.name}
                  className={`p-5 rounded-[var(--radius-lg)] border transition-all ${
                    plan.popular
                      ? "border-[var(--accent)] bg-[var(--accent-dim)]"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <span className="text-[14px] font-bold" style={{ color: plan.color }}>{plan.name}</span>
                      {plan.popular && (
                        <Badge variant="info" className="ml-2 text-[10px]">Most popular</Badge>
                      )}
                    </div>
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">{plan.price}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                        <Check size={12} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" />
                        {feat}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="text-center mt-6">
              <Link href="/pricing" className="text-[13px] text-[var(--accent)] hover:underline inline-flex items-center gap-1">
                See full feature comparison table on the pricing page <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* ── Compare strip ── */}
          <div className="p-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] mb-12 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
                Wondering how DripLink stacks up against ManyChat?
              </p>
              <p className="text-[13px] text-[var(--text-secondary)]">
                We made an honest, no-spin comparison — features, pricing, and what each tool actually does.
              </p>
            </div>
            <Link href="/compare/manychat-vs-driplink" className="flex-shrink-0">
              <Button variant="ghost" size="sm" icon={<ArrowRight size={13} />}>
                See comparison
              </Button>
            </Link>
          </div>

          {/* ── CTA ── */}
          <div className="text-center p-10 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[24px] sm:text-[30px] font-extrabold text-[var(--text-primary)] mb-3">
              Ready to put all of this to work?
            </h2>
            <p className="text-[15px] text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
              Free plan includes 500 DMs/month and 1 AutoDM rule. No card needed. Set up in under 5 minutes.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
            <p className="text-[12px] text-[var(--text-muted)] mt-3">
              Free forever · UPI accepted · Official Meta Tech Partner
            </p>
          </div>

        </div>
      </div>
    </>
  );
}
