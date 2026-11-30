"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { TrendingUp, TrendingDown, Wallet as WalletIcon, Target, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { formatDateVn } from "@/lib/client/format";
import { computePeriodRange, type PeriodPreset } from "@/lib/client/period";
import { transactionTypeLabels } from "@/lib/client/labels";
import { PeriodPicker } from "@/components/PeriodPicker";
import { LoadingBlock } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import { TrendAreaChart } from "@/components/charts/TrendAreaChart";
import { CategoryPieChart } from "@/components/charts/CategoryPieChart";
import { GoalCard } from "@/components/goals/GoalCard";
import type { GoalsReportDto, OverviewReportDto, TransactionDto, WalletDto } from "@/lib/client/types";

export default function DashboardPage() {
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [wallets, setWallets] = useState<WalletDto[]>([]);
  const [overview, setOverview] = useState<OverviewReportDto | null>(null);
  const [goalsReport, setGoalsReport] = useState<GoalsReportDto | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<TransactionDto[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const range =
      preset === "custom" && customFrom && customTo
        ? { from: new Date(customFrom), to: new Date(customTo) }
        : computePeriodRange(preset);

    const params = new URLSearchParams({ from: range.from.toISOString(), to: range.to.toISOString() });

    const [w, o, g, tx] = await Promise.all([
      api.get<WalletDto[]>("/api/wallets"),
      api.get<OverviewReportDto>(`/api/reports/overview?${params.toString()}`),
      api.get<GoalsReportDto>("/api/reports/goals"),
      api.get<{ items: TransactionDto[] }>("/api/transactions?page=1&pageSize=5"),
    ]);
    setWallets(w);
    setOverview(o);
    setGoalsReport(g);
    setRecentTransactions(tx.items);
    setLoading(false);
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    load();
  }, [load]);

  const totalBalance = wallets.reduce((sum, w) => sum + Number(w.currentBalance), 0);
  const nearDeadlineGoals = (goalsReport?.goals ?? [])
    .filter((g) => g.goal.status === "IN_PROGRESS" && g.goal.endDateExpected)
    .sort((a, b) => new Date(a.goal.endDateExpected!).getTime() - new Date(b.goal.endDateExpected!).getTime())
    .slice(0, 3);

  if (loading || !overview) return <LoadingBlock />;

  const incomeUp = Number(overview.comparison.incomeChangePercent) >= 0;
  const expenseUp = Number(overview.comparison.expenseChangePercent) >= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Tổng quan</h1>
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={<WalletIcon className="h-5 w-5" />}
          label="Tổng số dư các ví"
          value={formatVnd(totalBalance)}
        />
        <SummaryCard
          icon={<ArrowUpRight className="h-5 w-5 text-emerald-600" />}
          label="Tổng thu trong kỳ"
          value={formatVnd(overview.totals.totalIncome)}
          change={overview.comparison.incomeChangePercent}
          changeUp={incomeUp}
        />
        <SummaryCard
          icon={<ArrowDownRight className="h-5 w-5 text-red-600" />}
          label="Tổng chi trong kỳ"
          value={formatVnd(overview.totals.totalExpense)}
          change={overview.comparison.expenseChangePercent}
          changeUp={expenseUp}
          inverse
        />
        <SummaryCard
          icon={Number(overview.totals.netIncome) >= 0 ? <TrendingUp className="h-5 w-5 text-emerald-600" /> : <TrendingDown className="h-5 w-5 text-red-600" />}
          label="Thu nhập ròng trong kỳ"
          value={formatVnd(overview.totals.netIncome)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Thu chi theo ngày</h2>
          <TrendAreaChart data={overview.dailyTrend} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Cơ cấu chi tiêu</h2>
          <CategoryPieChart
            items={overview.expenseByCategory.map((c) => ({
              name: c.category?.name ?? "Khác",
              value: Number(c.total),
              color: c.category?.color,
            }))}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
            <Target className="h-4.5 w-4.5" /> Mục tiêu
          </h2>
          <Link href="/goals" className="text-xs font-medium text-brand-600 hover:underline">
            Xem tất cả
          </Link>
        </div>
        {goalsReport && (
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <MiniStat label="Tổng số" value={goalsReport.totalGoals} />
            <MiniStat label="Hoàn thành" value={goalsReport.completedGoals} tone="success" />
            <MiniStat label="Đúng tiến độ" value={goalsReport.onTrackGoals} tone="info" />
            <MiniStat label="Chậm tiến độ" value={goalsReport.behindGoals} tone="warning" />
            <MiniStat label="Quá hạn" value={goalsReport.overdueGoals} tone="danger" />
          </div>
        )}
        {nearDeadlineGoals.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {nearDeadlineGoals.map((g) => (
              <GoalCard key={g.goal.id} summary={g} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Không có mục tiêu nào sắp đến hạn.</p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100">Giao dịch gần đây</h2>
          <Link href="/transactions" className="text-xs font-medium text-brand-600 hover:underline">
            Xem tất cả
          </Link>
        </div>
        {recentTransactions.length === 0 ? (
          <p className="text-sm text-slate-400">Chưa có giao dịch nào.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-slate-700 dark:text-slate-200">{t.name}</p>
                  <p className="text-xs text-slate-400">
                    {t.category?.name ?? transactionTypeLabels[t.type]} · {t.wallet?.name} · {formatDateVn(t.occurredAt)}
                  </p>
                </div>
                <span
                  className={`font-semibold ${
                    t.type === "INCOME" ? "text-emerald-600" : t.type === "EXPENSE" ? "text-red-600" : "text-slate-500"
                  }`}
                >
                  {t.type === "EXPENSE" ? "-" : t.type === "INCOME" ? "+" : ""}
                  {formatVnd(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  change,
  changeUp,
  inverse,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  change?: string;
  changeUp?: boolean;
  inverse?: boolean;
}) {
  const positive = inverse ? !changeUp : changeUp;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex items-center gap-2 text-slate-400">{icon}<span className="text-xs">{label}</span></div>
      <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
      {change !== undefined && (
        <p className={`mt-1 text-xs font-medium ${positive ? "text-emerald-600" : "text-red-600"}`}>
          {changeUp ? "+" : ""}
          {Number(change).toFixed(1)}% so với kỳ trước
        </p>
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
