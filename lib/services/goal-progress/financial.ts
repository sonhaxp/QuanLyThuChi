import { Decimal } from "decimal.js";
import { clampPercent, safeRatioPercent, sumDecimal } from "../../money";
import type { FinancialGoalInput, GoalProgressResult } from "./types";

/**
 * Mục tiêu Financial (§7.3 PHASE1-ARCHITECTURE.md).
 *
 * revenue   = Σ allocatedAmount (INCOME,  countsTowardProgress = true)
 * cost      = Σ allocatedAmount (EXPENSE, countsTowardProgress = true)
 * netIncome = revenue − cost
 * actualValue tùy financialMetric: REVENUE | NET_INCOME | ACCUMULATED_AMOUNT (thủ công) | CUSTOM (thủ công)
 * progressPercent = targetValue > 0 ? clamp(actualValue/targetValue*100) : (actualValue>0 ? 100 : 0)
 */
export function calculateFinancialGoalProgress(input: FinancialGoalInput): GoalProgressResult {
  const countedAllocations = input.allocations.filter((a) => a.countsTowardProgress);

  const revenue = sumDecimal(
    countedAllocations.filter((a) => a.transactionType === "INCOME").map((a) => a.allocatedAmount)
  );
  const cost = sumDecimal(
    countedAllocations.filter((a) => a.transactionType === "EXPENSE").map((a) => a.allocatedAmount)
  );
  const netIncome = revenue.minus(cost);

  let actualValue: Decimal;
  switch (input.financialMetric) {
    case "REVENUE":
      actualValue = revenue;
      break;
    case "NET_INCOME":
      actualValue = netIncome;
      break;
    case "ACCUMULATED_AMOUNT":
    case "CUSTOM":
      actualValue = input.customActualValue ?? new Decimal(0);
      break;
    default:
      actualValue = new Decimal(0);
  }

  const target = input.targetValue;
  const hasPositiveTarget = target !== null && target.greaterThan(0);
  const progressPercent = hasPositiveTarget
    ? clampPercent(actualValue.dividedBy(target as Decimal).times(100))
    : actualValue.greaterThan(0)
      ? new Decimal(100)
      : new Decimal(0);

  const isOverTarget = hasPositiveTarget ? actualValue.greaterThan(target as Decimal) : false;

  // Chi phí thực tế trong toàn bộ danh mục mục tiêu (dùng tất cả allocation EXPENSE,
  // kể cả loại không tính vào tiến độ, vì ngân sách theo dõi chi phí thực chi — không phải tiến độ).
  const allExpenseAllocations = input.allocations.filter((a) => a.transactionType === "EXPENSE");
  const budgetUsage = input.budgets.map((budget) => {
    const used = sumDecimal(
      allExpenseAllocations
        .filter((a) => a.categoryId === budget.categoryId)
        .map((a) => a.allocatedAmount)
    );
    return {
      categoryId: budget.categoryId,
      budgetAmount: budget.budgetAmount,
      used,
      remaining: budget.budgetAmount.minus(used),
      isOverBudget: used.greaterThan(budget.budgetAmount),
      usedPercent: safeRatioPercent(used, budget.budgetAmount),
    };
  });

  return {
    progressPercent,
    actualValueRaw: actualValue,
    isOverTarget,
    details: {
      revenue,
      cost,
      netIncome,
      costRatioPercent: safeRatioPercent(cost, revenue),
      profitRatioPercent: safeRatioPercent(netIncome, revenue),
      budgetUsage,
    },
  };
}
