import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Zap, Bot, Link2, BarChart3, HelpCircle, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Docs & help — DripLink setup guides and FAQ",
  description:
    "Everything you need to set up DripLink: AutoDM guide, AI concierge training, link-in-bio setup, analytics walkthrough, and FAQ. Get started in under 10 minutes.",
  alternates: { canonical: "https://driplink.in/docs" },
  openGraph: {
    title: "DripLink docs & help center",
    description: "Setup guides, FAQs, and tutorials for AutoDM, AI DM concierge, link-in-bio, and analytics.",
    url: "https://driplink.in/docs",
  },
};

const guides = [
  {
    icon: <Zap size={20} />,
    title: "Set up your first AutoDM",
    desc: "Create a keyword rule, write your DM, add a follower gate, and go live in 5 minutes.",
    steps: ["Connect your Instagram account", "Go to AutoDM → New Rule", "Enter your keyword (e.g. 'LINK')", "Write your DM message", "Set follower gate (optional)", "Activate rule"],
    color: "var(--accent)",
  },
  {
    icon: <Bot size={20} />,
    title: "Train your AI DM concierge",
    desc: "Upload your FAQ and configure the AI to answer follow-up DMs in Hindi and English.",
    steps: ["Go to AI Concierge → Setup", "Upload your FAQ document (PDF or text)", "Choose response tone (formal / casual)", "Set language preference (auto / Hindi / English)", "Run a test conversation", "Activate"],
    color: "var(--pink)",
  },
  {
    icon: <Link2 size={20} />,
    title: "Create a lead-capture bio page",
    desc: "Build a page that gates your content behind an email or phone form.",
    steps: ["Go to Link-in-bio → New Page", "Add your links and content", "Enable email gate or phone gate", "Connect Razorpay (optional for checkout)", "Add custom domain (Starter and above)", "Copy your bio URL and paste in Instagram"],
    color: "var(--green)",
  },
  {
    icon: <BarChart3 size={20} />,
    title: "Read your analytics",
    desc: "Understand which Reels are driving your leads and how to export them.",
    steps: ["Go to Analytics dashboard", "Select date range", "Click any post to see per-post funnel", "Export leads as CSV from the Leads tab", "Generate a brand PDF report in Reports tab"],
    color: "var(--yellow)",
  },
];

const faqs = [
  { q: "How do I connect my Instagram account?", a: "Go to Settings → Instagram → Connect. You'll be redirected to Meta's official login. DripLink never stores your Instagram password." },
  { q: "Why is my AutoDM not sending?", a: "Check that your rule is activated and your Instagram account has messaging permissions enabled in Meta's API settings. Also verify you're within your monthly DM limit." },
  { q: "How do I add a custom domain?", a: "Go to Link-in-bio → Settings → Custom Domain. Add your domain's CNAME record pointing to driplink.in. Available on Starter plan and above." },
  { q: "How do I train the AI on my FAQ?", a: "Go to AI Concierge → Setup → Upload FAQ. Upload a PDF or paste text. The AI reads it and uses it to answer follower DMs. Update it anytime." },
  { q: "How do I export my leads?", a: "Go to Analytics → Leads tab → Export CSV. Choose your date range. The export includes name, email/phone, source Reel, and capture date." },
  { q: "How do I generate a brand PDF report?", a: "Go to Analytics → Reports → Generate PDF. Select your date range and campaign. Download or email directly to your brand partner." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function DocsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto">

          <div className="text-center mb-14">
            <Badge variant="default" className="mb-4">Docs & help</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4">
              Get started in under 10 minutes
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] max-w-xl mx-auto">
              Step-by-step guides for every DripLink feature, plus answers to the most common questions.
            </p>
          </div>

          {/* Setup guides */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">Setup guides</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-14">
            {guides.map((g, i) => (
              <div key={i} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="w-9 h-9 rounded-md flex items-center justify-center mb-3 flex-shrink-0" style={{ background: `${g.color}20`, color: g.color }}>
                  {g.icon}
                </div>
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">{g.title}</h3>
                <p className="text-[12px] text-[var(--text-muted)] mb-3">{g.desc}</p>
                <ol className="space-y-1.5">
                  {g.steps.map((step, j) => (
                    <li key={j} className="flex items-start gap-2 text-[12px] text-[var(--text-secondary)]">
                      <span className="text-[10px] font-bold text-[var(--text-muted)] mt-0.5 flex-shrink-0 w-3">{j + 1}.</span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>

          {/* FAQ */}
          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">Common questions</h2>
          <div className="space-y-4 mb-14">
            {faqs.map((faq) => (
              <div key={faq.q} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="flex items-start gap-3">
                  <HelpCircle size={15} className="text-[var(--accent)] mt-0.5 flex-shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--text-primary)] mb-1">{faq.q}</p>
                    <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{faq.a}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Support CTA */}
          <div className="p-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">Still need help?</p>
              <p className="text-[13px] text-[var(--text-secondary)]">Email us at support@driplink.in — we reply within 4 hours.</p>
            </div>
            <a href="mailto:support@driplink.in">
              <div className="flex items-center gap-2 text-[13px] text-[var(--accent)] hover:underline font-medium">
                Email support <ArrowRight size={14} aria-hidden="true" />
              </div>
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
