"use client";

import { useEffect, useState } from "react";
import { Modal } from "../ui/Modal";
import { MoneyInput } from "../ui/MoneyInput";
import { api, ApiRequestError } from "@/lib/client/api";
import { toDateInputValue } from "@/lib/client/format";
import { goalStatusLabels } from "@/lib/client/labels";
import type { GoalDto } from "@/lib/client/types";

export function GoalEditModal({
  open,
  onClose,
  onSaved,
  goal,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  goal: GoalDto;
}) {
  const [name, setName] = useState(goal.name);
  const [description, setDescription] = useState(goal.description ?? "");
  const [status, setStatus] = useState(goal.status);
  const [endDateExpected, setEndDateExpected] = useState(
    goal.endDateExpected ? toDateInputValue(goal.endDateExpected) : ""
  );
  const [targetValue, setTargetValue] = useState(goal.targetValue ?? "");
  const [quantityCurrentValue, setQuantityCurrentValue] = useState(goal.quantityCurrentValue ?? "0");
  const [timeCompletedCount, setTimeCompletedCount] = useState(String(goal.timeCompletedCount ?? 0));
  const [timeTargetCount, setTimeTargetCount] = useState(goal.timeTargetCount ? String(goal.timeTargetCount) : "");
  const [manualProgressValue, setManualProgressValue] = useState(goal.manualProgressValue ?? "0");
  const [note, setNote] = useState(goal.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(goal.name);
    setDescription(goal.description ?? "");
    setStatus(goal.status);
    setEndDateExpected(goal.endDateExpected ? toDateInputValue(goal.endDateExpected) : "");
    setTargetValue(goal.targetValue ?? "");
    setQuantityCurrentValue(goal.quantityCurrentValue ?? "0");
    setTimeCompletedCount(String(goal.timeCompletedCount ?? 0));
    setTimeTargetCount(goal.timeTargetCount ? String(goal.timeTargetCount) : "");
    setManualProgressValue(goal.manualProgressValue ?? "0");
    setNote(goal.note ?? "");
    setError(null);
  }, [open, goal]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.patch(`/api/goals/${goal.id}`, {
        name,
        description: description || null,
        status,
        endDateExpected: endDateExpected || null,
        targetValue: goal.type === "FINANCIAL" || goal.type === "QUANTITY_BASED" ? targetValue || null : undefined,
        quantityCurrentValue: goal.type === "QUANTITY_BASED" ? quantityCurrentValue : undefined,
        timeCompletedCount: goal.type === "TIME_BASED" ? Number(timeCompletedCount) : undefined,
        timeTargetCount: goal.type === "TIME_BASED" ? (timeTargetCount ? Number(timeTargetCount) : null) : undefined,
        manualProgressValue: goal.type === "MANUAL" ? manualProgressValue : undefined,
        note: note || null,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Sửa mục tiêu">
      <form onSubmit={onSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Tên mục tiêu</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Mô tả</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Trạng thái</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalDto["status"])}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {Object.entries(goalStatusLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Hạn dự kiến</label>
            <input
              type="date"
              value={endDateExpected}
              onChange={(e) => setEndDateExpected(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {(goal.type === "FINANCIAL" || goal.type === "QUANTITY_BASED") && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Giá trị mục tiêu</label>
            {goal.type === "FINANCIAL" ? (
              <MoneyInput value={targetValue} onChange={setTargetValue} />
            ) : (
              <input
                type="number"
                step="any"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            )}
          </div>
        )}

        {goal.type === "QUANTITY_BASED" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Giá trị thực tế đã đạt ({goal.unit ?? "đơn vị"})
            </label>
            <input
              type="number"
              step="any"
              value={quantityCurrentValue}
              onChange={(e) => setQuantityCurrentValue(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}

        {goal.type === "TIME_BASED" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Số buổi đã hoàn thành</label>
              <input
                type="number"
                min={0}
                value={timeCompletedCount}
                onChange={(e) => setTimeCompletedCount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Số buổi mục tiêu</label>
              <input
                type="number"
                min={1}
                value={timeTargetCount}
                onChange={(e) => setTimeTargetCount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        )}

        {goal.type === "MANUAL" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">% tiến độ thủ công</label>
            <input
              type="number"
              step="any"
              value={manualProgressValue}
              onChange={(e) => setManualProgressValue(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Ghi chú</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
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
            {loading ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
