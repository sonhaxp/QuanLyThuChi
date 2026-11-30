import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { calculateFinancialGoalProgress } from "../lib/services/goal-progress/financial";
import type { FinancialGoalInput } from "../lib/services/goal-progress/types";

function makeInput(overrides: Partial<FinancialGoalInput> = {}): FinancialGoalInput {
  return {
    kind: "FINANCIAL",
    targetValue: new Decimal(30_000_000),
    financialMetric: "REVENUE",
    customActualValue: null,
    allocations: [],
    budgets: [],
    ...overrides,
  };
}

describe("calculateFinancialGoalProgress — mục tiêu Grab (§7.3)", () => {
  it("tính đúng doanh thu, chi phí, thu nhập ròng và % tiến độ từ các giao dịch được phân bổ", () => {
    const input = makeInput({
      allocations: [
        { transactionType: "INCOME", allocatedAmount: new Decimal(500_000), countsTowardProgress: true },
        {
          transactionType: "EXPENSE",
          allocatedAmount: new Decimal(70_000),
          countsTowardProgress: true,
          categoryId: "xang",
        },
        {
          transactionType: "EXPENSE",
          allocatedAmount: new Decimal(100_000),
          countsTowardProgress: true,
          categoryId: "bao-duong",
        },
      ],
    });

    const result = calculateFinancialGoalProgress(input);

    expect(result.details.revenue).toEqual(new Decimal(500_000));
    expect(result.details.cost).toEqual(new Decimal(170_000));
    expect(result.details.netIncome).toEqual(new Decimal(330_000));
    // progress = 500.000 / 30.000.000 * 100 ≈ 1.6667%
    expect(result.progressPercent.toFixed(4)).toBe("1.6667");
    expect(result.isOverTarget).toBe(false);
  });

  it("tiền xăng (chi phí) không được cộng vào doanh thu dùng tính tiến độ (§3.6)", () => {
    const input = makeInput({
      financialMetric: "REVENUE",
      allocations: [
        { transactionType: "INCOME", allocatedAmount: new Decimal(500_000), countsTowardProgress: true },
        { transactionType: "EXPENSE", allocatedAmount: new Decimal(70_000), countsTowardProgress: true },
      ],
    });
    const result = calculateFinancialGoalProgress(input);
    // Doanh thu dùng tính tiến độ chỉ gồm khoản INCOME, không bị trừ bởi chi phí xăng.
    expect(result.details.revenue).toEqual(new Decimal(500_000));
  });

  it("allocation có countsTowardProgress=false không ảnh hưởng actualValue (đóng góp vào mục tiêu nhưng không tính tiến độ)", () => {
    const input = makeInput({
      allocations: [
        { transactionType: "INCOME", allocatedAmount: new Decimal(500_000), countsTowardProgress: true },
        { transactionType: "INCOME", allocatedAmount: new Decimal(1_000_000), countsTowardProgress: false },
      ],
    });
    const result = calculateFinancialGoalProgress(input);
    expect(result.details.revenue).toEqual(new Decimal(500_000));
  });

  it("giới hạn % hiển thị 0-100 nhưng vẫn lưu actualValueRaw vượt mục tiêu", () => {
    const input = makeInput({
      targetValue: new Decimal(100_000),
      allocations: [
        { transactionType: "INCOME", allocatedAmount: new Decimal(134_000), countsTowardProgress: true },
      ],
    });
    const result = calculateFinancialGoalProgress(input);
    expect(result.progressPercent.toNumber()).toBe(100);
    expect(result.actualValueRaw?.toNumber()).toBe(134_000);
    expect(result.isOverTarget).toBe(true);
  });

  it("mục tiêu có giá trị bằng 0: chưa đạt gì ⇒ progress 0%, đã có thực thu dương ⇒ 100%", () => {
    const zeroTargetNoRevenue = calculateFinancialGoalProgress(makeInput({ targetValue: new Decimal(0) }));
    expect(zeroTargetNoRevenue.progressPercent.toNumber()).toBe(0);

    const zeroTargetWithRevenue = calculateFinancialGoalProgress(
      makeInput({
        targetValue: new Decimal(0),
        allocations: [
          { transactionType: "INCOME", allocatedAmount: new Decimal(10_000), countsTowardProgress: true },
        ],
      })
    );
    expect(zeroTargetWithRevenue.progressPercent.toNumber()).toBe(100);
  });

  it("chưa có giao dịch nào ⇒ revenue/cost/netIncome = 0, progress = 0%", () => {
    const result = calculateFinancialGoalProgress(makeInput());
    expect(result.details.revenue).toEqual(new Decimal(0));
    expect(result.details.cost).toEqual(new Decimal(0));
    expect(result.progressPercent.toNumber()).toBe(0);
  });

  it("giá trị thực tế âm do điều chỉnh (hoàn tiền vượt doanh thu) khi dùng NET_INCOME", () => {
    const result = calculateFinancialGoalProgress(
      makeInput({
        financialMetric: "NET_INCOME",
        allocations: [
          { transactionType: "INCOME", allocatedAmount: new Decimal(100_000), countsTowardProgress: true },
          { transactionType: "EXPENSE", allocatedAmount: new Decimal(250_000), countsTowardProgress: true },
        ],
      })
    );
    expect(result.details.netIncome).toEqual(new Decimal(-150_000));
    expect(result.actualValueRaw?.toNumber()).toBe(-150_000);
    expect(result.progressPercent.toNumber()).toBe(0); // clamp min 0
  });

  it("tính tỷ lệ chi phí/doanh thu và cảnh báo vượt ngân sách theo danh mục", () => {
    const result = calculateFinancialGoalProgress(
      makeInput({
        allocations: [
          { transactionType: "INCOME", allocatedAmount: new Decimal(1_000_000), countsTowardProgress: true },
          {
            transactionType: "EXPENSE",
            allocatedAmount: new Decimal(2_500_000),
            countsTowardProgress: true,
            categoryId: "xang",
          },
        ],
        budgets: [{ categoryId: "xang", budgetAmount: new Decimal(2_000_000) }],
      })
    );
    expect(result.details.costRatioPercent).toEqual(new Decimal(250));
    const budgetUsage = result.details.budgetUsage as Array<{ isOverBudget: boolean; categoryId: string }>;
    expect(budgetUsage[0].isOverBudget).toBe(true);
    expect(budgetUsage[0].categoryId).toBe("xang");
  });
});
