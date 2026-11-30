"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { formatDateVn } from "@/lib/client/format";
import { transactionTypeLabels } from "@/lib/client/labels";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import type { CategoryDto, GoalDto, TransactionDto, WalletDto } from "@/lib/client/types";

const typeTone: Record<string, "success" | "danger" | "info"> = {
  INCOME: "success",
  EXPENSE: "danger",
  TRANSFER: "info",
};

export default function TransactionsPage() {
  const [items, setItems] = useState<TransactionDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(true);
  const [wallets, setWallets] = useState<WalletDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [goals, setGoals] = useState<GoalDto[]>([]);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [walletFilter, setWalletFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [goalFilter, setGoalFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionDto | null>(null);
  const [deleting, setDeleting] = useState<TransactionDto | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    if (search) params.set("search", search);
    if (typeFilter) params.set("type", typeFilter);
    if (walletFilter) params.set("walletId", walletFilter);
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (goalFilter) params.set("goalId", goalFilter);
    const result = await api.get<{ items: TransactionDto[]; total: number }>(
      `/api/transactions?${params.toString()}`
    );
    setItems(result.items);
    setTotal(result.total);
    setLoading(false);
  }, [page, search, typeFilter, walletFilter, categoryFilter, goalFilter]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    (async () => {
      const [w, c, g] = await Promise.all([
        api.get<WalletDto[]>("/api/wallets"),
        api.get<CategoryDto[]>("/api/categories"),
        api.get<{ goal: GoalDto }[]>("/api/goals"),
      ]);
      setWallets(w);
      setCategories(c);
      setGoals(g.map((x) => x.goal));
    })();
  }, []);

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    await api.delete(`/api/transactions/${deleting.id}`);
    setDeleteLoading(false);
    setDeleting(null);
    loadTransactions();
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const activeGoals = useMemo(() => goals.filter((g) => g.status === "IN_PROGRESS"), [goals]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Giao dịch thu chi</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/transaction-rules" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
            Quy tắc tự động
          </Link>
          <button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> Thêm giao dịch
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Tìm theo tên giao dịch..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => {
            setPage(1);
            setTypeFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">Tất cả loại</option>
          <option value="INCOME">Thu</option>
          <option value="EXPENSE">Chi</option>
          <option value="TRANSFER">Chuyển khoản</option>
        </select>
        <select
          value={walletFilter}
          onChange={(e) => {
            setPage(1);
            setWalletFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={goalFilter}
          onChange={(e) => {
            setPage(1);
            setGoalFilter(e.target.value);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">Tất cả mục tiêu</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <LoadingBlock />
        ) : items.length === 0 ? (
          <EmptyState title="Chưa có giao dịch nào" description="Hãy thêm giao dịch thu/chi đầu tiên của bạn." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Tên giao dịch</th>
                  <th className="px-4 py-2.5">Loại</th>
                  <th className="px-4 py-2.5">Danh mục</th>
                  <th className="px-4 py-2.5">Ví</th>
                  <th className="px-4 py-2.5">Ngày</th>
                  <th className="px-4 py-2.5 text-right">Số tiền</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                      {t.name}
                      {t.allocations.length > 0 && (
                        <span className="ml-2 inline-block">
                          <Badge tone="info">{t.allocations.length} mục tiêu</Badge>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={typeTone[t.type]}>{transactionTypeLabels[t.type]}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{t.category?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                      {t.wallet?.name}
                      {t.toWallet ? ` → ${t.toWallet.name}` : ""}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{formatDateVn(t.occurredAt)}</td>
                    <td
                      className={`px-4 py-3 text-right font-semibold ${
                        t.type === "INCOME" ? "text-emerald-600" : t.type === "EXPENSE" ? "text-red-600" : "text-slate-600"
                      }`}
                    >
                      {t.type === "EXPENSE" ? "-" : t.type === "INCOME" ? "+" : ""}
                      {formatVnd(t.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setEditing(t);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleting(t)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
          >
            Trước
          </button>
          <span className="text-slate-500">
            Trang {page}/{totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40 dark:border-slate-700"
          >
            Sau
          </button>
        </div>
      )}

      <TransactionFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
        wallets={wallets}
        categories={categories}
        goals={activeGoals}
        editingTransaction={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Xóa giao dịch"
        message={`Bạn có chắc muốn xóa giao dịch "${deleting?.name}"? Hành động này không thể hoàn tác.`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
