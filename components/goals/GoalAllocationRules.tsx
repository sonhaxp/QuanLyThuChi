"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/client/api";
import type { CategoryDto } from "@/lib/client/types";

interface AllocationRule {
  id: string;
  categoryId: string;
  percentage: string;
  category: { name: string; kind: "INCOME" | "EXPENSE"; isArchived: boolean };
}

export function GoalAllocationRules({ goalId, categories }: { goalId: string; categories: CategoryDto[] }) {
  const [rules, setRules] = useState<AllocationRule[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [percentage, setPercentage] = useState("100");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRules(await api.get<AllocationRule[]>(`/api/goals/${goalId}/allocation-rules`));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Không thể tải quy tắc.");
    } finally {
      setLoading(false);
    }
  }, [goalId]);

  useEffect(() => { load(); }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post(`/api/goals/${goalId}/allocation-rules`, { categoryId, percentage });
      setCategoryId("");
      setPercentage("100");
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Không thể lưu quy tắc.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(ruleId: string) {
    setSaving(true);
    setError(null);
    try {
      await api.delete(`/api/goals/${goalId}/allocation-rules/${ruleId}`);
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Không thể xóa quy tắc.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Tự phân bổ theo danh mục khi tạo hoặc sửa giao dịch. Chỉ mục tiêu đang thực hiện được áp dụng;
        tổng tỷ lệ một danh mục trên các mục tiêu không quá 100%. Phân bổ thủ công được ưu tiên.
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Thu nhập ròng = thu trừ chi; tổng doanh thu chỉ tính thu. Hai chỉ số nhập tay không tự thay đổi tiến độ.
        Quy tắc không thay đổi giao dịch cũ cho đến khi sửa.
      </p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading ? <p className="text-sm text-slate-500">Đang tải...</p> : (
        <>
          {rules.length === 0 ? <p className="text-sm text-slate-400">Chưa có quy tắc.</p> : (
            <ul className="space-y-2">
              {rules.map((rule) => (
                <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm dark:border-slate-700">
                  <span>{rule.category.name} ({rule.category.kind === "INCOME" ? "Thu" : "Chi"})
                    {rule.category.isArchived ? " — đã lưu trữ" : ""}: <strong>{rule.percentage}%</strong>
                  </span>
                  <div className="flex gap-3">
                    {!rule.category.isArchived && (
                      <button type="button" disabled={saving} onClick={() => { setCategoryId(rule.categoryId); setPercentage(rule.percentage); }}
                        className="text-brand-600 hover:underline disabled:opacity-50">Sửa</button>
                    )}
                    <button type="button" disabled={saving} onClick={() => remove(rule.id)}
                      className="text-red-600 hover:underline disabled:opacity-50">Xóa</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={save} className="flex flex-wrap items-end gap-3 rounded-lg border border-dashed p-3 dark:border-slate-700">
            <div className="min-w-[180px] flex-1">
              <label htmlFor="rule-category" className="mb-1 block text-xs text-slate-500">Danh mục thu/chi</label>
              <select id="rule-category" required value={categoryId} onChange={(event) => setCategoryId(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="">— Chọn danh mục —</option>
                {categories.filter((category) => !category.isArchived).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name} ({category.kind === "INCOME" ? "Thu" : "Chi"})
                  </option>
                ))}
              </select>
            </div>
            <div className="w-28">
              <label htmlFor="rule-percentage" className="mb-1 block text-xs text-slate-500">Tỷ lệ (%)</label>
              <input id="rule-percentage" type="number" min="0.01" max="100" step="0.01" required value={percentage}
                onChange={(event) => setPercentage(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <button type="submit" disabled={saving || !categoryId}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              {saving ? "Đang lưu..." : "Lưu quy tắc"}
            </button>
          </form>
        </>
      )}
      {!loading && error && <button type="button" onClick={load} className="text-sm text-brand-600 underline">Tải lại</button>}
    </div>
  );
}
