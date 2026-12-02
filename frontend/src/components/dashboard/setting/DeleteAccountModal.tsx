"use client";
import React, { useState, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";

interface DeleteAccountModalProps {
  open: boolean;
  onClose: () => void;
}

export function DeleteAccountModal({ open, onClose }: DeleteAccountModalProps) {
  const { signOut, profile } = useAuthStore();
  const [confirmName, setConfirmName] = useState("");
  const [loading, setLoading] = useState(false);

  // Reset input every time modal opens
  useEffect(() => {
    if (open) setConfirmName("");
  }, [open]);

  if (!open) return null;

  const displayName = profile?.display_name ?? "";
  const isMatch = confirmName.trim() === displayName.trim();

  const handleDelete = async () => {
    if (!isMatch) return;
    setLoading(true);
    await api.deleteAccount();
    await signOut();
    window.location.href = "/login";
  };

  const handleClose = () => {
    if (loading) return; // prevent close while deleting
    setConfirmName("");
    onClose();
  };

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div className="bg-[var(--surface-1)] border border-[var(--border)] rounded-[16px] p-6 w-full max-w-sm space-y-4 shadow-xl">

        {/* Header */}
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-red-500/10 flex items-center justify-center shrink-0 mt-0.5">
            <Trash2 size={16} className="text-red-500" />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Delete account permanently
            </h3>
            <p className="text-[12px] text-[var(--text-muted)] mt-1">
              This will delete all your automations, leads, analytics, and bio pages.{" "}
              <span className="text-red-400 font-medium">This cannot be undone.</span>
            </p>
          </div>
        </div>

        {/* Username confirm */}
        <div className="space-y-1.5">
          <p className="text-[12px] text-[var(--text-secondary)]">
            Type{" "}
            <span className="font-semibold text-[var(--text-primary)]">
              {displayName}
            </span>{" "}
            to confirm
          </p>
          <Input
            placeholder={displayName}
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            className="text-[13px]"
            disabled={loading}
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          <Button
            variant="secondary"
            fullWidth
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            fullWidth
            loading={loading}
            disabled={!isMatch || loading}
            onClick={handleDelete}
          >
            Delete
          </Button>
        </div>

      </div>
    </div>
  );
}