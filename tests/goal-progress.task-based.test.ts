import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { calculateTaskBasedGoalProgress } from "../lib/services/goal-progress/task-based";

describe("calculateTaskBasedGoalProgress — mục tiêu công việc theo trọng số (§7.4)", () => {
  it("tính tiến độ theo tổng trọng số công việc hoàn thành / tổng trọng số tất cả công việc", () => {
    const result = calculateTaskBasedGoalProgress({
      kind: "TASK_BASED",
      tasks: [
        { status: "DONE", weight: new Decimal(3) },
        { status: "DONE", weight: new Decimal(2) },
        { status: "IN_PROGRESS", weight: new Decimal(3) },
        { status: "NOT_STARTED", weight: new Decimal(2) },
      ],
    });
    // (3+2) / (3+2+3+2) = 5/10 = 50%
    expect(result.progressPercent.toNumber()).toBe(50);
  });

  it("không tính công việc đã hủy vào mẫu số tiến độ", () => {
    const result = calculateTaskBasedGoalProgress({
      kind: "TASK_BASED",
      tasks: [
        { status: "DONE", weight: new Decimal(1) },
        { status: "CANCELLED", weight: new Decimal(9) },
      ],
    });
    // Nếu tính cả cancelled: 1/10=10%. Đúng ra phải là 1/1=100% vì cancelled bị loại khỏi mẫu số.
    expect(result.progressPercent.toNumber()).toBe(100);
  });

  it("chưa có công việc nào (mẫu số = 0) ⇒ tiến độ 0%, không lỗi chia cho 0", () => {
    const result = calculateTaskBasedGoalProgress({ kind: "TASK_BASED", tasks: [] });
    expect(result.progressPercent.toNumber()).toBe(0);
  });

  it("tất cả công việc đều bị hủy ⇒ tiến độ 0%", () => {
    const result = calculateTaskBasedGoalProgress({
      kind: "TASK_BASED",
      tasks: [
        { status: "CANCELLED", weight: new Decimal(5) },
        { status: "CANCELLED", weight: new Decimal(5) },
      ],
    });
    expect(result.progressPercent.toNumber()).toBe(0);
  });

  it("thay đổi trọng số công việc làm thay đổi tiến độ tương ứng", () => {
    const before = calculateTaskBasedGoalProgress({
      kind: "TASK_BASED",
      tasks: [
        { status: "DONE", weight: new Decimal(1) },
        { status: "NOT_STARTED", weight: new Decimal(1) },
      ],
    });
    expect(before.progressPercent.toNumber()).toBe(50);

    const afterReweight = calculateTaskBasedGoalProgress({
      kind: "TASK_BASED",
      tasks: [
        { status: "DONE", weight: new Decimal(4) },
        { status: "NOT_STARTED", weight: new Decimal(1) },
      ],
    });
    expect(afterReweight.progressPercent.toNumber()).toBe(80);
  });
});
