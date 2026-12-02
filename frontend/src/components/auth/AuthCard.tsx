"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GoogleIcon } from "./GoogleIcon";
import { useAuthStore } from "@/lib/auth-store";
import { api } from "@/lib/api";
import { VaultAnimation } from "./animation/VaultAnimation";
import type { VaultState } from "./animation/VaultAnimation";

type Mode = "signin" | "signup" | "2fa";

const spring = { type: "spring" as const, stiffness: 380, damping: 32 };

export function AuthCard() {
  const searchParams = useSearchParams();
  const redirectedFrom = searchParams.get("redirectedFrom");
  const modeParam = searchParams.get("mode");

  const [mode, setMode] = useState<Mode>(
    modeParam === "signup" ? "signup" : modeParam === "2fa" ? "2fa" : "signin"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [twoFACode, setTwoFACode] = useState("");
  const [twoFAError, setTwoFAError] = useState<string | null>(null);

  // ── Vault state ──────────────────────────────────────────────────────────
  const [showVault, setShowVault] = useState(false);
  const [vaultState, setVaultState] = useState<VaultState>("idle");
  const [vaultMode, setVaultMode] = useState<"signin" | "signup">("signin");
  // ─────────────────────────────────────────────────────────────────────────

  const { signInWithPassword, signUpWithPassword, signInWithGoogle, error, clearError } =
    useAuthStore();

  const switchMode = (next: Mode) => {
    clearError();
    setSuccessMessage(null);
    setMode(next);
  };

  // ── Vault helpers ────────────────────────────────────────────────────────
  const openVault = () => {
    setVaultMode("signin");
    setVaultState("idle");
    setShowVault(true);
    setTimeout(() => setVaultState("processing"), 400);
  };

  const closeVault = () => {
    setVaultMode("signup");
    setVaultState("idle");
    setShowVault(true);
    setTimeout(() => setVaultState("processing"), 400);
  };

  const dismissVault = (success: boolean) => {
    if (success) {
      setVaultState("success");
    } else {
      setTimeout(() => setShowVault(false), 600);
    }
  };

  useEffect(() => {
    if (vaultState === "success" && vaultMode === "signin") {
      setTimeout(() => {
        window.location.href = redirectedFrom ?? "/dashboard";
      }, 1600);
    }
    if (vaultState === "success" && vaultMode === "signup") {
      setTimeout(() => {
        setShowVault(false);
        setSuccessMessage(
          "Account created! Check your inbox to confirm your email, then sign in."
        );
        setMode("signin");
      }, 1400);
    }
  }, [vaultState]);
  // ─────────────────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setSuccessMessage(null);
    setLoading(true);

    if (mode === "signin") {
      openVault();
      const { error: err } = await signInWithPassword(email, password);
      setLoading(false);
      if (!err) {
        // Check if this user has 2FA enabled before going to dashboard
        const { data: statusData } = await api.twoFAStatus();
        if (statusData?.enabled) {
          setShowVault(false);
          setMode("2fa"); // Show the 2FA challenge screen
        } else {
          dismissVault(true);
        }
      } else {
        dismissVault(false);
      }
    } else {
      closeVault();
      const { error: err } = await signUpWithPassword(email, password, name);
      setLoading(false);
      if (!err) {
        // Attribute referral — fully automatic, no manual input needed
        const ref = localStorage.getItem("driplink_ref");
        if (ref) {
          await api.linkReferred(ref).catch(() => {});
          localStorage.removeItem("driplink_ref");
        }
        dismissVault(true);
      } else {
        dismissVault(false);
      }
    }
  };

  const handleGoogle = async () => {
    clearError();
    setGoogleLoading(true);
    openVault();
    await signInWithGoogle();
    // Browser redirects to Google — loading state intentionally stays true.
  };

  const handle2FAVerify = async () => {
    if (twoFACode.length !== 6) return;
    setLoading(true);
    setTwoFAError(null);
    const { error: err } = await api.verify2FA(twoFACode);
    setLoading(false);
    if (err) {
      setTwoFAError("Invalid code. Please try again.");
      setTwoFACode("");
    } else {
      openVault();
      setTimeout(() => dismissVault(true), 400);
    }
  };

  // ── 2FA challenge screen ─────────────────────────────────────────────────
  if (mode === "2fa") {
    return (
      <div className="w-full max-w-[400px]">
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
            <Sparkles size={17} className="text-white" />
          </div>
          <span className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">DripLink</span>
        </div>

        <h1 className="text-[22px] font-bold text-[var(--text-primary)] mb-1.5">Two-factor check</h1>
        <p className="text-[13px] text-[var(--text-muted)] mb-6">
          Enter the 6-digit code from your authenticator app to continue.
        </p>

        {twoFAError && (
          <div className="flex items-start gap-2 px-3 py-2.5 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-[var(--radius-sm)] mb-4">
            <AlertCircle size={14} className="text-[var(--orange)] flex-shrink-0 mt-0.5" />
            <p className="text-[12px] text-[var(--orange)]">{twoFAError}</p>
          </div>
        )}

        <Input
          label="Authenticator code"
          placeholder="000000"
          maxLength={6}
          value={twoFACode}
          onChange={(e) => setTwoFACode(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />

        <Button
          fullWidth
          size="lg"
          loading={loading}
          onClick={handle2FAVerify}
          disabled={twoFACode.length !== 6}
          iconRight={!loading ? <ArrowRight size={15} /> : undefined}
          className="mt-4"
        >
          Verify &amp; continue
        </Button>

        <button
          onClick={() => { setMode("signin"); setTwoFACode(""); setTwoFAError(null); }}
          className="w-full text-center text-[12px] text-[var(--text-muted)] mt-4 hover:text-[var(--text-secondary)]"
        >
          Back to sign in
        </button>

        {/* Vault overlay for 2FA success */}
        <VaultOverlay show={showVault} vaultState={vaultState} mode={vaultMode} />
      </div>
    );
  }
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="w-full max-w-[400px]">
      {/* Logo */}
      <div className="flex items-center gap-2.5 mb-8">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
          <Sparkles size={17} className="text-white" />
        </div>
        <span className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">
          DripLink
        </span>
      </div>

      {/* Sign in / Create account pills */}
      <div className="relative flex bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] p-1 mb-7">
        <motion.div
          className="absolute top-1 bottom-1 w-[calc(50%-4px)] bg-[var(--surface-3)] rounded-[7px] shadow-sm"
          animate={{ left: mode === "signin" ? 4 : "calc(50% + 0px)" }}
          transition={spring}
        />
        {(["signin", "signup"] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => switchMode(m)}
            className={`relative z-10 flex-1 py-2 text-[13px] font-medium rounded-[7px] transition-colors ${
              mode === m ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
            }`}
          >
            {m === "signin" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      {/* Heading */}
      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.18 }}
        >
          <h1 className="text-[22px] font-bold text-[var(--text-primary)] mb-1.5">
            {mode === "signin" ? "Welcome back" : "Start growing for free"}
          </h1>
          <p className="text-[13px] text-[var(--text-muted)] mb-6">
            {mode === "signin"
              ? "Sign in to manage your AutoDM and bio page."
              : "500 DMs/month, free forever — upgrade anytime."}
          </p>
        </motion.div>
      </AnimatePresence>

      {/* Google */}
      <Button
        type="button"
        variant="secondary"
        fullWidth
        size="lg"
        loading={googleLoading}
        onClick={handleGoogle}
        icon={!googleLoading ? <GoogleIcon size={17} /> : undefined}
        className="mb-4"
      >
        Continue with Google
      </Button>

      {/* Divider */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex-1 h-px bg-[var(--border)]" />
        <span className="text-[11px] text-[var(--text-muted)] uppercase tracking-wider">or</span>
        <div className="flex-1 h-px bg-[var(--border)]" />
      </div>

      {/* Error / success */}
      <AnimatePresence>
        {error && (
          <motion.div
            key="error"
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            className="flex items-start gap-2 px-3 py-2.5 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-[var(--radius-sm)] overflow-hidden"
          >
            <AlertCircle size={14} className="text-[var(--orange)] flex-shrink-0 mt-0.5" />
            <p className="text-[12px] text-[var(--orange)]">{error}</p>
          </motion.div>
        )}
        {successMessage && (
          <motion.div
            key="success"
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            className="flex items-start gap-2 px-3 py-2.5 bg-[var(--green-dim)] border border-[var(--green)]30 rounded-[var(--radius-sm)] overflow-hidden"
          >
            <Sparkles size={14} className="text-[var(--green)] flex-shrink-0 mt-0.5" />
            <p className="text-[12px] text-[var(--green)]">{successMessage}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Name — signup only */}
        <AnimatePresence initial={false}>
          {mode === "signup" && (
            <motion.div
              key="name"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={spring}
              className="overflow-hidden"
            >
              <Input
                label="Full name"
                placeholder="Priya Sharma"
                icon={<User size={15} />}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required={mode === "signup"}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <Input
          label="Email"
          type="email"
          placeholder="you@example.com"
          icon={<Mail size={15} />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <div>
          <Input
            label="Password"
            type={showPassword ? "text" : "password"}
            placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
            icon={<Lock size={15} />}
            iconRight={
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((v) => !v)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={mode === "signup" ? 8 : undefined}
            required
          />
          {mode === "signin" && (
            <div className="flex justify-end mt-1.5">
              <Link
                href="/forgot-password"
                className="text-[12px] text-[var(--accent)] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          )}
        </div>

        <Button
          type="submit"
          fullWidth
          size="lg"
          loading={loading}
          iconRight={!loading ? <ArrowRight size={15} /> : undefined}
          className="mt-5"
        >
          {mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>

      <p className="text-[12px] text-[var(--text-muted)] text-center mt-6">
        {mode === "signin" ? (
          <>
            Don&apos;t have an account?{" "}
            <button
              onClick={() => switchMode("signup")}
              className="text-[var(--accent)] hover:underline font-medium"
            >
              Create one free
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button
              onClick={() => switchMode("signin")}
              className="text-[var(--accent)] hover:underline font-medium"
            >
              Sign in
            </button>
          </>
        )}
      </p>

      {mode === "signup" && (
        <p className="text-[11px] text-[var(--text-muted)] text-center mt-3 leading-relaxed">
          By creating an account you agree to DripLink&apos;s{" "}
          <a href="#" className="underline hover:text-[var(--text-secondary)]">Terms</a> and{" "}
          <a href="#" className="underline hover:text-[var(--text-secondary)]">Privacy Policy</a>.
        </p>
      )}

      {/* Vault overlay for signin / signup */}
      <VaultOverlay show={showVault} vaultState={vaultState} mode={vaultMode} />
    </div>
  );
}

// ── VaultOverlay ─────────────────────────────────────────────────────────────
function VaultOverlay({
  show,
  vaultState,
  mode,
}: {
  show: boolean;
  vaultState: VaultState;
  mode: "signin" | "signup";
}) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="vault-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(10, 10, 15, 0.92)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
        >
          {/* Pulse rings */}
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              style={{
                position: "absolute",
                width: 320 + i * 80,
                height: 320 + i * 80,
                borderRadius: "50%",
                border: `1px solid ${vaultState === "success" ? "#22D07A" : "#7C5CFC"}`,
                opacity: 0,
                pointerEvents: "none",
              }}
              animate={{ opacity: [0, 0.35, 0], scale: [0.85, 1.2, 1.5] }}
              transition={{
                repeat: vaultState === "processing" ? Infinity : 2,
                duration: vaultState === "success" ? 0.9 : 1.8,
                delay: i * (vaultState === "success" ? 0.2 : 0.5),
                ease: "easeOut",
              }}
            />
          ))}

          {/* Vault */}
          <motion.div
            initial={{ scale: 0.85, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.85, y: 20, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
          >
            <VaultAnimation state={vaultState} mode={mode} />
          </motion.div>

          {/* Status text */}
          <AnimatePresence mode="wait">
            <motion.p
              key={vaultState}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              style={{
                marginTop: 24,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.02em",
                color:
                  vaultState === "success"
                    ? "#22D07A"
                    : vaultState === "processing"
                    ? "#9B7EFF"
                    : "#55556A",
              }}
            >
              {vaultState === "idle"
                ? mode === "signin"
                  ? "Preparing vault..."
                  : "Sealing your vault..."
                : vaultState === "processing"
                ? mode === "signin"
                  ? "Verifying your credentials..."
                  : "Creating your account..."
                : vaultState === "success"
                ? mode === "signin"
                  ? "Access granted — entering dashboard"
                  : "Account sealed — check your email"
                : ""}
            </motion.p>
          </AnimatePresence>

          {/* Dot loader */}
          {vaultState === "processing" && (
            <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#7C5CFC",
                  }}
                  animate={{ opacity: [0.3, 1, 0.3], y: [0, -4, 0] }}
                  transition={{
                    repeat: Infinity,
                    duration: 0.8,
                    delay: i * 0.2,
                    ease: "easeInOut",
                  }}
                />
              ))}
            </div>
          )}

          {/* DripLink watermark */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            transition={{ delay: 0.5 }}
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
              }}
            >
              <Sparkles size={11} color="white" />
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#F0F0F8", letterSpacing: "0.05em" }}>
              DripLink
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}