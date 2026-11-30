import { Decimal } from "decimal.js";
import { clampPercent, sumDecimal } from "../../money";
import type { TaskBasedGoalInput, GoalProgressResult } from "./types";

/**
 * Mục tiêu công việc (§7.4). Loại bỏ task CANCELLED khỏi cả tử số và mẫu số.
 * Mẫu số = 0 (chưa có task hoặc toàn bộ bị hủy) ⇒ progress = 0.
 */
export function calculateTaskBasedGoalProgress(input: TaskBasedGoalInput): GoalProgressResult {
  const activeTasks = input.tasks.filter((t) => t.status !== "CANCELLED");
  const totalWeight = sumDecimal(activeTasks.map((t) => t.weight));
  const doneWeight = sumDecimal(activeTasks.filter((t) => t.status === "DONE").map((t) => t.weight));

  const progressPercent = totalWeight.greaterThan(0)
    ? clampPercent(doneWeight.dividedBy(totalWeight).times(100))
    : new Decimal(0);

  return {
    progressPercent,
    actualValueRaw: doneWeight,
    isOverTarget: false,
    details: {
      totalWeight,
      doneWeight,
      totalTasks: activeTasks.length,
      doneTasks: activeTasks.filter((t) => t.status === "DONE").length,
      cancelledTasks: input.tasks.length - activeTasks.length,
    },
  };
}
