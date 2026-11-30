import { Decimal } from "decimal.js";
import { clampPercent } from "../../money";
import type { ManualGoalInput, GoalProgressResult } from "./types";

/** Mục tiêu thủ công (§7.7): người dùng tự nhập % tiến độ, lưu actualValue gốc không clamp. */
export function calculateManualGoalProgress(input: ManualGoalInput): GoalProgressResult {
  const raw = input.manualProgressValue ?? new Decimal(0);
  return {
    progressPercent: clampPercent(raw),
    actualValueRaw: raw,
    isOverTarget: raw.greaterThan(100),
    details: {},
  };
}
