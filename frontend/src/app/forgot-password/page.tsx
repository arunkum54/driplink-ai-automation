"use client";
import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Mail, Sparkles, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";
import { useAuthStore } from "@/lib/auth-store";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { sendPasswordReset, error, clearError } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLoading(true);
    const { error: resetError } = await sendPasswordReset(email);
    setLoading(false);
    if (!resetError) setSent(true);
  };

  return (
    <div className="h-screen flex flex-col lg:flex-row bg-[var(--background)] overflow-hidden safe-top">
      <AuthSidePanel />
      <div className="flex-1 flex items-center justify-center px-5 py-10 sm:px-8 overflow-y-auto">
        <div className="w-full max-w-[420px] py-6">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-8"
          >
            <ArrowLeft size={14} />
            Back to sign in
          </Link>

          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
              <Sparkles size={17} className="text-white" />
            </div>
            <span className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">DripLink</span>
          </div>

          <AnimatePresence mode="wait">
            {sent ? (
              <motion.div
                key="sent"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
              >
                <div className="w-12 h-12 rounded-full bg-[var(--green-dim)] flex items-center justify-center mb-4">
                  <CheckCircle2 size={22} className="text-[var(--green)]" />
                </div>
                <h1 className="text-[22px] font-bold text-[var(--text-primary)] mb-1.5">Check your email</h1>
                <p className="text-[13px] text-[var(--text-muted)] mb-6">
                  We sent a password reset link to <span className="text-[var(--text-secondary)]">{email}</span>.
                  It expires in 1 hour.
                </p>
                <Button variant="secondary" fullWidth onClick={() => setSent(false)}>
                  Use a different email
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <h1 className="text-[22px] font-bold text-[var(--text-primary)] mb-1.5">Reset your password</h1>
                <p className="text-[13px] text-[var(--text-muted)] mb-6">
                  Enter the email on your account and we&apos;ll send a reset link.
                </p>

                {error && (
                  <div className="px-3 py-2.5 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-[var(--radius-sm)] mb-4">
                    <p className="text-[12px] text-[var(--orange)]">{error}</p>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <Input
                    label="Email"
                    type="email"
                    placeholder="you@example.com"
                    icon={<Mail size={15} />}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <Button type="submit" fullWidth size="lg" loading={loading} iconRight={!loading ? <ArrowRight size={15} /> : undefined}>
                    Send reset link
                  </Button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
