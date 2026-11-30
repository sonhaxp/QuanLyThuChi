import type { GoalProgressInput, GoalProgressResult, GoalStatusLiteral } from "./types";
import { calculateFinancialGoalProgress } from "./financial";
import { calculateTaskBasedGoalProgress } from "./task-based";
import { calculateQuantityBasedGoalProgress } from "./quantity-based";
import { calculateTimeBasedGoalProgress } from "./time-based";
import { calculateManualGoalProgress } from "./manual";
import { calculateCompositeGoalProgress } from "./composite";

/**
 * Factory tính tiến độ mục tiêu — strategy pattern theo `kind` (GoalType).
 * Không hard-code 1 công thức chung: mỗi loại mục tiêu có 1 calculator riêng, dễ mở rộng thêm loại mới.
 */
export function calculateGoalProgress(input: GoalProgressInput): GoalProgressResult {
  switch (input.kind) {
    case "FINANCIAL":
      return calculateFinancialGoalProgress(input);
    case "TASK_BASED":
      return calculateTaskBasedGoalProgress(input);
    case "QUANTITY_BASED":
      return calculateQuantityBasedGoalProgress(input);
    case "TIME_BASED":
      return calculateTimeBasedGoalProgress(input);
    case "MANUAL":
      return calculateManualGoalProgress(input);
    case "COMPOSITE":
      return calculateCompositeGoalProgress(input);
    default: {
      const exhaustiveCheck: never = input;
      throw new Error(`Loại mục tiêu không được hỗ trợ: ${JSON.stringify(exhaustiveCheck)}`);
    }
  }
}

/**
 * Trạng thái "Quá hạn" (§7.9) được tính động khi đọc, không lưu cứng trong DB để tránh lệch dữ liệu
 * khi deadline hoặc tiến độ thay đổi.
 */
export function isGoalOverdue(params: {
  status: GoalStatusLiteral;
  endDateExpected: Date | null;
  progressPercent: number | import("decimal.js").Decimal;
  now?: Date;
}): boolean {
  if (params.status === "COMPLETED" || params.status === "CANCELLED") return false;
  if (!params.endDateExpected) return false;
  const now = params.now ?? new Date();
  const progress =
    typeof params.progressPercent === "number" ? params.progressPercent : params.progressPercent.toNumber();
  return params.endDateExpected.getTime() < now.getTime() && progress < 100;
}

export * from "./types";
export { calculateFinancialGoalProgress } from "./financial";
export { calculateTaskBasedGoalProgress } from "./task-based";
export { calculateQuantityBasedGoalProgress } from "./quantity-based";
export { calculateTimeBasedGoalProgress } from "./time-based";
export { calculateManualGoalProgress } from "./manual";
export { calculateCompositeGoalProgress } from "./composite";
