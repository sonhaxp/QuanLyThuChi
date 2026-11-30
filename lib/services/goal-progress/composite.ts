import { Decimal } from "decimal.js";
import { clampPercent, sumDecimal } from "../../money";
import type { CompositeGoalInput, GoalProgressResult } from "./types";

/**
 * Mục tiêu tổng hợp (§7.8). Con bị CANCELLED không tham gia tính toán.
 * progress = Σ(childProgress_clamped × weight) / Σ weight; tổng weight = 0 ⇒ 0.
 */
export function calculateCompositeGoalProgress(input: CompositeGoalInput): GoalProgressResult {
  const activeChildren = input.children.filter((c) => c.status !== "CANCELLED");
  const totalWeight = sumDecimal(activeChildren.map((c) => c.weight));

  const weightedSum = sumDecimal(
    activeChildren.map((c) => clampPercent(c.progressPercent).times(c.weight))
  );

  const progressPercent = totalWeight.greaterThan(0)
    ? clampPercent(weightedSum.dividedBy(totalWeight))
    : new Decimal(0);

  return {
    progressPercent,
    actualValueRaw: null,
    isOverTarget: false,
    details: {
      childCount: activeChildren.length,
      totalWeight,
    },
  };
}
