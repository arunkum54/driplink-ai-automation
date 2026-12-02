"use client";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sparkles, Zap, Bot, Link2, BarChart3,
  ArrowRight, ChevronDown, Menu, X as Close,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const featureLinks = [
  { href: "/features/autodm", icon: <Zap size={15} />, label: "AutoDM engine", desc: "Keyword triggers on Reels & Stories" },
  { href: "/features/ai-dm", icon: <Bot size={15} />, label: "AI DM concierge", desc: "Hindi + English AI replies to DMs" },
  { href: "/features/link-in-bio", icon: <Link2 size={15} />, label: "Smart link-in-bio", desc: "Email/phone gate + Razorpay checkout" },
  { href: "/features/analytics", icon: <BarChart3 size={15} />, label: "Analytics & reports", desc: "Per-post UTM + brand PDF reports" },
];

const navLinks = [
  { href: "/pricing", label: "Pricing" },
  { href: "/compare", label: "Compare" },
  { href: "/blog", label: "Blog" },
];

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileFeatures, setMobileFeatures] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFeaturesOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setFeaturesOpen(false); setMobileOpen(false); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  // Close mobile on route change
  useEffect(() => { setMobileOpen(false); setFeaturesOpen(false); }, [pathname]);

  const isFeatureActive = featureLinks.some((f) => pathname?.startsWith(f.href));

  return (
    <>
      <nav
        role="navigation"
        aria-label="Main navigation"
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-all duration-300 safe-top",
          scrolled ? "glass border-b border-[var(--border)]" : "bg-transparent"
        )}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">

          {/* Logo */}
          <Link href="/" aria-label="DripLink home" className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
              <Sparkles size={16} className="text-white" aria-hidden="true" />
            </div>
            <span className="text-[16px] font-bold tracking-tight text-[var(--text-primary)]">DripLink</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">

            {/* Features dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setFeaturesOpen((v) => !v)}
                aria-expanded={featuresOpen}
                aria-haspopup="true"
                aria-controls="features-dropdown"
                className={cn(
                  "flex items-center gap-1 px-3 py-2 rounded-lg text-[14px] transition-colors",
                  isFeatureActive
                    ? "text-[var(--accent)] bg-[var(--surface)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]"
                )}
              >
                Features
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={cn("transition-transform duration-200", featuresOpen && "rotate-180")}
                />
              </button>

              {featuresOpen && (
                <div
                  id="features-dropdown"
                  role="menu"
                  className="absolute top-full left-0 mt-2 w-72 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--background)] shadow-lg overflow-hidden z-50"
                >
                  {featureLinks.map((f) => (
                    <Link
                      key={f.href}
                      href={f.href}
                      role="menuitem"
                      onClick={() => setFeaturesOpen(false)}
                      className={cn(
                        "flex items-start gap-3 px-4 py-3 hover:bg-[var(--surface)] transition-colors group",
                        pathname === f.href && "bg-[var(--surface)]"
                      )}
                    >
                      <div className="w-7 h-7 rounded-md bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center flex-shrink-0 text-[var(--accent)] group-hover:border-[var(--accent)] transition-colors mt-0.5">
                        {f.icon}
                      </div>
                      <div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">{f.label}</div>
                        <div className="text-[12px] text-[var(--text-muted)]">{f.desc}</div>
                      </div>
                    </Link>
                  ))}
                  <div className="border-t border-[var(--border)] px-4 py-2.5">
                    <Link
                      href="/features"
                      onClick={() => setFeaturesOpen(false)}
                      className="text-[12px] text-[var(--accent)] hover:underline flex items-center gap-1"
                    >
                      View all features <ArrowRight size={11} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3 py-2 rounded-lg text-[14px] transition-colors",
                  pathname === item.href
                    ? "text-[var(--accent)] bg-[var(--surface)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]"
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Desktop CTAs */}
          <div className="hidden md:flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Log in</Button>
            </Link>
            <Link href="/login?mode=signup">
              <Button size="sm" icon={<Sparkles size={13} />}>Start free</Button>
            </Link>
          </div>

          {/* Mobile: CTA + hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <Link href="/login?mode=signup">
              <Button size="sm" icon={<Sparkles size={13} />}>Start free</Button>
            </Link>
            <button
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface)] transition-colors"
            >
              {mobileOpen ? <Close size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div id="mobile-menu" className="fixed inset-0 z-40 flex flex-col md:hidden" aria-modal="true" role="dialog" aria-label="Mobile navigation">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative mt-16 mx-3 bg-[var(--background)] border border-[var(--border)] rounded-[var(--radius-lg)] shadow-xl overflow-hidden">

            {/* Features accordion */}
            <div className="border-b border-[var(--border)]">
              <button
                onClick={() => setMobileFeatures((v) => !v)}
                aria-expanded={mobileFeatures}
                className="w-full flex items-center justify-between px-5 py-4 text-[15px] font-medium text-[var(--text-primary)]"
              >
                Features
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={cn("text-[var(--text-muted)] transition-transform duration-200", mobileFeatures && "rotate-180")}
                />
              </button>
              {mobileFeatures && (
                <div className="pb-2 bg-[var(--surface)]">
                  {featureLinks.map((f) => (
                    <Link
                      key={f.href}
                      href={f.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-5 py-3 hover:bg-[var(--background)] transition-colors"
                    >
                      <div className="w-7 h-7 rounded-md bg-[var(--background)] border border-[var(--border)] flex items-center justify-center flex-shrink-0 text-[var(--accent)]">
                        {f.icon}
                      </div>
                      <div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">{f.label}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{f.desc}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center px-5 py-4 text-[15px] font-medium border-b border-[var(--border)] hover:bg-[var(--surface)] transition-colors",
                  pathname === item.href ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
                )}
              >
                {item.label}
              </Link>
            ))}

            <div className="p-4 flex flex-col gap-2.5">
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                <Button variant="ghost" size="sm" className="w-full">Log in</Button>
              </Link>
              <Link href="/login?mode=signup" onClick={() => setMobileOpen(false)}>
                <Button size="sm" icon={<Sparkles size={13} />} className="w-full">
                  Start free — no card needed
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
