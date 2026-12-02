import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Link2, Check, Sparkles, Mail, Phone, ShoppingCart, Globe } from "lucide-react";

export const metadata: Metadata = {
  title: "Smart link-in-bio with lead capture & Razorpay checkout | DripLink",
  description:
    "DripLink's link-in-bio gates your content behind an email or phone form, embeds Razorpay checkout, supports custom domains, and integrates with your AutoDM funnel.",
  alternates: { canonical: "https://driplink.in/features/link-in-bio" },
  openGraph: {
    title: "Smart link-in-bio — email gate + Razorpay + custom domain | DripLink",
    description: "Not just a bio page. Capture leads, sell products, and track every click per post. Built for India.",
    url: "https://driplink.in/features/link-in-bio",
  },
};

const highlights = [
  { icon: <Mail size={18} />, title: "Email capture gate", desc: "Visitor must enter their email before they see your content or link. You own the lead, not Instagram." },
  { icon: <Phone size={18} />, title: "Phone number gate", desc: "Collect WhatsApp-ready phone numbers. Sync to your broadcast list automatically." },
  { icon: <ShoppingCart size={18} />, title: "Razorpay checkout embed", desc: "Sell a digital product, course, or event directly from your bio page. UPI, cards, net banking." },
  { icon: <Globe size={18} />, title: "Custom domain", desc: "Use yourbrand.in instead of driplink.in/yourname. Looks professional, builds trust." },
];

const features = [
  "Unlimited links on Pro plan",
  "Email AND phone gate on same page",
  "Multiple page themes (light, dark, minimal)",
  "UTM tracking per link click",
  "Audience segment tags on lead capture",
  "Embed YouTube, Spotify, Calendly",
  "WhatsApp broadcast list sync",
  "Mobile-first, sub-1s load time",
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "DripLink Smart Link-in-Bio",
  description: "Instagram link-in-bio with email/phone lead capture gate, Razorpay checkout, custom domain, and UTM analytics.",
  url: "https://driplink.in/features/link-in-bio",
  applicationCategory: "BusinessApplication",
  offers: { "@type": "Offer", price: "199", priceCurrency: "INR" },
};

export default function LinkInBioPage() {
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
            <span className="text-[var(--text-secondary)]">Smart link-in-bio</span>
          </nav>

          <div className="mb-14">
            <div className="w-12 h-12 rounded-[var(--radius-sm)] flex items-center justify-center mb-5" style={{ background: "var(--green)20", color: "var(--green)" }}>
              <Link2 size={24} aria-hidden="true" />
            </div>
            <Badge variant="default" className="mb-4">Smart link-in-bio</Badge>
            <h1 className="text-[34px] sm:text-[46px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4 leading-tight">
              A link-in-bio that captures leads and takes payments
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-2xl mb-6">
              Standard link-in-bio tools just show links. DripLink's smart bio page gates your content — visitors must enter their email or phone number before they see anything. You capture the lead, they get the content. Add Razorpay to sell directly. Works seamlessly with your AutoDM funnel.
            </p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Create your smart bio page free</Button>
            </Link>
          </div>

          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-6">What makes it smart</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-14">
            {highlights.map((h, i) => (
              <div key={i} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <div className="w-9 h-9 rounded-md flex items-center justify-center mb-3 text-[var(--green)]" style={{ background: "var(--green)15" }}>
                  {h.icon}
                </div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] mb-1">{h.title}</h3>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{h.desc}</p>
              </div>
            ))}
          </div>

          <h2 className="text-[22px] font-extrabold text-[var(--text-primary)] mb-5">Full feature list</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-14">
            {features.map((f) => (
              <div key={f} className="flex items-center gap-3 p-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
                <Check size={15} className="text-[var(--green)] flex-shrink-0" aria-hidden="true" />
                <span className="text-[13px] text-[var(--text-secondary)]">{f}</span>
              </div>
            ))}
          </div>

          <div className="text-center p-8 rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--surface)]">
            <h2 className="text-[20px] font-extrabold text-[var(--text-primary)] mb-2">Build your lead-capturing bio page today</h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">Free plan available. Custom domain on Starter and above.</p>
            <Link href="/login?mode=signup">
              <Button size="lg" icon={<Sparkles size={15} />}>Start free on DripLink</Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
