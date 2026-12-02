"use client";
import React, { useState } from "react";
import { AtSign, X, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAuthStore } from "@/lib/auth-store";
import { IgConnectSuccessAnimation } from "@/components/dashboard/animation/IgConnectSuccessAnimation";

/**
 * Shown at the top of every dashboard page when the user has no connected
 * Instagram account. Dismissed permanently once they connect.
 *
 * The "Connect" button currently saves a mock instagram_accounts row to
 * Supabase so the full flow is testable end-to-end without a real Meta App.
 * In production: replace the form submit with signInWithOAuth({ provider: "instagram" })
 * using Meta Business Login scopes (instagram_basic, instagram_manage_comments,
 * instagram_manage_messages). The callback writes the real ig_user_id +
 * access_token to instagram_accounts.
 */
export function IgConnectBanner() {
  const { igAccounts, connectInstagram } = useAuthStore();
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [handle, setHandle] = useState("");
  const [followers, setFollowers] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Don't render if already connected or manually dismissed this session
  if (igAccounts.length > 0 || dismissed || done) return null;


  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle.trim()) return;
    setLoading(true);
    const { error } = await connectInstagram(
      handle.trim(),
      parseInt(followers) || 0
    );
    setLoading(false);
    if (!error) {
      setShowSuccess(true);
      setTimeout(() => setDone(true), 2200); // dismiss banner after animation plays
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8, height: 0 }}
        transition={{ duration: 0.25 }}
        className="mb-5 rounded-[var(--radius-lg)] border border-[var(--accent)]30 bg-gradient-to-r from-[var(--accent-dim)] to-[var(--pink-dim)] overflow-hidden"
      >
        {/* Main row */}
        <div className="flex items-center gap-3 p-4">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#f09433] via-[#e6683c] to-[#bc1888] flex items-center justify-center flex-shrink-0">
            <AtSign size={17} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-semibold text-[var(--text-primary)]">
              Connect your Instagram account
            </p>
            <p className="text-[12px] text-[var(--text-muted)]">
              Required to send AutoDMs, read comments, and track analytics.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              size="sm"
              icon={<ArrowRight size={14} />}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? "Cancel" : "Connect"}
            </Button>
            <button
              onClick={() => setDismissed(true)}
              className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Expandable connect form */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="border-t border-[var(--accent)]20 px-4 py-4 bg-[var(--surface)]">
                {/* Production note */}
                <div className="mb-4 px-3 py-2 bg-[var(--accent-dim)] border border-[var(--accent)]30 rounded-[var(--radius-sm)]">
                  <p className="text-[11px] text-[var(--accent-hover)] leading-relaxed">
                    <strong>Dev mode:</strong> Enter your IG handle below to save a test connection.
                    In production this button will open Meta Business Login OAuth (requires
                    Meta Tech Provider approval + <code>instagram_manage_messages</code> scope).
                  </p>
                </div>

                <form onSubmit={handleConnect} className="flex flex-col sm:flex-row gap-3">
                  <Input
                    placeholder="@yourhandle"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    icon={<AtSign size={15} />}
                    required
                  />
                  <Input
                    placeholder="Follower count (e.g. 50000)"
                    value={followers}
                    onChange={(e) => setFollowers(e.target.value)}
                    type="number"
                    min="0"
                  />
                  <Button type="submit" loading={loading} className="flex-shrink-0 sm:w-40">
                    Save connection
                  </Button>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <IgConnectSuccessAnimation show={showSuccess} handle={handle} />
      </motion.div>
    </AnimatePresence>
  );
}