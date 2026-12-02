"use client";
import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Radio } from "lucide-react";

interface AutomationLiveAnimationProps {
  show: boolean;
  keyword: string;
  onDone: () => void;
}

// ── Signal arc — one outward broadcast wave ──────────────────────────────────
function SignalArc({ delay, size }: { delay: number; size: number }) {
  return (
    <motion.div
      style={{
        position: "absolute",
        top: "50%",
        left: "50%",
        width: size,
        height: size,
        marginTop: -size / 2,
        marginLeft: -size / 2,
        borderRadius: "50%",
        border: "1.5px solid var(--accent)",
        opacity: 0,
        pointerEvents: "none",
      }}
      animate={{
        opacity: [0, 0.7, 0],
        scale: [0.5, 1.3],
      }}
      transition={{
        duration: 1.0,
        delay,
        ease: "easeOut",
        repeat: 2,
        repeatDelay: 0.1,
      }}
    />
  );
}

// ── DM pill — a little "DM sent" tag that flies upward ──────────────────────
function DmPill({ delay, x }: { delay: number; x: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 0, x, scale: 0.7 }}
      animate={{ opacity: [0, 1, 1, 0], y: -70, scale: 1 }}
      transition={{ duration: 1.1, delay, ease: [0.2, 0.8, 0.4, 1] }}
      style={{
        position: "absolute",
        bottom: "calc(100% + 8px)",
        left: "50%",
        marginLeft: x - 28,
        display: "flex",
        alignItems: "center",
        gap: 4,
        padding: "3px 10px",
        borderRadius: 99,
        background: "var(--accent-dim)",
        border: "1px solid var(--accent-glow)",
        whiteSpace: "nowrap",
        pointerEvents: "none",
      }}
    >
      <Zap size={10} style={{ color: "var(--accent)" }} />
      <span style={{ fontSize: 11, fontWeight: 600, color: "var(--accent-hover)" }}>
        DM sent
      </span>
    </motion.div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export function AutomationLiveAnimation({
  show,
  keyword,
  onDone,
}: AutomationLiveAnimationProps) {

  // Auto-dismiss after animation completes
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(onDone, 2800);
    return () => clearTimeout(t);
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="automation-live"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9998,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(10, 10, 15, 0.85)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
        >

          {/* ── Card ── */}
          <motion.div
            initial={{ scale: 0.8, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.88, y: 12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 26, delay: 0.05 }}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "44px 52px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 24,
              minWidth: 300,
              textAlign: "center",
              overflow: "visible",
            }}
          >

            {/* Purple ambient glow */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0.6] }}
              transition={{ delay: 0.2, duration: 0.8 }}
              style={{
                position: "absolute",
                inset: -1,
                borderRadius: 24,
                background: "radial-gradient(ellipse at center, rgba(124,92,252,0.18) 0%, transparent 70%)",
                zIndex: -1,
                filter: "blur(18px)",
              }}
            />

            {/* ── Icon cluster ── */}
            <div style={{ position: "relative", width: 72, height: 72, marginBottom: 28 }}>

              {/* Signal arcs rippling outward */}
              <SignalArc delay={0.15} size={72} />
              <SignalArc delay={0.35} size={108} />
              <SignalArc delay={0.55} size={148} />

              {/* DM pills flying up */}
              <DmPill delay={0.5}  x={-30} />
              <DmPill delay={0.75} x={0} />
              <DmPill delay={1.0}  x={30} />

              {/* Central icon */}
              <motion.div
                initial={{ scale: 0, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.1 }}
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 72,
                  height: 72,
                  borderRadius: "50%",
                  background: "var(--accent-dim)",
                  border: "1.5px solid var(--accent-glow)",
                }}
              >
                <Radio size={30} style={{ color: "var(--accent)" }} />
              </motion.div>

              {/* LIVE badge — snaps on */}
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 22, delay: 0.4 }}
                style={{
                  position: "absolute",
                  top: -6,
                  right: -10,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "2px 8px",
                  borderRadius: 99,
                  background: "#22D07A",
                  border: "2px solid var(--surface)",
                }}
              >
                {/* Blinking dot */}
                <motion.div
                  animate={{ opacity: [1, 0, 1] }}
                  transition={{ repeat: Infinity, duration: 0.9 }}
                  style={{ width: 5, height: 5, borderRadius: "50%", background: "white" }}
                />
                <span style={{ fontSize: 10, fontWeight: 800, color: "white", letterSpacing: "0.06em" }}>
                  LIVE
                </span>
              </motion.div>
            </div>

            {/* ── Text ── */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.3 }}
            >
              <p style={{
                fontSize: 20,
                fontWeight: 700,
                color: "var(--text-primary)",
                marginBottom: 8,
                letterSpacing: "-0.3px",
              }}>
                Automation is live!
              </p>

              {/* Keyword pill */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.45, type: "spring", stiffness: 400, damping: 24 }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 14px",
                  borderRadius: 99,
                  background: "var(--accent-dim)",
                  border: "1px solid var(--accent-glow)",
                  marginBottom: 12,
                }}
              >
                <Zap size={12} style={{ color: "var(--accent)" }} />
                <code style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "var(--accent-hover)",
                  fontFamily: "monospace",
                }}>
                  {keyword}
                </code>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                style={{
                  fontSize: 13,
                  color: "var(--text-muted)",
                  lineHeight: 1.6,
                  maxWidth: 240,
                }}
              >
                Anyone who comments this keyword will get your DM automatically.
              </motion.p>
            </motion.div>

            {/* ── Signal strength bars (cosmetic) ── */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 4,
                marginTop: 24,
              }}
            >
              {[12, 18, 24, 30, 24].map((h, i) => (
                <motion.div
                  key={i}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{
                    delay: 0.75 + i * 0.08,
                    type: "spring",
                    stiffness: 400,
                    damping: 20,
                  }}
                  style={{
                    width: 6,
                    height: h,
                    borderRadius: 3,
                    background: i < 4 ? "var(--accent)" : "var(--surface-3)",
                    transformOrigin: "bottom",
                  }}
                />
              ))}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.1 }}
                style={{
                  fontSize: 11,
                  color: "var(--accent-hover)",
                  fontWeight: 600,
                  marginLeft: 8,
                  letterSpacing: "0.05em",
                }}
              >
                Signal strong
              </motion.p>
            </motion.div>

          </motion.div>

          {/* DripLink watermark */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.35 }}
            transition={{ delay: 0.6 }}
            style={{
              position: "absolute",
              bottom: 24,
              display: "flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            <div style={{
              width: 22, height: 22, borderRadius: 6,
              background: "linear-gradient(135deg, #7C5CFC, #FF4D8F)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 11,
            }}>
              ✦
            </div>
            <span style={{
              fontSize: 12, fontWeight: 700,
              color: "#F0F0F8", letterSpacing: "0.05em",
            }}>
              DripLink
            </span>
          </motion.div>

        </motion.div>
      )}
    </AnimatePresence>
  );
}