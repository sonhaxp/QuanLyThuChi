import { Decimal } from "decimal.js";
import { clampPercent } from "../../money";
import type { QuantityBasedGoalInput, GoalProgressResult } from "./types";

/**
 * Mục tiêu số lượng (§7.5). targetValue <= 0 ⇒ progress = 100% nếu đã có giá trị dương, ngược lại 0%.
 */
export function calculateQuantityBasedGoalProgress(input: QuantityBasedGoalInput): GoalProgressResult {
  const hasPositiveTarget = input.targetValue.greaterThan(0);
  const progressPercent = hasPositiveTarget
    ? clampPercent(input.currentValue.dividedBy(input.targetValue).times(100))
    : input.currentValue.greaterThan(0)
      ? new Decimal(100)
      : new Decimal(0);

  const remaining = Decimal.max(input.targetValue.minus(input.currentValue), 0);
  const isOverTarget = hasPositiveTarget && input.currentValue.greaterThan(input.targetValue);

  return {
    progressPercent,
    actualValueRaw: input.currentValue,
    isOverTarget,
    details: { remaining, targetValue: input.targetValue },
  };
}
