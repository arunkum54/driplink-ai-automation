"use client";
import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { CheckCircle, Users, Loader2, AlertCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";

function AcceptContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "idle" | "accepting" | "success" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("Invalid invitation link. Please ask your team owner to resend the invite.");
      setStatus("idle");
      return;
    }

    // Check if user is logged in before allowing them to accept
    import("@/lib/supabase/client").then(({ createClient }) => {
    const supabase = createClient();
    if (!supabase) { setStatus("idle"); return; }
    supabase.auth.getSession().then(({ data: { session } }) => {
        if (!session) {
          // Not logged in — redirect to login and come back after
          const redirectBack = encodeURIComponent(`/team/accept?token=${token}`);
          router.replace(`/login?redirectedFrom=${redirectBack}`);
        } else {
          setStatus("idle");
        }
      });
    });
  }, [token, router]);

  const handleAccept = async () => {
    if (!token) return;
    setStatus("accepting");
    const { error: err } = await api.acceptTeamInvite(token);
    if (err) { setError(err); setStatus("error"); return; }
    setStatus("success");
    setTimeout(() => router.push("/dashboard"), 2000);
  };

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4">
      <div className="w-full max-w-sm text-center space-y-5">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
            <Sparkles size={18} className="text-white" />
          </div>
          <span className="text-[18px] font-bold text-[var(--text-primary)]">DripLink</span>
        </div>

        {status === "success" ? (
          <>
            <div className="w-16 h-16 rounded-full bg-[var(--green-dim)] flex items-center justify-center mx-auto">
              <CheckCircle size={32} className="text-[var(--green)]" />
            </div>
            <h1 className="text-[20px] font-bold text-[var(--text-primary)]">You're in!</h1>
            <p className="text-[13px] text-[var(--text-muted)]">Welcome to the workspace. Redirecting...</p>
          </>
        ) : error ? (
          <>
            <div className="w-16 h-16 rounded-full bg-[var(--orange-dim)] flex items-center justify-center mx-auto">
              <AlertCircle size={32} className="text-[var(--orange)]" />
            </div>
            <h1 className="text-[20px] font-bold text-[var(--text-primary)]">Invalid Invitation</h1>
            <p className="text-[13px] text-[var(--text-muted)]">{error}</p>
            <Button variant="secondary" onClick={() => router.push("/login")}>Go to Login</Button>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-full bg-[var(--accent-dim)] flex items-center justify-center mx-auto">
              <Users size={32} className="text-[var(--accent)]" />
            </div>
            <h1 className="text-[20px] font-bold text-[var(--text-primary)]">Team Invitation</h1>
            <p className="text-[13px] text-[var(--text-muted)]">
              You've been invited to join a DripLink workspace. Accept to get started.
            </p>
            <Button fullWidth loading={status === "accepting"} onClick={handleAccept}>
              Accept Invitation
            </Button>
            <button
              onClick={() => router.push("/")}
              className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              Decline
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function TeamAcceptPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
      </div>
    }>
      <AcceptContent />
    </Suspense>
  );
}
