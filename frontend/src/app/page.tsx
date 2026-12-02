"use client";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Sparkles, Zap, Bot, Link2, BarChart3, MessageCircle, Users,
  ArrowRight, Check, X, Star, Globe, Shield,
  FileText, MessageSquare, ChevronDown, Menu, X as Close,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PricingSection } from "@/components/sections/PricingSection";
import { mockPlans } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";



// ─── Typewriter ───────────────────────────────────────────────────────────────
function Typewriter({ words }: { words: string[] }) {
  const [idx, setIdx] = useState(0);
  const [displayed, setDisplayed] = useState(words[0]);
  const [deleting, setDeleting] = useState(false);

  const longestWord = words.reduce((a, b) => (b.length > a.length ? b : a), "");

  useEffect(() => {
    const word = words[idx];
    let timeout: ReturnType<typeof setTimeout>;

    if (!deleting && displayed.length < word.length) {
      timeout = setTimeout(() => setDisplayed(word.slice(0, displayed.length + 1)), 80);
    } else if (!deleting && displayed.length === word.length) {
      timeout = setTimeout(() => setDeleting(true), 1800);
    } else if (deleting && displayed.length > 0) {
      timeout = setTimeout(() => setDisplayed(displayed.slice(0, -1)), 40);
    } else if (deleting && displayed.length === 0) {
      timeout = setTimeout(() => {
        setDeleting(false);
        setIdx((i) => (i + 1) % words.length);
      }, 0);
    }
    return () => clearTimeout(timeout);
  }, [displayed, deleting, idx, words]);

  return (
    <span className="relative inline-grid">
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">
        {longestWord}
      </span>
      <span className="gradient-text col-start-1 row-start-1">
        {displayed}
        <span className="animate-pulse">|</span>
      </span>
    </span>
  );
}

// ─── Features dropdown data ───────────────────────────────────────────────────
const featureLinks = [
  {
    href: "/features/autodm",
    icon: <Zap size={15} />,
    label: "AutoDM engine",
    desc: "Keyword triggers on Reels & Stories",
  },
  {
    href: "/features/ai-dm",
    icon: <Bot size={15} />,
    label: "AI DM concierge",
    desc: "Hindi + English AI replies to DMs",
  },
  {
    href: "/features/link-in-bio",
    icon: <Link2 size={15} />,
    label: "Smart link-in-bio",
    desc: "Email/phone gate + Razorpay checkout",
  },
  {
    href: "/features/analytics",
    icon: <BarChart3 size={15} />,
    label: "Analytics & reports",
    desc: "Per-post UTM + brand PDF reports",
  },
];

