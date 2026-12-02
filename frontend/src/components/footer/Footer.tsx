import Link from "next/link";
import { Sparkles, Shield, Globe } from "lucide-react";

const footerColumns = [
  {
    title: "Product",
    links: [
      { label: "AutoDM engine", href: "/features/autodm" },
      { label: "AI DM concierge", href: "/features/ai-dm" },
      { label: "Smart link-in-bio", href: "/features/link-in-bio" },
      { label: "Analytics & reports", href: "/features/analytics" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Compare",
    links: [
      { label: "vs ManyChat", href: "/compare/manychat-vs-driplink" },
      { label: "vs LinkDM", href: "/compare/linkdm-vs-driplink" },
      { label: "vs SuperProfile", href: "/compare/superprofile-vs-driplink" },
      { label: "Best AutoDM tools India", href: "/compare/instagram-dm-automation" },
      { label: "All comparisons", href: "/compare" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Blog", href: "/blog" },
      { label: "Docs & help", href: "/docs" },
      { label: "Creator stories", href: "/case-studies" },
      { label: "About DripLink", href: "/about" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
];

export function Footer() {
  return (
    <footer aria-label="Site footer" className="border-t border-[var(--border)] pt-12 pb-8 px-4">
      <div className="max-w-5xl mx-auto">

        {/* Top grid: brand + columns */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8 mb-12">

          {/* Brand */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link href="/" aria-label="DripLink home" className="flex items-center gap-2.5 mb-3">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
                <Sparkles size={14} className="text-white" aria-hidden="true" />
              </div>
              <span className="text-[15px] font-bold text-[var(--text-primary)]">DripLink</span>
            </Link>
            <p className="text-[13px] text-[var(--text-muted)] leading-relaxed max-w-[200px]">
              India&apos;s first AutoDM + AI DM platform. Built for creators, priced for India.
            </p>
            <p className="text-[12px] text-[var(--text-muted)] mt-4">Made in India 🇮🇳</p>
          </div>

          {/* Link columns */}
          {footerColumns.map((col) => (
            <nav key={col.title} aria-label={`${col.title} links`}>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)] mb-3">
                {col.title}
              </p>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="border-t border-[var(--border)] pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[var(--text-muted)]">
          <p>© {new Date().getFullYear()} DripLink Technologies Pvt. Ltd. All rights reserved.</p>
          <div className="flex items-center gap-5 flex-wrap justify-center sm:justify-end">
            <span className="flex items-center gap-1.5">
              <Shield size={11} className="text-[var(--green)]" aria-hidden="true" />
              Official Meta Tech Partner
            </span>
            <span className="flex items-center gap-1.5">
              <Globe size={11} className="text-[var(--accent)]" aria-hidden="true" />
              UPI · Razorpay · INR
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
