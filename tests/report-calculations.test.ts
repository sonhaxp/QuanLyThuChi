import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { computeOverviewTotals, computeCategoryBreakdown } from "../lib/services/report-calculations";

describe("computeOverviewTotals (§7.2)", () => {
  it("tính tổng thu, tổng chi và thu nhập ròng, loại trừ giao dịch chuyển khoản", () => {
    const totals = computeOverviewTotals([
      { type: "INCOME", amount: new Decimal(10_000_000), categoryId: "luong" },
      { type: "EXPENSE", amount: new Decimal(3_000_000), categoryId: "an-uong" },
      { type: "TRANSFER", amount: new Decimal(5_000_000), categoryId: null },
    ]);
    expect(totals.totalIncome.toNumber()).toBe(10_000_000);
    expect(totals.totalExpense.toNumber()).toBe(3_000_000);
    expect(totals.netIncome.toNumber()).toBe(7_000_000);
  });

  it("không có giao dịch nào ⇒ tất cả bằng 0", () => {
    const totals = computeOverviewTotals([]);
    expect(totals.totalIncome.toNumber()).toBe(0);
    expect(totals.totalExpense.toNumber()).toBe(0);
    expect(totals.netIncome.toNumber()).toBe(0);
  });
});

describe("computeCategoryBreakdown", () => {
  it("gộp đúng tổng số tiền theo từng danh mục chi", () => {
    const breakdown = computeCategoryBreakdown(
      [
        { type: "EXPENSE", amount: new Decimal(100_000), categoryId: "an-uong" },
        { type: "EXPENSE", amount: new Decimal(50_000), categoryId: "an-uong" },
        { type: "EXPENSE", amount: new Decimal(200_000), categoryId: "di-lai" },
        { type: "INCOME", amount: new Decimal(1_000_000), categoryId: "luong" },
      ],
      "EXPENSE"
    );
    const anUong = breakdown.find((b) => b.categoryId === "an-uong");
    expect(anUong?.total.toNumber()).toBe(150_000);
    expect(breakdown.find((b) => b.categoryId === "luong")).toBeUndefined();
  });
});