// ─── Navbar ───────────────────────────────────────────────────────────────────
function Navbar() {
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

  // Close features dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFeaturesOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  return (
    <>
      <nav
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-all duration-300 safe-top",
          scrolled ? "glass border-b border-[var(--border)]" : "bg-transparent"
        )}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
              <Sparkles size={16} className="text-white" />
            </div>
            <span className="text-[16px] font-bold tracking-tight text-[var(--text-primary)]">DripLink</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {/* Features dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setFeaturesOpen((v) => !v)}
                className={cn(
                  "flex items-center gap-1 px-3 py-2 rounded-lg text-[14px] transition-colors",
                  "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]"
                )}
                aria-expanded={featuresOpen}
                aria-haspopup="true"
              >
                Features
                <ChevronDown
                  size={14}
                  className={cn("transition-transform duration-200", featuresOpen && "rotate-180")}
                />
              </button>

              {featuresOpen && (
                <div className="absolute top-full left-0 mt-2 w-72 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--background)] shadow-lg overflow-hidden z-50">
                  {featureLinks.map((f) => (
                    <Link
                      key={f.href}
                      href={f.href}
                      onClick={() => setFeaturesOpen(false)}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-[var(--surface)] transition-colors group"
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
                      View all features <ArrowRight size={11} />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Pricing */}
            <Link
              href="/pricing"
              className="px-3 py-2 rounded-lg text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors"
            >
              Pricing
            </Link>

            {/* Compare */}
            <Link
              href="/compare"
              className="px-3 py-2 rounded-lg text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors"
            >
              Compare
            </Link>

            {/* Blog */}
            <Link
              href="/blog"
              className="px-3 py-2 rounded-lg text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors"
            >
              Blog
            </Link>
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
              className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface)] transition-colors"
            >
              {mobileOpen ? <Close size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile menu overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex flex-col md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />

          {/* Drawer */}
          <div className="relative mt-16 mx-3 bg-[var(--background)] border border-[var(--border)] rounded-[var(--radius-lg)] shadow-xl overflow-hidden">
            {/* Features accordion */}
            <div className="border-b border-[var(--border)]">
              <button
                onClick={() => setMobileFeatures((v) => !v)}
                className="w-full flex items-center justify-between px-5 py-4 text-[15px] font-medium text-[var(--text-primary)]"
              >
                Features
                <ChevronDown
                  size={16}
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

            {/* Flat links */}
            {[
              { href: "/pricing", label: "Pricing" },
              { href: "/compare", label: "Compare" },
              { href: "/blog", label: "Blog" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center px-5 py-4 text-[15px] font-medium text-[var(--text-primary)] border-b border-[var(--border)] hover:bg-[var(--surface)] transition-colors"
              >
                {item.label}
              </Link>
            ))}

            {/* Auth */}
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

// ─── Hero ─────────────────────────────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative pt-28 pb-20 px-4 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-[var(--accent)] opacity-[0.06] blur-[120px]" />
        <div className="absolute top-1/3 left-1/4 w-[300px] h-[300px] rounded-full bg-[var(--pink)] opacity-[0.05] blur-[100px]" />
      </div>

      <div className="max-w-4xl mx-auto text-center relative">
        <Badge variant="info" className="mb-5 inline-flex text-[13px]">
          <Sparkles size={12} className="mr-1" />
          India&apos;s first AutoDM + AI DM platform
        </Badge>

        <h1 className="text-[38px] sm:text-[52px] lg:text-[64px] font-extrabold leading-[1.1] tracking-tight text-[var(--text-primary)] mb-5">
          Turn comments into{" "}
          <Typewriter words={["leads", "sales", "fans", "revenue", "growth"]} />
        </h1>

        <div className="flex flex-col items-center text-center">
          <p className="text-[17px] sm:text-[19px] text-[var(--text-secondary)] max-w-2xl leading-relaxed mb-8">
            Comment a keyword on any Reel → follower gets an AutoDM → AI answers follow-up questions → you capture their email/phone.
            {" "}
            <strong className="text-[var(--text-primary)]">
              All in one tool, starting at ₹199/month.
            </strong>
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 mt-4 mb-10">
            <Link href="/dashboard">
              <Button size="lg" icon={<Sparkles size={16} />} className="animate-pulse-glow min-w-[250px]">
                Start free - no card needed
              </Button>
            </Link>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 text-[13px] text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <div className="flex">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} size={13} className="text-[var(--yellow)] fill-[var(--yellow)]" />
              ))}
            </div>
            <span>4.9/5 from 200+ creators</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield size={13} className="text-[var(--green)]" />
            <span>Official Meta Tech Partner</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Globe size={13} className="text-[var(--accent)]" />
            <span>UPI · Razorpay · No USD needed</span>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Flow Explainer ───────────────────────────────────────────────────────────
