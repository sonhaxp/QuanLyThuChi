"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api, ApiRequestError } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { MoneyInput } from "@/components/ui/MoneyInput";
import type { CategoryDto, GoalBudgetDto } from "@/lib/client/types";

interface BudgetUsage {
  categoryId: string;
  budgetAmount: string;
  used: string;
  remaining: string;
  isOverBudget: boolean;
  usedPercent: string;
}

export function GoalBudgetList({
  goalId,
  budgets,
  usage,
  categories,
  onChanged,
}: {
  goalId: string;
  budgets: GoalBudgetDto[];
  usage: BudgetUsage[];
  categories: CategoryDto[];
  onChanged: () => void;
}) {
  const [categoryId, setCategoryId] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const expenseCategories = categories.filter(
    (c) => c.kind === "EXPENSE" && !budgets.some((b) => b.categoryId === c.id)
  );
  const usageByCategory = new Map(usage.map((u) => [u.categoryId, u]));

  async function addBudget(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post(`/api/goals/${goalId}/budgets`, { categoryId, budgetAmount });
      setCategoryId("");
      setBudgetAmount("");
      onChanged();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra.");
    } finally {
      setLoading(false);
    }
  }

  async function removeBudget(id: string) {
    await api.delete(`/api/goals/${goalId}/budgets/${id}`);
    onChanged();
  }

  return (
    <div className="space-y-3">
      {budgets.length === 0 ? (
        <p className="text-sm text-slate-400">Chưa đặt ngân sách theo danh mục.</p>
      ) : (
        <div className="space-y-2">
          {budgets.map((b) => {
            const u = usageByCategory.get(b.categoryId);
            const percent = u ? Math.min(100, Number(u.usedPercent)) : 0;
            return (
              <div key={b.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{b.category?.name ?? b.categoryId}</span>
                  <div className="flex items-center gap-2">
                    <span className={u?.isOverBudget ? "font-semibold text-red-600" : "text-slate-500"}>
                      {formatVnd(u?.used ?? 0)} / {formatVnd(b.budgetAmount)}
                    </span>
                    <button onClick={() => removeBudget(b.id)} className="text-slate-400 hover:text-red-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${u?.isOverBudget ? "bg-red-500" : "bg-brand-500"}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
                {u?.isOverBudget && <p className="mt-1 text-xs font-medium text-red-600">Đã vượt ngân sách!</p>}
              </div>
            );
          })}
        </div>
      )}

      {expenseCategories.length > 0 && (
        <form onSubmit={addBudget} className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700">
          {error && <p className="w-full text-xs text-red-600">{error}</p>}
          <div className="flex-1 min-w-[140px]">
            <label className="mb-1 block text-xs text-slate-500">Danh mục</label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">— Chọn —</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="w-36">
            <label className="mb-1 block text-xs text-slate-500">Ngân sách</label>
            <MoneyInput value={budgetAmount} onChange={setBudgetAmount} required />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Thêm
          </button>
        </form>
      )}
    </div>
  );
}
