import { Decimal } from "decimal.js";
import { clampPercent } from "../../money";
import type { TimeBasedGoalInput, GoalProgressResult } from "./types";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Mục tiêu thời gian (§7.6). Tách biệt rõ:
 *  - elapsedCalendarPercent: % thời gian lịch đã trôi qua giữa startDate và endDateExpected.
 *  - completionPercent: % số buổi/ngày thực tế đã hoàn thành so với targetCount.
 * Nếu có targetCount, đây là "tiến độ" chính thức (phản ánh nỗ lực thực tế, không phải thời gian trôi qua).
 * Nếu không có targetCount (chỉ theo dõi theo lịch), dùng elapsedCalendarPercent làm tiến độ chính.
 */
export function calculateTimeBasedGoalProgress(input: TimeBasedGoalInput): GoalProgressResult {
  const now = input.now ?? new Date();

  let elapsedCalendarPercent: Decimal | null = null;
  let daysElapsed: number | null = null;
  let daysRemaining: number | null = null;
  if (input.endDateExpected) {
    const totalMs = input.endDateExpected.getTime() - input.startDate.getTime();
    const elapsedMs = now.getTime() - input.startDate.getTime();
    daysElapsed = Math.max(0, Math.floor(elapsedMs / MS_PER_DAY));
    daysRemaining = Math.ceil((input.endDateExpected.getTime() - now.getTime()) / MS_PER_DAY);
    elapsedCalendarPercent = totalMs > 0 ? clampPercent(new Decimal(elapsedMs).dividedBy(totalMs).times(100)) : new Decimal(100);
  }

  const hasTargetCount = input.targetCount !== null && input.targetCount > 0;
  const completionPercent = hasTargetCount
    ? clampPercent(new Decimal(input.completedCount).dividedBy(input.targetCount as number).times(100))
    : input.completedCount > 0
      ? new Decimal(100)
      : new Decimal(0);

  const progressPercent = hasTargetCount ? completionPercent : elapsedCalendarPercent ?? new Decimal(0);

  const missedSessions =
    hasTargetCount && daysElapsed !== null
      ? Math.max(0, Math.min(daysElapsed, input.targetCount as number) - input.completedCount)
      : null;

  return {
    progressPercent,
    actualValueRaw: new Decimal(input.completedCount),
    isOverTarget: hasTargetCount ? input.completedCount > (input.targetCount as number) : false,
    details: {
      elapsedCalendarPercent,
      completionPercent,
      daysElapsed,
      daysRemaining,
      missedSessions,
    },
  };
}
