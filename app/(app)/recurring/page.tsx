"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Pause, Play } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { formatDateVn } from "@/lib/client/format";
import { recurringFrequencyLabels, transactionTypeLabels } from "@/lib/client/labels";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RecurringFormModal } from "@/components/recurring/RecurringFormModal";
import type { CategoryDto, RecurringRuleDto, WalletDto } from "@/lib/client/types";

export default function RecurringPage() {
  const [rules, setRules] = useState<RecurringRuleDto[]>([]);
  const [wallets, setWallets] = useState<WalletDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<RecurringRuleDto | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [r, w, c] = await Promise.all([
      api.get<RecurringRuleDto[]>("/api/recurring"),
      api.get<WalletDto[]>("/api/wallets"),
      api.get<CategoryDto[]>("/api/categories"),
    ]);
    setRules(r);
    setWallets(w);
    setCategories(c);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleActive(rule: RecurringRuleDto) {
    await api.patch(`/api/recurring/${rule.id}`, { isActive: !rule.isActive });
    load();
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    await api.delete(`/api/recurring/${deleting.id}`);
    setDeleteLoading(false);
    setDeleting(null);
    load();
  }

  const walletName = (id: string) => wallets.find((w) => w.id === id)?.name ?? "—";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Giao dịch định kỳ</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tự động sinh giao dịch thu/chi/chuyển khoản lặp lại theo lịch.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Thêm quy tắc
        </button>
      </div>

      {loading ? (
        <LoadingBlock />
      ) : rules.length === 0 ? (
        <EmptyState title="Chưa có giao dịch định kỳ nào" description="VD: tiền thuê nhà hàng tháng, lương hàng tháng..." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Tên</th>
                  <th className="px-4 py-2.5">Loại</th>
                  <th className="px-4 py-2.5">Ví</th>
                  <th className="px-4 py-2.5">Tần suất</th>
                  <th className="px-4 py-2.5">Lần kế tiếp</th>
                  <th className="px-4 py-2.5 text-right">Số tiền</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rules.map((r) => (
                  <tr key={r.id} className={r.isActive ? "" : "opacity-50"}>
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">{r.name}</td>
                    <td className="px-4 py-3">
                      <Badge tone={r.type === "INCOME" ? "success" : r.type === "EXPENSE" ? "danger" : "info"}>
                        {transactionTypeLabels[r.type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                      {walletName(r.walletId)}
                      {r.toWalletId ? ` → ${walletName(r.toWalletId)}` : ""}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{recurringFrequencyLabels[r.frequency]}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{formatDateVn(r.nextRunDate)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700 dark:text-slate-200">{formatVnd(r.amount)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => toggleActive(r)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800">
                          {r.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </button>
                        <button onClick={() => setDeleting(r)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RecurringFormModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={load} wallets={wallets} categories={categories} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Xóa quy tắc định kỳ"
        message={`Bạn có chắc muốn xóa quy tắc "${deleting?.name}"? Các giao dịch đã sinh ra trước đó sẽ không bị xóa.`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
