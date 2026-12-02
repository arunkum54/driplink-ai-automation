"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Sparkles, Shield, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { api } from "@/lib/api";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true); setError(null);

    const { data, error: err } = await api.admin.login(email, password);
    if (err || !data) { setError(err ?? "Login failed"); setLoading(false); return; }
    localStorage.setItem("driplink_admin_name", data.adminName ?? "Admin");
    localStorage.setItem("driplink_admin_role", data.admin?.role ?? "support_admin");
    router.replace("/admin/dashboard");
};

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Logo */}
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center mx-auto">
            <Sparkles size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-[22px] font-bold text-[var(--text-primary)]">Founder Dashboard</h1>
            <p className="text-[13px] text-[var(--text-muted)]">DripLink Admin Panel</p>
          </div>
        </div>

        {/* Warning */}
        <div className="flex items-start gap-2.5 p-3 bg-[var(--orange-dim)] border border-[var(--orange)]20 rounded-[var(--radius-sm)]">
          <Shield size={14} className="text-[var(--orange)] flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-[var(--orange)]">
            Restricted access. Unauthorised login attempts are logged and may result in IP block.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-3">
          <Input
            label="Admin Email"
            type="email"
            placeholder="founder@driplink.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
          <div className="relative">
            <Input
              label="Password"
              type={showPw ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              error={error ?? undefined}
            />
            <button
              type="button"
              onClick={() => setShowPw(!showPw)}
              className="absolute right-3 top-9 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <Button type="submit" fullWidth loading={loading} className="mt-1">
            Sign In to Admin Panel
          </Button>
        </form>

        <p className="text-center text-[11px] text-[var(--text-muted)]">
          Not the founder?{" "}
          <a href="/" className="text-[var(--accent)] hover:underline">Go to DripLink</a>
        </p>
      </div>
    </div>
  );
}
