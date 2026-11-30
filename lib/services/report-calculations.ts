import { Decimal } from "decimal.js";
import { sumDecimal } from "../money";

export interface ReportTransaction {
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: Decimal;
  categoryId: string | null;
}

export interface OverviewTotals {
  totalIncome: Decimal;
  totalExpense: Decimal;
  netIncome: Decimal;
}

/**
 * Tổng hợp báo cáo tài chính theo kỳ (§7.2). TRANSFER không được cộng vào tổng thu/chi.
 */
export function computeOverviewTotals(transactions: ReportTransaction[]): OverviewTotals {
  const totalIncome = sumDecimal(
    transactions.filter((t) => t.type === "INCOME").map((t) => t.amount)
  );
  const totalExpense = sumDecimal(
    transactions.filter((t) => t.type === "EXPENSE").map((t) => t.amount)
  );
  return { totalIncome, totalExpense, netIncome: totalIncome.minus(totalExpense) };
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  total: Decimal;
}

/** Cơ cấu chi tiêu/thu nhập theo danh mục cho 1 loại giao dịch (INCOME hoặc EXPENSE). */
export function computeCategoryBreakdown(
  transactions: ReportTransaction[],
  type: "INCOME" | "EXPENSE"
): CategoryBreakdownItem[] {
  const byCategory = new Map<string | null, Decimal>();
  for (const t of transactions) {
    if (t.type !== type) continue;
    const key = t.categoryId;
    byCategory.set(key, (byCategory.get(key) ?? new Decimal(0)).plus(t.amount));
  }
  return Array.from(byCategory.entries()).map(([categoryId, total]) => ({ categoryId, total }));
}

export function comparePeriods(current: OverviewTotals, previous: OverviewTotals) {
  const diff = (a: Decimal, b: Decimal) => a.minus(b);
  const pct = (a: Decimal, b: Decimal) => (b.isZero() ? (a.isZero() ? new Decimal(0) : new Decimal(100)) : diff(a, b).dividedBy(b.abs()).times(100));
  return {
    incomeChange: diff(current.totalIncome, previous.totalIncome),
    incomeChangePercent: pct(current.totalIncome, previous.totalIncome),
    expenseChange: diff(current.totalExpense, previous.totalExpense),
    expenseChangePercent: pct(current.totalExpense, previous.totalExpense),
    netIncomeChange: diff(current.netIncome, previous.netIncome),
  };
}
