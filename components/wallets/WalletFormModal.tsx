"use client";

import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal";
import { MoneyInput } from "../ui/MoneyInput";
import { api, ApiRequestError } from "@/lib/client/api";
import { walletTypeLabels } from "@/lib/client/labels";
import type { WalletDto } from "@/lib/client/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingWallet?: WalletDto | null;
}

export function WalletFormModal({ open, onClose, onSaved, editingWallet }: Props) {
  const isEdit = Boolean(editingWallet);
  const [name, setName] = useState("");
  const [type, setType] = useState("CASH");
  const [initialBalance, setInitialBalance] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editingWallet?.name ?? "");
    setType(editingWallet?.type ?? "CASH");
    setInitialBalance(editingWallet?.initialBalance ?? "0");
    setError(null);
  }, [open, editingWallet]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isEdit && editingWallet) {
        await api.patch(`/api/wallets/${editingWallet.id}`, { name, type, initialBalance });
      } else {
        await api.post("/api/wallets", { name, type, initialBalance });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Sửa ví" : "Thêm ví mới"}>
      <form onSubmit={onSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Tên ví</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: Ví tiền mặt, Vietcombank..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Loại ví</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            {Object.entries(walletTypeLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Số dư ban đầu</label>
          <MoneyInput value={initialBalance} onChange={setInitialBalance} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Đang lưu..." : "Lưu ví"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
