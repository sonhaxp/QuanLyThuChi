"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { computePeriodRange, type PeriodPreset } from "@/lib/client/period";
import { goalStatusLabels, goalTypeLabels } from "@/lib/client/labels";
import { PeriodPicker } from "@/components/PeriodPicker";
import { LoadingBlock } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import { TrendAreaChart } from "@/components/charts/TrendAreaChart";
import { CategoryPieChart } from "@/components/charts/CategoryPieChart";
import type { GoalsReportDto, OverviewReportDto } from "@/lib/client/types";

const statusTone: Record<string, "neutral" | "success" | "danger" | "warning" | "info"> = {
  NOT_STARTED: "neutral",
  IN_PROGRESS: "info",
  PAUSED: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
};

export default function ReportsPage() {
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewReportDto | null>(null);
  const [goalsReport, setGoalsReport] = useState<GoalsReportDto | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const range =
      preset === "custom" && customFrom && customTo
        ? { from: new Date(customFrom), to: new Date(customTo) }
        : computePeriodRange(preset);
    const params = new URLSearchParams({ from: range.from.toISOString(), to: range.to.toISOString() });
    const [o, g] = await Promise.all([
      api.get<OverviewReportDto>(`/api/reports/overview?${params.toString()}`),
      api.get<GoalsReportDto>("/api/reports/goals"),
    ]);
    setOverview(o);
    setGoalsReport(g);
    setLoading(false);
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !overview) return <LoadingBlock />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Báo cáo & thống kê</h1>
        <PeriodPicker
          value={preset}
          onChange={setPreset}
          customFrom={customFrom}
          customTo={customTo}
          onCustomChange={(f, t) => {
            setCustomFrom(f);
            setCustomTo(t);
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-400">Tổng thu</p>
          <p className="text-xl font-bold text-emerald-600">{formatVnd(overview.totals.totalIncome)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-400">Tổng chi</p>
          <p className="text-xl font-bold text-red-600">{formatVnd(overview.totals.totalExpense)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-400">Thu nhập ròng</p>
          <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{formatVnd(overview.totals.netIncome)}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Xu hướng thu chi theo ngày</h2>
        <TrendAreaChart data={overview.dailyTrend} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Cơ cấu chi tiêu theo danh mục</h2>
          <CategoryPieChart
            items={overview.expenseByCategory.map((c) => ({
              name: c.category?.name ?? "Khác",
              value: Number(c.total),
              color: c.category?.color,
            }))}
          />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Nguồn thu nhập</h2>
          <CategoryPieChart
            items={overview.incomeByCategory.map((c) => ({
              name: c.category?.name ?? "Khác",
              value: Number(c.total),
              color: c.category?.color,
            }))}
          />
        </div>
      </div>

      {goalsReport && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Báo cáo mục tiêu</h2>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <MiniStat label="Tổng số" value={goalsReport.totalGoals} />
            <MiniStat label="Hoàn thành" value={goalsReport.completedGoals} tone="success" />
            <MiniStat label="Đúng tiến độ" value={goalsReport.onTrackGoals} tone="info" />
            <MiniStat label="Chậm tiến độ" value={goalsReport.behindGoals} tone="warning" />
            <MiniStat label="Quá hạn" value={goalsReport.overdueGoals} tone="danger" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2">Mục tiêu</th>
                  <th className="py-2">Loại</th>
                  <th className="py-2">Trạng thái</th>
                  <th className="py-2 text-right">Tiến độ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {goalsReport.goals.map((g) => (
                  <tr key={g.goal.id}>
                    <td className="py-2 font-medium text-slate-700 dark:text-slate-200">{g.goal.name}</td>
                    <td className="py-2 text-slate-500 dark:text-slate-400">{goalTypeLabels[g.goal.type]}</td>
                    <td className="py-2">
                      <Badge tone={statusTone[g.goal.status]}>{goalStatusLabels[g.goal.status]}</Badge>
                      {g.isOverdue && (
                        <span className="ml-1">
                          <Badge tone="danger">Quá hạn</Badge>
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right font-semibold text-slate-700 dark:text-slate-200">
                      {Number(g.progress.progressPercent).toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, tone = "neutral" }: { label: string; value: number; tone?: "neutral" | "success" | "info" | "warning" | "danger" }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
      <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{value}</p>
      <p className="mt-0.5">
        <Badge tone={tone}>{label}</Badge>
      </p>
    </div>
  );
}
