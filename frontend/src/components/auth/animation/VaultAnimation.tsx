"use client";
import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence, useAnimation } from "framer-motion";

export type VaultState = "idle" | "processing" | "success" | "closing";

interface VaultAnimationProps {
  state: VaultState;
  mode: "signin" | "signup";
}

// Bolt component — the 4 locking bolts on the vault door
function Bolt({ x, y, angle, state }: { x: number; y: number; angle: number; state: VaultState }) {
  const retracted = state === "success";
  const spinning = state === "processing";

  return (
    <motion.g
      style={{ transformOrigin: `${x}px ${y}px` }}
      animate={spinning ? { rotate: [0, 360] } : { rotate: 0 }}
      transition={spinning ? { repeat: Infinity, duration: 1.2, ease: "linear" } : { duration: 0.3 }}
    >
      {/* Bolt track */}
      <motion.rect
        x={x - 22}
        y={y - 5}
        width={44}
        height={10}
        rx={5}
        fill="#1A1A24"
        stroke="#2A2A38"
        strokeWidth={1}
        style={{ transformOrigin: `${x}px ${y}px`, rotate: `${angle}deg` }}
      />
      {/* Bolt pin */}
      <motion.rect
        x={x - 22}
        y={y - 4}
        width={20}
        height={8}
        rx={4}
        fill={state === "success" ? "#22D07A" : state === "processing" ? "#7C5CFC" : "#55556A"}
        style={{ transformOrigin: `${x}px ${y}px`, rotate: `${angle}deg` }}
        animate={retracted
          ? { x: 18, opacity: 0.6 }
          : state === "processing"
          ? { x: [0, 4, 0], opacity: 1 }
          : { x: 0, opacity: 1 }}
        transition={retracted
          ? { duration: 0.5, ease: [0.4, 0, 0.2, 1] }
          : state === "processing"
          ? { repeat: Infinity, duration: 0.6, ease: "easeInOut" }
          : { duration: 0.4 }}
      />
    </motion.g>
  );
}

// Dial / combination wheel on vault door
function Dial({ state }: { state: VaultState }) {
  const spinning = state === "processing";
  const done = state === "success";

  return (
    <motion.g style={{ transformOrigin: "160px 160px" }}
      animate={spinning ? { rotate: [0, -720] } : done ? { rotate: -810 } : { rotate: 0 }}
      transition={spinning
        ? { repeat: Infinity, duration: 2, ease: "linear" }
        : done
        ? { duration: 0.8, ease: [0.4, 0, 0.2, 1] }
        : { duration: 0.5 }}
    >
      {/* Outer ring */}
      <circle cx={160} cy={160} r={46} fill="#111118" stroke="#2A2A38" strokeWidth={2} />
      {/* Inner ring */}
      <circle cx={160} cy={160} r={34} fill="#1A1A24" stroke="#2A2A38" strokeWidth={1.5} />
      {/* Tick marks */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        const r1 = 36, r2 = 43;
        return (
          <line
            key={i}
            x1={160 + r1 * Math.sin(a)}
            y1={160 - r1 * Math.cos(a)}
            x2={160 + r2 * Math.sin(a)}
            y2={160 - r2 * Math.cos(a)}
            stroke={i % 3 === 0 ? "#7C5CFC" : "#2A2A38"}
            strokeWidth={i % 3 === 0 ? 2 : 1}
          />
        );
      })}
      {/* Center bolt */}
      <circle cx={160} cy={160} r={10} fill="#22222E" stroke="#2A2A38" strokeWidth={1.5} />
      <circle cx={160} cy={160} r={4}
        fill={done ? "#22D07A" : state === "processing" ? "#7C5CFC" : "#55556A"}
      />
      {/* Pointer notch */}
      <motion.circle
        cx={160}
        cy={120}
        r={5}
        fill={state === "processing" ? "#7C5CFC" : done ? "#22D07A" : "#2A2A38"}
        animate={state === "processing" ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
        transition={{ repeat: Infinity, duration: 0.8 }}
      />
    </motion.g>
  );
}

// Handle on vault door
function Handle({ state }: { state: VaultState }) {
  const turning = state === "success";
  return (
    <motion.g
      style={{ transformOrigin: "160px 215px" }}
      animate={turning ? { rotate: [0, -90, -90] } : { rotate: 0 }}
      transition={turning ? { duration: 0.7, delay: 0.4, ease: [0.4, 0, 0.2, 1] } : { duration: 0.4 }}
    >
      <rect x={136} y={208} width={48} height={14} rx={7}
        fill="#22222E" stroke="#2A2A38" strokeWidth={1.5} />
      <circle cx={148} cy={215} r={6} fill="#1A1A24" stroke="#2A2A38" strokeWidth={1.5} />
      <circle cx={172} cy={215} r={6} fill="#1A1A24" stroke="#2A2A38" strokeWidth={1.5} />
    </motion.g>
  );
}

