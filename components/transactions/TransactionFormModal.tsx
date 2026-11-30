"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "../ui/Modal";
import { MoneyInput } from "../ui/MoneyInput";
import { api, ApiRequestError } from "@/lib/client/api";
import { toDateInputValue } from "@/lib/client/format";
import type { CategoryDto, GoalDto, TransactionDto, WalletDto } from "@/lib/client/types";

type TxType = "INCOME" | "EXPENSE" | "TRANSFER";

interface AllocationRow {
  goalId: string;
  allocatedAmount: string;
  countsTowardProgress: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  wallets: WalletDto[];
  categories: CategoryDto[];
  goals: GoalDto[];
  editingTransaction?: TransactionDto | null;
  defaultType?: TxType;
}

export function TransactionFormModal({
  open,
  onClose,
  onSaved,
  wallets,
  categories,
  goals,
  editingTransaction,
  defaultType = "EXPENSE",
}: Props) {
  const isEdit = Boolean(editingTransaction);
  const [type, setType] = useState<TxType>(defaultType);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [occurredAt, setOccurredAt] = useState(toDateInputValue(new Date()));
  const [walletId, setWalletId] = useState("");
  const [toWalletId, setToWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [allocations, setAllocations] = useState<AllocationRow[]>([]);
  const [allocationsChanged, setAllocationsChanged] = useState(false);
  const [showAllocations, setShowAllocations] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setName(editingTransaction.name);
      setAmount(editingTransaction.amount);
      setOccurredAt(toDateInputValue(editingTransaction.occurredAt));
      setWalletId(editingTransaction.walletId);
      setToWalletId(editingTransaction.toWalletId ?? "");
      setCategoryId(editingTransaction.categoryId ?? "");
      setNote(editingTransaction.note ?? "");
      setAllocations(
        editingTransaction.allocations.map((a) => ({
          goalId: a.goalId,
          allocatedAmount: a.allocatedAmount,
          countsTowardProgress: a.countsTowardProgress,
        }))
      );
      setShowAllocations(editingTransaction.allocations.length > 0);
    } else {
      setType(defaultType);
      setName("");
      setAmount("");
      setOccurredAt(toDateInputValue(new Date()));
      setWalletId(wallets[0]?.id ?? "");
      setToWalletId("");
      setCategoryId("");
      setNote("");
      setAllocations([]);
      setShowAllocations(false);
    }
    setError(null);
    setAllocationsChanged(false);
  }, [open, editingTransaction, defaultType, wallets]);

  const availableCategories = useMemo(
    () => categories.filter((c) => c.kind === (type === "INCOME" ? "INCOME" : "EXPENSE")),
    [categories, type]
  );

  function addAllocationRow() {
    setAllocationsChanged(true);
    setAllocations((prev) => [...prev, { goalId: "", allocatedAmount: "", countsTowardProgress: true }]);
  }
  function removeAllocationRow(idx: number) {
    setAllocationsChanged(true);
    setAllocations((prev) => prev.filter((_, i) => i !== idx));
  }
  function updateAllocationRow(idx: number, patch: Partial<AllocationRow>) {
    setAllocationsChanged(true);
    setAllocations((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!amount || Number(amount) <= 0) {
      setError("Vui lòng nhập số tiền hợp lệ.");
      return;
    }
    setLoading(true);
    try {
      const validAllocations = allocations.filter((a) => a.goalId && Number(a.allocatedAmount) > 0);
      if (validAllocations.length !== allocations.length) {
        setError("Vui lòng chọn mục tiêu và nhập số tiền phân bổ lớn hơn 0 cho từng dòng.");
        return;
      }
      if (new Set(validAllocations.map((a) => a.goalId)).size !== validAllocations.length) {
        setError("Mỗi mục tiêu chỉ được chọn một lần.");
        return;
      }

      if (isEdit && editingTransaction) {
        await api.patch(`/api/transactions/${editingTransaction.id}`, {
          name,
          amount,
          occurredAt,
          walletId: type !== "TRANSFER" ? walletId : undefined,
          toWalletId: type === "TRANSFER" ? toWalletId : undefined,
          categoryId: type !== "TRANSFER" ? (categoryId || null) : undefined,
          note: note || null,
          ...(allocationsChanged ? { goalAllocations: validAllocations } : {}),
        });
      } else {
        await api.post("/api/transactions", {
          type,
          name,
          amount,
          occurredAt,
          walletId,
          toWalletId: type === "TRANSFER" ? toWalletId : undefined,
          categoryId: type !== "TRANSFER" ? categoryId || null : undefined,
          note: note || null,
          goalAllocations: type !== "TRANSFER" && validAllocations.length > 0 ? validAllocations : undefined,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  const typeTabs: Array<{ key: TxType; label: string; tone: string }> = [
    { key: "EXPENSE", label: "Chi", tone: "red" },
    { key: "INCOME", label: "Thu", tone: "emerald" },
    { key: "TRANSFER", label: "Chuyển khoản", tone: "brand" },
  ];

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Sửa giao dịch" : "Thêm giao dịch"} widthClassName="max-w-xl">
      <form onSubmit={onSubmit} className="space-y-4">
        {!isEdit && (
          <div className="grid grid-cols-3 gap-2">
            {typeTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setType(t.key)}
                className={`rounded-lg border py-2 text-sm font-semibold transition-colors ${
                  type === t.key
                    ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
                    : "border-slate-200 text-slate-500 dark:border-slate-700"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Tên giao dịch</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={type === "INCOME" ? "VD: Lương tháng 11" : type === "EXPENSE" ? "VD: Ăn trưa" : "VD: Chuyển sang ví ngân hàng"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Số tiền</label>
            <MoneyInput value={amount} onChange={setAmount} required />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Ngày</label>
            <input
              type="date"
              required
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {type === "TRANSFER" ? "Ví nguồn" : type === "INCOME" ? "Ví nhận tiền" : "Ví thanh toán"}
            </label>
            <select
              required
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">— Chọn ví —</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          {type === "TRANSFER" ? (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Ví đích</label>
              <select
                required
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">— Chọn ví —</option>
                {wallets.filter((w) => w.id !== walletId).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Danh mục</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">— Chọn danh mục —</option>
                {availableCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Ghi chú</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        {type !== "TRANSFER" && goals.length > 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setShowAllocations((v) => !v)}
              className="text-sm font-medium text-brand-600 hover:underline"
            >
              {showAllocations ? "Ẩn gắn mục tiêu" : "+ Gắn giao dịch này với mục tiêu"}
            </button>
            {showAllocations && (
              <div className="mt-3 space-y-2">
                {allocations.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={row.goalId}
                      onChange={(e) => updateAllocationRow(idx, { goalId: e.target.value })}
                      className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="">— Chọn mục tiêu —</option>
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <div className="w-32">
                      <MoneyInput
                        value={row.allocatedAmount}
                        onChange={(v) => updateAllocationRow(idx, { allocatedAmount: v })}
                      />
                    </div>
                    <label className="flex items-center gap-1 text-xs text-slate-500" title="Có tính vào tiến độ tài chính không">
                      <input
                        type="checkbox"
                        checked={row.countsTowardProgress}
                        onChange={(e) => updateAllocationRow(idx, { countsTowardProgress: e.target.checked })}
                      />
                      Tính tiến độ
                    </label>
                    <button type="button" onClick={() => removeAllocationRow(idx)} className="text-slate-400 hover:text-red-500">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addAllocationRow}
                  className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm mục tiêu
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Đang lưu..." : "Lưu giao dịch"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
