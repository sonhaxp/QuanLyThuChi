"use client";

import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal";
import { api, ApiRequestError } from "@/lib/client/api";
import type { CategoryDto } from "@/lib/client/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  categories: CategoryDto[];
  editingCategory?: CategoryDto | null;
  defaultKind?: "INCOME" | "EXPENSE";
}

const COLOR_OPTIONS = ["#6366f1", "#ef4444", "#10b981", "#f59e0b", "#06b6d4", "#8b5cf6", "#ec4899", "#64748b"];

export function CategoryFormModal({ open, onClose, onSaved, categories, editingCategory, defaultKind = "EXPENSE" }: Props) {
  const isEdit = Boolean(editingCategory);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"INCOME" | "EXPENSE">(defaultKind);
  const [parentId, setParentId] = useState("");
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editingCategory?.name ?? "");
    setKind(editingCategory?.kind ?? defaultKind);
    setParentId(editingCategory?.parentId ?? "");
    setColor(editingCategory?.color ?? COLOR_OPTIONS[0]);
    setError(null);
  }, [open, editingCategory, defaultKind]);

  const parentOptions = categories.filter(
    (c) => c.kind === kind && !c.parentId && c.id !== editingCategory?.id
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = { name, kind, parentId: parentId || null, color };
      if (isEdit && editingCategory) {
        await api.patch(`/api/categories/${editingCategory.id}`, payload);
      } else {
        await api.post("/api/categories", payload);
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
    <Modal open={open} onClose={onClose} title={isEdit ? "Sửa danh mục" : "Thêm danh mục"}>
      <form onSubmit={onSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Tên danh mục</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Loại</label>
          <div className="grid grid-cols-2 gap-2">
            {(["EXPENSE", "INCOME"] as const).map((k) => (
              <button
                key={k}
                type="button"
                disabled={isEdit}
                onClick={() => {
                  setKind(k);
                  setParentId("");
                }}
                className={`rounded-lg border py-2 text-sm font-semibold disabled:opacity-50 ${
                  kind === k
                    ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
                    : "border-slate-200 text-slate-500 dark:border-slate-700"
                }`}
              >
                {k === "EXPENSE" ? "Chi" : "Thu"}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Danh mục cha (tùy chọn)
          </label>
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">— Không có —</option>
            {parentOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Màu sắc</label>
          <div className="flex flex-wrap gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full border-2 ${color === c ? "border-slate-900 dark:border-white" : "border-transparent"}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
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
            {loading ? "Đang lưu..." : "Lưu danh mục"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
