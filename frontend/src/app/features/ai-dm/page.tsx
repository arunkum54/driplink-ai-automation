import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Bot, Check, Sparkles, MessageSquare, Globe, Zap } from "lucide-react";

export const metadata: Metadata = {
  title: "AI DM concierge — Hindi + English AI replies to Instagram DMs | DripLink",
  description:
    "Train an AI on your FAQ and let it reply to follow-up DMs automatically — in Hindi and English. Powered by Claude Haiku 4.5. Only available in DripLink. India-exclusive.",
  alternates: { canonical: "https://driplink.in/features/ai-dm" },
  openGraph: {
    title: "AI DM concierge — auto-reply Instagram DMs in Hindi & English",
    description: "India's only AI DM tool for Instagram. Train on your FAQ. Replies in Hindi and English. Zero competitors offer this.",
    url: "https://driplink.in/features/ai-dm",
  },
};

const useCases = [
  { icon: <MessageSquare size={18} />, q: "Follower asks: 'Is this course free?'", a: "AI replies with your pricing in 3 seconds — in Hindi if they asked in Hindi." },
  { icon: <Globe size={18} />, q: "Follower asks: 'Kya yeh India mein kaam karta hai?'", a: "AI detects Hindi, responds fluently with your product's India availability." },
  { icon: <Zap size={18} />, q: "Follower asks: 'What's included in the paid plan?'", a: "AI replies with your plan features, extracted from your FAQ in real time." },
  { icon: <Bot size={18} />, q: "Follower asks: 'How do I pay?'", a: "AI explains your UPI / Razorpay payment flow — exactly as you wrote in the FAQ." },
];

const features = [
  "Powered by Claude Haiku 4.5 (Anthropic)",
  "Replies in Hindi and English automatically",
  "Trained on your own FAQ document",
  "Handles unlimited concurrent conversations",
  "Escalates to you when it can't answer",
  "Tone customisation (formal / casual / friendly)",
  "Available on Pro and Agency plans",
  "Zero competitors in India offer this feature",
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "DripLink AI DM Concierge",
  description: "AI-powered Instagram DM follow-up tool. Replies to follower questions in Hindi and English. Trained on creator FAQ.",
  url: "https://driplink.in/features/ai-dm",
  applicationCategory: "BusinessApplication",
  offers: { "@type": "Offer", price: "599", priceCurrency: "INR" },
};

export default function AIDMPage() {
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
            <span className="text-[var(--text-secondary)]">AI DM concierge</span>
          </nav>

          {/* Hero */}
          <div className="mb-14">
            <div className="w-12 h-12 rounded-[var(--radius-sm)] flex items-center justify-center mb-5" style={{ background: "var(--pink)20", color: "var(--pink)" }}>
              <Bot size={24} aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <Badge variant="purple">India-exclusive</Badge>
              <Badge variant="default">AI DM concierge</Badge>
            </div>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              Your AI that replies to DMs in Hindi and English — automatically
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl mb-6">
              After your AutoDM fires, followers often reply with questions — "Is this free?", "Kya yeh course mein certificate milega?", "How do I pay?". DripLink's AI DM Concierge, powered by Claude Haiku 4.5, reads your FAQ and answers these instantly in the language the follower used. No other AutoDM tool in India offers this.
            </p>
            <Link href="/login?plan=pro">
              <Button size="lg" icon={<Sparkles size={15} />}>Get AI DM concierge on Pro</Button>
            </Link>
            <p className="text-[12px] text-[var(--text-muted)] mt-2">Available on Pro (₹599/mo) and Agency plans</p>
          </div>

          {/* Use cases */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">What the AI handles for you</h2>
          <div className="space-y-3 mb-14">
            {useCases.map((uc, i) => (
              <div key={i} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-md flex items-center justify-center flex-shrink-0 text-[var(--pink)]" style={{ background: "var(--pink)15" }}>
                    {uc.icon}
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">{uc.q}</p>
                    <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                      <span className="text-[var(--green)] font-medium">AI: </span>{uc.a}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Features */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">What's included</h2>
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
            <h2 className="text-[20px] font-extrabold text-[var(--text-primary)] mb-2">
              Let AI handle your DMs while you create
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">
              Start free. Upgrade to Pro (₹599/mo) to unlock the AI DM Concierge.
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
