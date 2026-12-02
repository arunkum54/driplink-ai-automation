"use client";
import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence, useAnimation } from "framer-motion";
import { CheckCircle2 } from "lucide-react";

interface IgConnectSuccessAnimationProps {
  show: boolean;
  handle: string;
}

// ── Instagram gradient icon ──────────────────────────────────────────────────
function IgIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none">
      <defs>
        <radialGradient id="ig-grad-1" cx="30%" cy="107%" r="120%">
          <stop offset="0%" stopColor="#fdf497" />
          <stop offset="5%" stopColor="#fdf497" />
          <stop offset="45%" stopColor="#fd5949" />
          <stop offset="60%" stopColor="#d6249f" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="56" height="56" rx="14" fill="url(#ig-grad-1)" />
      {/* Camera body outline */}
      <rect x="14" y="14" width="28" height="28" rx="7" fill="none" stroke="white" strokeWidth="2.5" />
      {/* Lens */}
      <circle cx="28" cy="28" r="7" fill="none" stroke="white" strokeWidth="2.5" />
      {/* Dot */}
      <circle cx="37.5" cy="18.5" r="2" fill="white" />
    </svg>
  );
}

// ── Particle — a single confetti/spark piece ─────────────────────────────────
function Particle({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const angle = (index / total) * 360;
  const distance = 80 + Math.random() * 60;
  const rad = (angle * Math.PI) / 180;
  const x = Math.cos(rad) * distance;
  const y = Math.sin(rad) * distance;
  const size = 4 + Math.random() * 5;
  const delay = Math.random() * 0.15;

  const colors = [
    "#fdf497", "#fd5949", "#d6249f", "#285AEB",
    "#22D07A", "#7C5CFC", "#FF4D8F", "#FBBF24",
  ];
  const color = colors[index % colors.length];

  const isSquare = index % 3 === 0;

  return (
    <motion.div
      style={{
        position: "absolute",
        width: size,
        height: isSquare ? size : size * 0.5,
        borderRadius: isSquare ? 2 : size,
        background: color,
        top: "50%",
        left: "50%",
        marginTop: -size / 2,
        marginLeft: -size / 2,
      }}
      initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
      animate={{
        x,
        y,
        opacity: [1, 1, 0],
        scale: [1, 1.2, 0.4],
        rotate: angle + 180,
      }}
      transition={{
        duration: 0.9,
        delay,
        ease: [0.2, 0.8, 0.4, 1],
      }}
    />
  );
}

// ── Ripple ring ──────────────────────────────────────────────────────────────
function RippleRing({ delay, color }: { delay: number; color: string }) {
  return (
    <motion.div
      style={{
        position: "absolute",
        inset: -20,
        borderRadius: "50%",
        border: `1.5px solid ${color}`,
        opacity: 0,
      }}
      animate={{ opacity: [0, 0.6, 0], scale: [0.7, 1.4] }}
      transition={{ duration: 0.8, delay, ease: "easeOut" }}
    />
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export function IgConnectSuccessAnimation({
  show,
  handle,
}: IgConnectSuccessAnimationProps) {
  const PARTICLES = 20;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="ig-success-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9998,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(10, 10, 15, 0.88)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
          }}
        >

          {/* ── Card ── */}
          <motion.div
            initial={{ scale: 0.75, y: 32, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.85, y: 16, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 26, delay: 0.05 }}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "48px 56px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 24,
              minWidth: 320,
              textAlign: "center",
              overflow: "visible",
            }}
          >
            {/* Ambient glow behind card */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              style={{
                position: "absolute",
                inset: -1,
                borderRadius: 24,
                background:
                  "linear-gradient(135deg, rgba(253,84,73,0.15), rgba(214,36,159,0.12), rgba(40,90,235,0.1))",
                zIndex: -1,
                filter: "blur(20px)",
              }}
            />

            {/* ── Icon cluster ── */}
            <div style={{ position: "relative", width: 80, height: 80, marginBottom: 28 }}>

              {/* Ripple rings behind icon */}
              <RippleRing delay={0.2} color="#fd5949" />
              <RippleRing delay={0.45} color="#d6249f" />
              <RippleRing delay={0.7} color="#285AEB" />

              {/* Particles burst */}
              {Array.from({ length: PARTICLES }).map((_, i) => (
                <Particle key={i} index={i} total={PARTICLES} />
              ))}

              {/* IG icon — bounces in */}
              <motion.div
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 400,
                  damping: 20,
                  delay: 0.1,
                }}
                style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <IgIcon size={80} />
              </motion.div>

              {/* Green checkmark badge — snaps in after icon */}
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 500,
                  damping: 22,
                  delay: 0.45,
                }}
                style={{
                  position: "absolute",
                  bottom: -6,
                  right: -6,
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "var(--surface)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "2px solid var(--surface)",
                }}
              >
                <CheckCircle2
                  size={28}
                  style={{ color: "var(--green)" }}
                  strokeWidth={2}
                />
              </motion.div>
            </div>

            {/* ── Text ── */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.35 }}
            >
              <p
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  marginBottom: 8,
                  letterSpacing: "-0.3px",
                }}
              >
                Instagram connected!
              </p>

              {/* Handle pill */}
              {handle && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5, type: "spring", stiffness: 400, damping: 24 }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 14px",
                    borderRadius: 99,
                    background:
                      "linear-gradient(135deg, rgba(253,84,73,0.15), rgba(214,36,159,0.15), rgba(40,90,235,0.12))",
                    border: "1px solid rgba(214,36,159,0.25)",
                    marginBottom: 12,
                  }}
                >
                  <span style={{ fontSize: 13, color: "#e06090", fontWeight: 600 }}>
                    @{handle.replace("@", "")}
                  </span>
                </motion.div>
              )}

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                style={{
                  fontSize: 13,
                  color: "var(--text-muted)",
                  lineHeight: 1.6,
                  maxWidth: 260,
                }}
              >
                AutoDM, lead capture, and analytics are now live for this account.
              </motion.p>
            </motion.div>

            {/* ── Animated progress bar (just cosmetic, plays once) ── */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              style={{
                width: "100%",
                marginTop: 28,
                height: 3,
                borderRadius: 99,
                background: "var(--surface-2)",
                overflow: "hidden",
              }}
            >
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 1.4, delay: 0.75, ease: [0.4, 0, 0.2, 1] }}
                style={{
                  height: "100%",
                  borderRadius: 99,
                  background:
                    "linear-gradient(90deg, #fd5949, #d6249f, #285AEB)",
                }}
              />
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                marginTop: 10,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              Refreshing your dashboard...
            </motion.p>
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
            <div
              style={{
                width: 22,
                height: 22,
                borderRadius: 6,
                background: "linear-gradient(135deg, #7C5CFC, #FF4D8F)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
              }}
            >
              ✦
            </div>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#F0F0F8",
                letterSpacing: "0.05em",
              }}
            >
              DripLink
            </span>
          </motion.div>

        </motion.div>
      )}
    </AnimatePresence>
  );
}