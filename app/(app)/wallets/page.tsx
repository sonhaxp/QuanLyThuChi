"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Archive, ArrowLeftRight, Wallet as WalletIcon } from "lucide-react";
import { api, ApiRequestError } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { walletTypeLabels } from "@/lib/client/labels";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { WalletFormModal } from "@/components/wallets/WalletFormModal";
import { TransferModal } from "@/components/wallets/TransferModal";
import type { WalletDto } from "@/lib/client/types";

export default function WalletsPage() {
  const [wallets, setWallets] = useState<WalletDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [editing, setEditing] = useState<WalletDto | null>(null);
  const [archiving, setArchiving] = useState<WalletDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await api.get<WalletDto[]>("/api/wallets?includeArchived=true");
    setWallets(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleArchive() {
    if (!archiving) return;
    setActionLoading(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/wallets/${archiving.id}?archive=true`);
      setArchiving(null);
      load();
    } catch (err) {
      setDeleteError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra.");
    } finally {
      setActionLoading(false);
    }
  }

  const totalBalance = wallets
    .filter((w) => !w.isArchived)
    .reduce((sum, w) => sum + Number(w.currentBalance), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Ví & tài khoản</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tổng số dư: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatVnd(totalBalance)}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTransferOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowLeftRight className="h-4 w-4" /> Chuyển tiền
          </button>
          <button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> Thêm ví
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingBlock />
      ) : wallets.length === 0 ? (
        <EmptyState title="Chưa có ví nào" description="Tạo ví tiền mặt hoặc tài khoản ngân hàng đầu tiên." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wallets.map((w) => (
            <div
              key={w.id}
              className={`rounded-2xl border bg-white p-5 shadow-sm dark:bg-slate-900 ${
                w.isArchived ? "border-dashed border-slate-300 opacity-60 dark:border-slate-700" : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/30">
                    <WalletIcon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{w.name}</p>
                    <p className="text-xs text-slate-400">{walletTypeLabels[w.type]}</p>
                  </div>
                </div>
                {!w.isArchived && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => {
                        setEditing(w);
                        setModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setArchiving(w)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-4 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {formatVnd(w.currentBalance)}
              </p>
              {w.isArchived && <p className="mt-1 text-xs font-medium text-amber-600">Đã đóng ví</p>}
            </div>
          ))}
        </div>
      )}

      <WalletFormModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={load} editingWallet={editing} />
      <TransferModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        onSaved={load}
        wallets={wallets.filter((w) => !w.isArchived)}
      />
      <ConfirmDialog
        open={Boolean(archiving)}
        title="Đóng ví"
        message={
          deleteError ??
          `Đóng ví "${archiving?.name}" sẽ ẩn ví khỏi danh sách hoạt động nhưng vẫn giữ toàn bộ lịch sử giao dịch. Bạn có chắc chắn?`
        }
        confirmLabel="Đóng ví"
        loading={actionLoading}
        onConfirm={handleArchive}
        onClose={() => {
          setArchiving(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
