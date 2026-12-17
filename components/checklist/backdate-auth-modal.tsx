"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Lock, X } from "lucide-react";
import ActionButton from "@/components/ui/action-button";

type BackdateAuthModalProps = {
  open: boolean;
  checkDate: string;
  isPending?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: (payload: { password: string; reason: string }) => void;
};

export default function BackdateAuthModal({
  open,
  checkDate,
  isPending = false,
  errorMessage,
  onClose,
  onConfirm,
}: BackdateAuthModalProps) {
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => passwordRef.current?.focus(), 20);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, isPending, onClose]);

  const handleClose = () => {
    setPassword("");
    setLocalError(null);
    onClose();
  };

  if (!open) return null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setLocalError("Masukkan password operator yang sedang login.");
      passwordRef.current?.focus();
      return;
    }
    setLocalError(null);
    onConfirm({ password, reason: reason.trim() });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backdate-auth-title"
    >
      <div className="w-full max-w-md rounded-lg border border-ops-border bg-ops-surface shadow-[var(--shadow-overlay)]">
        <div className="flex items-start justify-between gap-3 border-b border-ops-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-ops-warning/30 bg-ops-warning-soft text-ops-warning">
              <ShieldCheck className="size-4" aria-hidden />
            </span>
            <div>
              <h3 id="backdate-auth-title" className="text-[15px] font-semibold text-ops-text">
                Verifikasi Integritas Backdate
              </h3>
              <p className="text-xs text-ops-muted">Tanggal audit: {checkDate}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={handleClose}
            aria-label="Tutup dialog"
            className="flex size-8 items-center justify-center rounded-md text-ops-muted transition-colors hover:bg-ops-surface-raised hover:text-ops-text disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-4 p-5">
          <div className="rounded-md border border-ops-warning/30 bg-ops-warning-soft/70 px-3.5 py-2.5 text-xs leading-relaxed text-ops-warning">
            Pengisian atau perubahan audit pada tanggal sebelum hari ini wajib diverifikasi dengan password operator yang sedang login dan tercatat di Audit Log serta Report.
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ops-text">
              Password Operator (Login Saat Ini) <span className="text-ops-danger">*</span>
            </span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ops-muted" aria-hidden />
              <input
                ref={passwordRef}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="Masukkan password akun Anda"
                className="ops-input h-9 w-full pl-9 pr-3 text-sm"
                required
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-ops-text">
              Alasan Backdate / Perubahan <span className="text-ops-subtle">(opsional)</span>
            </span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Contoh: Input susulan audit lapangan atau koreksi status perangkat..."
              className="ops-input w-full px-3 py-2 text-sm"
            />
          </label>

          {(localError || errorMessage) && (
            <p role="alert" className="rounded-md border border-ops-danger/30 bg-ops-danger-soft px-3 py-2 text-xs font-medium text-ops-danger">
              {localError || errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <ActionButton type="button" variant="secondary" size="sm" disabled={isPending} onClick={handleClose}>
              Batal
            </ActionButton>
            <ActionButton type="submit" size="sm" isPending={isPending}>
              Verifikasi & Simpan
            </ActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}
