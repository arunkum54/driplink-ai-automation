"use client";
import React from "react";
import { Sparkles, Zap, Bot, BarChart3, Check, TrendingUp } from "lucide-react";

const highlights = [
  {
    icon: Zap,
    title: "AutoDM Engine",
    text: "Keyword triggers on any post or Reel — 800 followers comment 'LINK', 800 DMs sent automatically.",
    color: "var(--accent)",
  },
  {
    icon: Bot,
    title: "AI DM Concierge",
    text: "Followers reply with questions — your AI, trained on your FAQ, answers every one. In Hindi or English.",
    color: "var(--pink)",
  },
  {
    icon: BarChart3,
    title: "Per-post Analytics",
    text: "See exactly which Reel drove 1,240 DMs → 340 clicks → 120 leads. Auto-generate brand PDF reports.",
    color: "var(--green)",
  },
  {
    icon: TrendingUp,
    title: "Smart Link-in-Bio",
    text: "Gate links behind email/phone capture. Audience data syncs to WhatsApp broadcast lists automatically.",
    color: "var(--yellow)",
  },
];

const stats = [
  { label: "Indian creators", value: "200+" },
  { label: "DMs sent", value: "1.2M+" },
  { label: "Leads captured", value: "84K+" },
];

export function AuthSidePanel() {
  return (
    /*
     * hidden on mobile/tablet, fixed half-width column on desktop.
     * w-1/2 ensures the form side always gets the other 50%.
     */
    <div className="relative hidden lg:flex flex-col justify-between lg:w-1/2 h-full min-h-screen p-12 xl:p-16 overflow-hidden bg-[var(--surface)] border-r border-[var(--border)]">
      {/* Ambient background glows */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -right-32 w-[500px] h-[500px] rounded-full bg-[var(--accent)] opacity-[0.08] blur-[130px]" />
        <div className="absolute -bottom-32 -left-32 w-[400px] h-[400px] rounded-full bg-[var(--pink)] opacity-[0.06] blur-[110px]" />
        {/* Subtle grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`,
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* Top — logo + tagline */}
      <div className="relative">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
            <Sparkles size={17} className="text-white" />
          </div>
          <span className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">DripLink</span>
        </div>
        <p className="text-[13px] text-[var(--text-muted)]">Instagram Growth OS · Built for India 🇮🇳</p>
      </div>

      {/* Middle — headline + feature highlights */}
      <div className="relative flex-1 flex flex-col justify-center py-10">
        <h2 className="text-[28px] xl:text-[32px] font-extrabold leading-[1.15] text-[var(--text-primary)] mb-8 tracking-tight">
          Turn every comment into a lead — automatically.
        </h2>

        <div className="space-y-5">
          {highlights.map((h, i) => {
            const Icon = h.icon;
            return (
              <div key={i} className="flex items-start gap-4">
                <div
                  className="w-9 h-9 rounded-[var(--radius-sm)] flex items-center justify-center flex-shrink-0"
                  style={{ background: `${h.color}20`, color: h.color }}
                >
                  <Icon size={16} />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-0.5">{h.title}</p>
                  <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">{h.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom — stats + trust signals */}
      <div className="relative space-y-4">
        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] p-3 text-center">
              <p className="text-[17px] font-bold text-[var(--text-primary)]">{s.value}</p>
              <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Trust badges */}
        <div className="flex items-center gap-4 text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <Check size={12} className="text-[var(--green)]" />
            Official Meta Tech Partner
          </div>
          <div className="flex items-center gap-1.5">
            <Check size={12} className="text-[var(--green)]" />
            UPI + Razorpay native
          </div>
        </div>
      </div>
    </div>
  );
}
