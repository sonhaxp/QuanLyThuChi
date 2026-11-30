import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { calculateQuantityBasedGoalProgress } from "../lib/services/goal-progress/quantity-based";
import { calculateTimeBasedGoalProgress } from "../lib/services/goal-progress/time-based";
import { calculateManualGoalProgress } from "../lib/services/goal-progress/manual";
import { calculateCompositeGoalProgress } from "../lib/services/goal-progress/composite";

describe("calculateQuantityBasedGoalProgress (§7.5)", () => {
  it("tính % hoàn thành và số lượng còn thiếu", () => {
    const result = calculateQuantityBasedGoalProgress({
      kind: "QUANTITY_BASED",
      currentValue: new Decimal(12),
      targetValue: new Decimal(20),
    });
    expect(result.progressPercent.toNumber()).toBe(60);
    expect(result.details.remaining).toEqual(new Decimal(8));
  });

  it("giá trị thực tế vượt mục tiêu: progress clamp 100% nhưng actualValueRaw giữ nguyên", () => {
    const result = calculateQuantityBasedGoalProgress({
      kind: "QUANTITY_BASED",
      currentValue: new Decimal(25),
      targetValue: new Decimal(20),
    });
    expect(result.progressPercent.toNumber()).toBe(100);
    expect(result.actualValueRaw?.toNumber()).toBe(25);
    expect(result.isOverTarget).toBe(true);
    expect(result.details.remaining).toEqual(new Decimal(0));
  });

  it("targetValue = 0: chưa có giá trị ⇒ 0%, có giá trị dương ⇒ 100%", () => {
    expect(
      calculateQuantityBasedGoalProgress({
        kind: "QUANTITY_BASED",
        currentValue: new Decimal(0),
        targetValue: new Decimal(0),
      }).progressPercent.toNumber()
    ).toBe(0);

    expect(
      calculateQuantityBasedGoalProgress({
        kind: "QUANTITY_BASED",
        currentValue: new Decimal(5),
        targetValue: new Decimal(0),
      }).progressPercent.toNumber()
    ).toBe(100);
  });
});

describe("calculateTimeBasedGoalProgress (§7.6)", () => {
  it("phân biệt % thời gian lịch trôi qua và % số buổi thực tế hoàn thành", () => {
    const result = calculateTimeBasedGoalProgress({
      kind: "TIME_BASED",
      startDate: new Date("2026-01-01T00:00:00Z"),
      endDateExpected: new Date("2026-01-31T00:00:00Z"), // 30 ngày
      targetCount: 30,
      completedCount: 10,
      now: new Date("2026-01-16T00:00:00Z"), // 15 ngày đã trôi qua
    });
    expect(result.details.elapsedCalendarPercent).toBeDefined();
    const elapsed = result.details.elapsedCalendarPercent as Decimal;
    expect(elapsed.toNumber()).toBe(50); // 15/30 ngày
    // tiến độ chính dựa trên số buổi thực tế hoàn thành: 10/30 ≈ 33.33%, không phải thời gian trôi qua
    expect(result.progressPercent.toFixed(2)).toBe("33.33");
  });

  it("không có targetCount: dùng % thời gian lịch trôi qua làm tiến độ chính", () => {
    const result = calculateTimeBasedGoalProgress({
      kind: "TIME_BASED",
      startDate: new Date("2026-01-01T00:00:00Z"),
      endDateExpected: new Date("2026-01-11T00:00:00Z"),
      targetCount: null,
      completedCount: 0,
      now: new Date("2026-01-06T00:00:00Z"),
    });
    expect(result.progressPercent.toNumber()).toBe(50);
  });

  it("số buổi hoàn thành vượt mục tiêu ⇒ isOverTarget = true, progress clamp 100%", () => {
    const result = calculateTimeBasedGoalProgress({
      kind: "TIME_BASED",
      startDate: new Date("2026-01-01T00:00:00Z"),
      endDateExpected: new Date("2026-01-11T00:00:00Z"),
      targetCount: 10,
      completedCount: 12,
      now: new Date("2026-01-20T00:00:00Z"),
    });
    expect(result.progressPercent.toNumber()).toBe(100);
    expect(result.isOverTarget).toBe(true);
  });
});

describe("calculateManualGoalProgress (§7.7)", () => {
  it("clamp % hiển thị 0-100 nhưng actualValueRaw giữ nguyên giá trị người dùng nhập", () => {
    const result = calculateManualGoalProgress({ kind: "MANUAL", manualProgressValue: new Decimal(134) });
    expect(result.progressPercent.toNumber()).toBe(100);
    expect(result.actualValueRaw?.toNumber()).toBe(134);
  });

  it("giá trị âm ⇒ progress 0%", () => {
    const result = calculateManualGoalProgress({ kind: "MANUAL", manualProgressValue: new Decimal(-20) });
    expect(result.progressPercent.toNumber()).toBe(0);
  });

  it("chưa nhập giá trị nào ⇒ mặc định 0%", () => {
    const result = calculateManualGoalProgress({ kind: "MANUAL", manualProgressValue: null });
    expect(result.progressPercent.toNumber()).toBe(0);
  });
});

describe("calculateCompositeGoalProgress (§7.8)", () => {
  it("tính tiến độ cha theo tiến độ và trọng số các mục tiêu con", () => {
    const result = calculateCompositeGoalProgress({
      kind: "COMPOSITE",
      children: [
        { progressPercent: new Decimal(100), weight: new Decimal(2), status: "COMPLETED" },
        { progressPercent: new Decimal(50), weight: new Decimal(1), status: "IN_PROGRESS" },
        { progressPercent: new Decimal(0), weight: new Decimal(1), status: "NOT_STARTED" },
      ],
    });
    // (100*2 + 50*1 + 0*1) / (2+1+1) = 250/4 = 62.5%
    expect(result.progressPercent.toNumber()).toBe(62.5);
  });

  it("mục tiêu con bị hủy không tham gia tính toán", () => {
    const result = calculateCompositeGoalProgress({
      kind: "COMPOSITE",
      children: [
        { progressPercent: new Decimal(100), weight: new Decimal(1), status: "COMPLETED" },
        { progressPercent: new Decimal(0), weight: new Decimal(99), status: "CANCELLED" },
      ],
    });
    expect(result.progressPercent.toNumber()).toBe(100);
  });

  it("tổng trọng số bằng 0 ⇒ tiến độ 0%", () => {
    const result = calculateCompositeGoalProgress({ kind: "COMPOSITE", children: [] });
    expect(result.progressPercent.toNumber()).toBe(0);
  });
});