function FlowSection() {
  const steps = [
    { num: "01", icon: <MessageCircle size={20} />, title: "Follower comments 'LINK'", desc: "They see your Reel, comment a keyword you've set up. That's all they need to do.", color: "var(--accent)" },
    { num: "02", icon: <Zap size={20} />, title: "AutoDM fires in 30 seconds", desc: "DripLink sends a personalised DM instantly via Meta's official API. No bans, no delays.", color: "var(--pink)" },
    { num: "03", icon: <Users size={20} />, title: "Email/phone captured", desc: "They click your link and enter their email or phone before seeing the content. You own that lead.", color: "var(--green)" },
    { num: "04", icon: <Bot size={20} />, title: "AI answers follow-ups", desc: "They reply 'Is this free?' — your AI DM Concierge trained on your FAQ answers instantly. In Hindi or English.", color: "var(--yellow)" },
    { num: "05", icon: <BarChart3 size={20} />, title: "See every metric", desc: "Dashboard shows: which Reel drove which DMs, clicks, leads, and sales. Generate brand PDF reports in 1 click.", color: "var(--orange)" },
  ];

  return (
    <section id="features" className="py-20 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <Badge variant="default" className="mb-3">How it works</Badge>
          <h2 className="text-[32px] sm:text-[40px] font-extrabold text-[var(--text-primary)] mb-3 tracking-tight">
            From comment to lead in 5 steps
          </h2>
          <p className="text-[16px] text-[var(--text-secondary)] max-w-xl mx-auto">
            The complete funnel runs automatically. You set it up once and it works while you sleep.
          </p>
        </div>

        <div className="relative">
          <div className="absolute left-[22px] sm:left-1/2 top-8 bottom-8 w-px bg-gradient-to-b from-[var(--accent)] via-[var(--pink)] to-[var(--green)] opacity-20 hidden sm:block" />

          <div className="space-y-4">
            {steps.map((step, i) => (
              <div
                key={i}
                className={cn(
                  "relative flex gap-5 p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] transition-all duration-200 group",
                  "sm:max-w-[85%]",
                  i % 2 === 1 && "sm:ml-auto sm:mr-0"
                )}
              >
                <div
                  className="w-11 h-11 rounded-[var(--radius-sm)] flex items-center justify-center flex-shrink-0 transition-colors"
                  style={{ background: `${step.color}20`, color: step.color }}
                >
                  {step.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">{step.num}</span>
                    <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{step.title}</h3>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Features Grid ────────────────────────────────────────────────────────────
function FeaturesGrid() {
  const features = [
    { icon: <Zap size={22} />, title: "AutoDM Engine", desc: "Keyword triggers on posts, Reels, and Stories. Follower gates, multiple active rules, DM queue management.", tag: "Core", color: "var(--accent)" },
    { icon: <Bot size={22} />, title: "AI DM Concierge", desc: "Claude Haiku 4.5 answers follow-up DMs trained on your FAQ. Hindi + English. Zero competitors in India offer this.", tag: "Exclusive", color: "var(--pink)" },
    { icon: <Link2 size={22} />, title: "Smart Link-in-Bio", desc: "Email/phone gate, custom domain, audience segmentation, Razorpay checkout embed, multiple themes.", tag: "Core", color: "var(--green)" },
    { icon: <BarChart3 size={22} />, title: "Per-Post Analytics", desc: "Which Reel drove how many DMs, clicks, and leads. UTM attribution per post. Full funnel visibility.", tag: "Core", color: "var(--yellow)" },
    { icon: <FileText size={22} />, title: "Brand PDF Reports", desc: "Auto-generated campaign reports for sponsors. White-labelled on Agency plan. One click to impress any brand.", tag: "Pro", color: "var(--orange)" },
    { icon: <MessageSquare size={22} />, title: "Comment Management", desc: "Unified inbox with bulk spam hide, auto-like positive comments, route purchase-intent to sales DM flow.", tag: "Pro", color: "var(--accent)" },
  ];

  return (
    <section className="py-20 px-4 bg-[var(--surface)]">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <Badge variant="default" className="mb-3">Features</Badge>
          <h2 className="text-[32px] sm:text-[40px] font-extrabold text-[var(--text-primary)] mb-3 tracking-tight">
            Everything in one platform
          </h2>
          <p className="text-[16px] text-[var(--text-secondary)] max-w-xl mx-auto">
            Western tools solve one problem each. DripLink solves all of them, built for India from day one.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f, i) => (
            <div key={i} className="p-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--background)] hover:border-[var(--accent)] transition-all duration-200 group">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-[var(--radius-sm)] flex items-center justify-center" style={{ background: `${f.color}20`, color: f.color }}>
                  {f.icon}
                </div>
                <Badge variant={f.tag === "Exclusive" ? "purple" : f.tag === "Pro" ? "info" : "default"} className="text-[10px]">
                  {f.tag}
                </Badge>
              </div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1.5">{f.title}</h3>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Competitor table ─────────────────────────────────────────────────────────
function CompetitorSection() {
  const rows = [
    { feature: "Comment-to-DM automation", dl: true, mc: true, ld: true, sp: "partial" },
    { feature: "AI DM follow-up", dl: true, mc: false, ld: false, sp: false },
    { feature: "Smart link-in-bio", dl: true, mc: "partial", ld: false, sp: true },
    { feature: "Email/phone lead capture", dl: true, mc: "partial", ld: false, sp: false },
    { feature: "WhatsApp broadcast sync", dl: true, mc: false, ld: false, sp: false },
    { feature: "Per-post UTM analytics", dl: true, mc: "partial", ld: false, sp: false },
    { feature: "Brand campaign PDF report", dl: true, mc: false, ld: false, sp: false },
    { feature: "UPI / Razorpay checkout", dl: true, mc: false, ld: false, sp: true },
    { feature: "Hindi/Tamil/Telugu UI", dl: true, mc: false, ld: false, sp: false },
    { feature: "INR pricing", dl: true, mc: false, ld: false, sp: true },
    { feature: "Story link gatekeeping", dl: true, mc: false, ld: false, sp: false },
  ];

  const renderCell = (val: boolean | string) => {
    if (val === true) return <Check size={15} className="text-[var(--green)] mx-auto" />;
    if (val === false) return <X size={15} className="text-[var(--text-muted)] mx-auto" />;
    return <span className="text-[11px] text-[var(--yellow)] mx-auto block text-center">Partial</span>;
  };

  return (
    <section id="competitors" className="py-20 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <Badge variant="default" className="mb-3">vs Competitors</Badge>
          <h2 className="text-[32px] sm:text-[40px] font-extrabold text-[var(--text-primary)] mb-3 tracking-tight">
            Why DripLink wins
          </h2>
          <p className="text-[16px] text-[var(--text-secondary)] max-w-xl mx-auto">
            ManyChat charges ₹1,300+/month and doesn&apos;t support UPI, Hindi, or AI DMs. We do all of it at ₹599.
          </p>
        </div>

        <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border)]">
          <table className="w-full text-[13px] min-w-[600px]">
            <thead>
              <tr className="bg-[var(--surface)] border-b border-[var(--border)]">
                <th className="text-left px-5 py-3.5 text-[var(--text-muted)] font-medium">Feature</th>
                <th className="px-4 py-3.5 text-center">
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[var(--accent)] font-bold text-[14px]">DripLink</span>
                    <span className="text-[11px] text-[var(--text-muted)]">₹599/mo</span>
                  </div>
                </th>
                <th className="px-4 py-3.5 text-center text-[var(--text-secondary)] font-medium">
                  <div>ManyChat<br /><span className="text-[11px] text-[var(--text-muted)]">₹1,300/mo</span></div>
                </th>
                <th className="px-4 py-3.5 text-center text-[var(--text-secondary)] font-medium">
                  <div>LinkDM<br /><span className="text-[11px] text-[var(--text-muted)]">₹1,580/mo</span></div>
                </th>
                <th className="px-4 py-3.5 text-center text-[var(--text-secondary)] font-medium">
                  <div>SuperProfile<br /><span className="text-[11px] text-[var(--text-muted)]">₹499/mo</span></div>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className={`border-b border-[var(--border-subtle)] ${i % 2 === 0 ? "bg-[var(--surface)]" : "bg-[var(--background)]"}`}>
                  <td className="px-5 py-3 text-[var(--text-secondary)]">{row.feature}</td>
                  <td className="px-4 py-3 bg-[var(--accent-dim)]">{renderCell(row.dl)}</td>
                  <td className="px-4 py-3">{renderCell(row.mc)}</td>
                  <td className="px-4 py-3">{renderCell(row.ld)}</td>
                  <td className="px-4 py-3">{renderCell(row.sp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

// ─── CTA ──────────────────────────────────────────────────────────────────────
function CTASection() {
  return (
    <section className="py-20 px-4">
      <div className="max-w-3xl mx-auto text-center">
        <div className="relative inline-block mb-6">
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] blur-3xl opacity-20 rounded-full" />
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center mx-auto">
            <Sparkles size={28} className="text-white" />
          </div>
        </div>
        <h2 className="text-[32px] sm:text-[44px] font-extrabold text-[var(--text-primary)] mb-4 tracking-tight">
          Your followers deserve a better DM.
        </h2>
        <p className="text-[17px] text-[var(--text-secondary)] mb-8 max-w-xl mx-auto">
          Start free in 2 minutes. No credit card. No Instagram ban risk. No setup fees. Just growth.
        </p>
        <Link href="/login?mode=signup">
          <Button size="lg" icon={<ArrowRight size={16} />} className="animate-pulse-glow">
            Start free — set up in 5 minutes
          </Button>
        </Link>
        <p className="text-[12px] text-[var(--text-muted)] mt-4">
          Free forever · No card needed · 500 DMs/month on free plan
        </p>
      </div>
    </section>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────
const footerColumns = [
  {
    title: "Product",
    links: [
      { label: "AutoDM engine", href: "/features/autodm" },
      { label: "AI DM concierge", href: "/features/ai-dm" },
      { label: "Link-in-bio", href: "/features/link-in-bio" },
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

function Footer() {
  return (
    <footer className="border-t border-[var(--border)] pt-12 pb-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Top: logo + columns */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8 mb-12">
          {/* Brand column */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link href="/" className="flex items-center gap-2.5 mb-3">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
                <Sparkles size={14} className="text-white" />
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
            <div key={col.title}>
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
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="border-t border-[var(--border)] pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[var(--text-muted)]">
          <p>© 2026 DripLink Technologies Pvt. Ltd.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <Shield size={11} className="text-[var(--green)]" />
              Official Meta Tech Partner
            </span>
            <span className="flex items-center gap-1.5">
              <Globe size={11} className="text-[var(--accent)]" />
              UPI · Razorpay · INR
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function LandingPage() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const ref = searchParams.get("ref");
    if (ref) localStorage.setItem("driplink_ref", ref.toUpperCase());
  }, [searchParams]);
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <Navbar />
      <Hero />
      <FlowSection />
      <FeaturesGrid />
      <CompetitorSection />
      <PricingSection />
      <CTASection />
      <Footer />
    </div>
  );
}