"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiRequestError } from "@/lib/client/api";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { toDateInputValue } from "@/lib/client/format";
import { financialMetricLabels, goalTypeLabels } from "@/lib/client/labels";
import type { GoalDto, GoalType } from "@/lib/client/types";

const goalTypeDescriptions: Record<GoalType, string> = {
  FINANCIAL: "Theo dõi doanh thu, chi phí, thu nhập ròng từ các giao dịch được gắn vào mục tiêu.",
  TASK_BASED: "Chia mục tiêu thành nhiều đầu việc, mỗi việc có trọng số riêng.",
  QUANTITY_BASED: "Theo dõi số lượng đạt được so với mục tiêu (VD: đọc 20 cuốn sách).",
  TIME_BASED: "Theo dõi số buổi/ngày đã thực hiện trong một khoảng thời gian.",
  MANUAL: "Tự cập nhật % tiến độ thủ công.",
  COMPOSITE: "Mục tiêu lớn gồm nhiều mục tiêu con, mỗi con có trọng số riêng.",
};

export default function NewGoalPage() {
  const router = useRouter();
  const [type, setType] = useState<GoalType>("FINANCIAL");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(toDateInputValue(new Date()));
  const [endDateExpected, setEndDateExpected] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [unit, setUnit] = useState("");
  const [financialMetric, setFinancialMetric] = useState("REVENUE");
  const [timeTargetCount, setTimeTargetCount] = useState("");
  const [parentGoalId, setParentGoalId] = useState("");
  const [weight, setWeight] = useState("1");
  const [compositeGoals, setCompositeGoals] = useState<GoalDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const data = await api.get<{ goal: GoalDto }[]>("/api/goals?type=COMPOSITE");
      setCompositeGoals(data.map((d) => d.goal));
    })();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const goal = await api.post<GoalDto>("/api/goals", {
        name,
        description: description || null,
        type,
        startDate,
        endDateExpected: endDateExpected || null,
        targetValue: targetValue || null,
        unit: unit || null,
        financialMetric: type === "FINANCIAL" ? financialMetric : undefined,
        timeTargetCount: type === "TIME_BASED" && timeTargetCount ? Number(timeTargetCount) : undefined,
        parentGoalId: parentGoalId || null,
        weight,
      });
      router.push(`/goals/${goal.id}`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Tạo mục tiêu mới</h1>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Loại mục tiêu</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(Object.keys(goalTypeLabels) as GoalType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`rounded-lg border p-2.5 text-left text-xs font-medium transition-colors ${
                type === t
                  ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
                  : "border-slate-200 text-slate-500 dark:border-slate-700"
              }`}
            >
              {goalTypeLabels[t]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">{goalTypeDescriptions[type]}</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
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
            placeholder="VD: Chạy Grab kiếm 30 triệu"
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
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Ngày bắt đầu</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Ngày kết thúc dự kiến
            </label>
            <input
              type="date"
              value={endDateExpected}
              onChange={(e) => setEndDateExpected(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {(type === "FINANCIAL" || type === "QUANTITY_BASED") && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Giá trị mục tiêu {type === "QUANTITY_BASED" && "*"}
              </label>
              {type === "FINANCIAL" ? (
                <MoneyInput value={targetValue} onChange={setTargetValue} />
              ) : (
                <input
                  required
                  type="number"
                  step="any"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              )}
            </div>
            {type === "QUANTITY_BASED" && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Đơn vị</label>
                <input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="VD: cuốn sách, km, buổi tập"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>
        )}

        {type === "FINANCIAL" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Chỉ số dùng tính tiến độ
            </label>
            <select
              value={financialMetric}
              onChange={(e) => setFinancialMetric(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {Object.entries(financialMetricLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        )}

        {type === "TIME_BASED" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Số buổi/ngày mục tiêu (tùy chọn)
            </label>
            <input
              type="number"
              min={1}
              value={timeTargetCount}
              onChange={(e) => setTimeTargetCount(e.target.value)}
              placeholder="VD: 90 ngày, 30 buổi"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        )}

        {compositeGoals.length > 0 && type !== "COMPOSITE" && (
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Thuộc mục tiêu tổng hợp (tùy chọn)
              </label>
              <select
                value={parentGoalId}
                onChange={(e) => setParentGoalId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">— Không —</option>
                {compositeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            {parentGoalId && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Trọng số trong mục tiêu cha
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Đang tạo..." : "Tạo mục tiêu"}
          </button>
        </div>
      </form>
    </div>
  );
}