export function VaultAnimation({ state, mode }: VaultAnimationProps) {
  // Door swing open (signin success) or close (signup)
  const doorOpen = state === "success" && mode === "signin";
  const doorClose = state === "closing" || mode === "signup";

  // Glow color
  const glowColor = state === "success"
    ? "#22D07A"
    : state === "processing"
    ? "#7C5CFC"
    : "#2A2A38";

  return (
    <div className="relative flex items-center justify-center select-none" style={{ width: 320, height: 320 }}>
      {/* Ambient glow behind vault */}
      <motion.div
        className="absolute inset-0 rounded-full pointer-events-none"
        animate={{
          boxShadow: state === "success"
            ? "0 0 80px 24px #22D07A33"
            : state === "processing"
            ? "0 0 60px 16px #7C5CFC44"
            : "0 0 0px 0px transparent",
        }}
        transition={{ duration: 0.6 }}
        style={{ borderRadius: "50%" }}
      />

      <svg width={320} height={320} viewBox="0 0 320 320" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="vaultGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={glowColor} stopOpacity="0.15" />
            <stop offset="100%" stopColor={glowColor} stopOpacity="0" />
          </radialGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* Vault wall / frame */}
        <rect x={30} y={30} width={260} height={260} rx={20}
          fill="#0E0E16" stroke="#2A2A38" strokeWidth={3} />
        {/* Inner frame bevel */}
        <rect x={40} y={40} width={240} height={240} rx={14}
          fill="none" stroke="#1A1A24" strokeWidth={2} />

        {/* Glow overlay */}
        <rect x={30} y={30} width={260} height={260} rx={20} fill="url(#vaultGlow)" />

        {/* ── DOOR GROUP — swings open/close on success ── */}
        <motion.g
          style={{ transformOrigin: "30px 160px" }}
          animate={doorOpen
            ? { rotateY: -110, opacity: 0.3 }
            : { rotateY: 0, opacity: 1 }}
          transition={doorOpen
            ? { duration: 0.9, delay: 0.5, ease: [0.4, 0, 0.2, 1] }
            : { duration: 0.5 }}
        >
          {/* Door face */}
          <rect x={48} y={48} width={224} height={224} rx={12}
            fill="#111118" stroke="#2A2A38" strokeWidth={2} />

          {/* Door edge depth lines */}
          <rect x={52} y={52} width={216} height={216} rx={10}
            fill="none" stroke="#1A1A24" strokeWidth={1.5} />

          {/* Dial */}
          <Dial state={state} />

          {/* 4 Bolts: top, right, bottom, left */}
          <Bolt x={160} y={72}  angle={0}   state={state} />
          <Bolt x={248} y={160} angle={90}  state={state} />
          <Bolt x={160} y={248} angle={0}   state={state} />
          <Bolt x={72}  y={160} angle={90}  state={state} />

          {/* Handle */}
          <Handle state={state} />

          {/* Status indicator top-right of door */}
          <motion.circle
            cx={228} cy={80} r={8}
            fill={state === "success" ? "#22D07A" : state === "processing" ? "#7C5CFC" : "#22222E"}
            stroke={state === "success" ? "#22D07A44" : state === "processing" ? "#7C5CFC44" : "#2A2A38"}
            strokeWidth={3}
            animate={state === "processing"
              ? { opacity: [1, 0.3, 1], r: [8, 10, 8] }
              : state === "success"
              ? { r: [8, 11, 8] }
              : { opacity: 1 }}
            transition={{ repeat: state === "processing" ? Infinity : 0, duration: 0.7 }}
          />
        </motion.g>

        {/* ── VAULT INTERIOR — revealed when door opens ── */}
        <AnimatePresence>
          {doorOpen && (
            <motion.g
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            >
              {/* Interior glow */}
              <rect x={48} y={48} width={224} height={224} rx={12}
                fill="#22D07A08" />
              {/* Shelves */}
              <rect x={80} y={120} width={100} height={6} rx={3} fill="#22D07A30" />
              <rect x={80} y={160} width={80}  height={6} rx={3} fill="#22D07A20" />
              <rect x={80} y={200} width={120} height={6} rx={3} fill="#22D07A18" />
              {/* Checkmark */}
              <motion.path
                d="M140 158 L155 175 L185 145"
                stroke="#22D07A"
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 1, duration: 0.5, ease: "easeOut" }}
              />
            </motion.g>
          )}
        </AnimatePresence>
      </svg>

      {/* State label */}
      <motion.div
        className="absolute bottom-2 left-0 right-0 text-center"
        key={state}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <span style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: state === "success" ? "#22D07A"
            : state === "processing" ? "#7C5CFC"
            : "#55556A",
        }}>
          {state === "idle" ? "🔒 VAULT LOCKED"
            : state === "processing" ? "⚙ AUTHENTICATING..."
            : state === "success" ? "🔓 ACCESS GRANTED"
            : "🔒 SECURING..."}
        </span>
      </motion.div>
    </div>
  );
}