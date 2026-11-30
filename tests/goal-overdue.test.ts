import { describe, expect, it } from "vitest";
import { isGoalOverdue } from "../lib/services/goal-progress";

describe("isGoalOverdue (§7.9)", () => {
  it("quá deadline và chưa hoàn thành 100% ⇒ quá hạn", () => {
    expect(
      isGoalOverdue({
        status: "IN_PROGRESS",
        endDateExpected: new Date("2026-01-01"),
        progressPercent: 80,
        now: new Date("2026-02-01"),
      })
    ).toBe(true);
  });

  it("đã hoàn thành 100% dù quá deadline vẫn không tính quá hạn", () => {
    expect(
      isGoalOverdue({
        status: "IN_PROGRESS",
        endDateExpected: new Date("2026-01-01"),
        progressPercent: 100,
        now: new Date("2026-02-01"),
      })
    ).toBe(false);
  });

  it("trạng thái COMPLETED hoặc CANCELLED không bao giờ bị tính quá hạn", () => {
    expect(
      isGoalOverdue({
        status: "COMPLETED",
        endDateExpected: new Date("2026-01-01"),
        progressPercent: 40,
        now: new Date("2026-02-01"),
      })
    ).toBe(false);
    expect(
      isGoalOverdue({
        status: "CANCELLED",
        endDateExpected: new Date("2026-01-01"),
        progressPercent: 0,
        now: new Date("2026-02-01"),
      })
    ).toBe(false);
  });

  it("chưa tới deadline ⇒ không quá hạn", () => {
    expect(
      isGoalOverdue({
        status: "IN_PROGRESS",
        endDateExpected: new Date("2026-06-01"),
        progressPercent: 10,
        now: new Date("2026-02-01"),
      })
    ).toBe(false);
  });

  it("không có deadline (endDateExpected = null) ⇒ không bao giờ quá hạn", () => {
    expect(
      isGoalOverdue({
        status: "IN_PROGRESS",
        endDateExpected: null,
        progressPercent: 0,
        now: new Date("2099-01-01"),
      })
    ).toBe(false);
  });
});
