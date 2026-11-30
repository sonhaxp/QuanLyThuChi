import { prisma } from "../prisma";
import { toDecimal } from "../money";
import {
  comparePeriods,
  computeCategoryBreakdown,
  computeOverviewTotals,
} from "./report-calculations";

export interface ReportPeriod {
  from: Date;
  to: Date;
}

function previousPeriodOf(period: ReportPeriod): ReportPeriod {
  const durationMs = period.to.getTime() - period.from.getTime();
  return { from: new Date(period.from.getTime() - durationMs), to: new Date(period.from.getTime()) };
}

export async function getOverviewReport(userId: string, period: ReportPeriod) {
  const previous = previousPeriodOf(period);

  const [currentTxs, previousTxs] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, occurredAt: { gte: period.from, lte: period.to } },
      select: { type: true, amount: true, categoryId: true, occurredAt: true },
    }),
    prisma.transaction.findMany({
      where: { userId, occurredAt: { gte: previous.from, lt: previous.to } },
      select: { type: true, amount: true, categoryId: true },
    }),
  ]);

  const mapTx = (t: { type: "INCOME" | "EXPENSE" | "TRANSFER"; amount: unknown; categoryId: string | null }) => ({
    type: t.type,
    amount: toDecimal(t.amount as never),
    categoryId: t.categoryId,
  });

  const current = currentTxs.map(mapTx);
  const prev = previousTxs.map(mapTx);

  const totals = computeOverviewTotals(current);
  const previousTotals = computeOverviewTotals(prev);
  const comparison = comparePeriods(totals, previousTotals);
  const expenseByCategory = computeCategoryBreakdown(current, "EXPENSE");
  const incomeByCategory = computeCategoryBreakdown(current, "INCOME");

  const categoryIds = [
    ...new Set([...expenseByCategory, ...incomeByCategory].map((c) => c.categoryId).filter(Boolean) as string[]),
  ];
  const categories = categoryIds.length
    ? await prisma.category.findMany({ where: { id: { in: categoryIds } } })
    : [];
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  // Xu hướng theo ngày trong kỳ, phục vụ biểu đồ thu/chi theo thời gian.
  const dailyTrend = buildDailyTrend(currentTxs.map((t) => ({ ...t, amount: toDecimal(t.amount as never) })));

  return {
    period,
    totals,
    previousTotals,
    comparison,
    expenseByCategory: expenseByCategory.map((c) => ({
      ...c,
      category: c.categoryId ? (categoryById.get(c.categoryId) ?? null) : null,
    })),
    incomeByCategory: incomeByCategory.map((c) => ({
      ...c,
      category: c.categoryId ? (categoryById.get(c.categoryId) ?? null) : null,
    })),
    dailyTrend,
  };
}

function buildDailyTrend(
  transactions: Array<{ type: "INCOME" | "EXPENSE" | "TRANSFER"; amount: ReturnType<typeof toDecimal>; occurredAt: Date }>
) {
  const byDay = new Map<string, { date: string; income: number; expense: number }>();
  for (const t of transactions) {
    if (t.type === "TRANSFER") continue;
    const key = t.occurredAt.toISOString().slice(0, 10);
    const entry = byDay.get(key) ?? { date: key, income: 0, expense: 0 };
    if (t.type === "INCOME") entry.income += t.amount.toNumber();
    else entry.expense += t.amount.toNumber();
    byDay.set(key, entry);
  }
  return Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export async function getGoalsReport(userId: string) {
  const { listGoals } = await import("./goal.service");
  const summaries = await listGoals(userId);

  const total = summaries.length;
  const completed = summaries.filter((s) => s.goal.status === "COMPLETED").length;
  const overdue = summaries.filter((s) => s.isOverdue).length;
  const onTrack = summaries.filter(
    (s) => !s.isOverdue && s.goal.status === "IN_PROGRESS" && s.progress.progressPercent.toNumber() >= 50
  ).length;
  const behind = summaries.filter(
    (s) => !s.isOverdue && s.goal.status === "IN_PROGRESS" && s.progress.progressPercent.toNumber() < 50
  ).length;

  return {
    totalGoals: total,
    completedGoals: completed,
    overdueGoals: overdue,
    onTrackGoals: onTrack,
    behindGoals: behind,
    goals: summaries,
  };
}
