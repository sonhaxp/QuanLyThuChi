import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { computeWalletBalance } from "../lib/services/wallet-balance";

describe("computeWalletBalance (§7.1)", () => {
  it("số dư = số dư ban đầu + tổng tiền vào − tổng tiền ra", () => {
    const balance = computeWalletBalance("vi-tien-mat", new Decimal(1_000_000), [
      { type: "INCOME", walletId: "vi-tien-mat", toWalletId: null, amount: new Decimal(5_000_000) },
      { type: "EXPENSE", walletId: "vi-tien-mat", toWalletId: null, amount: new Decimal(2_000_000) },
    ]);
    expect(balance.toNumber()).toBe(4_000_000);
  });

  it("chuyển tiền giữa 2 ví phải nhất quán: ví nguồn giảm, ví đích tăng đúng số tiền", () => {
    const transactions = [
      {
        type: "TRANSFER" as const,
        walletId: "vi-tien-mat",
        toWalletId: "vi-ngan-hang",
        amount: new Decimal(300_000),
      },
    ];
    const fromBalance = computeWalletBalance("vi-tien-mat", new Decimal(1_000_000), transactions);
    const toBalance = computeWalletBalance("vi-ngan-hang", new Decimal(0), transactions);
    expect(fromBalance.toNumber()).toBe(700_000);
    expect(toBalance.toNumber()).toBe(300_000);
  });

  it("chuyển khoản không được cộng vào tổng thu/chi của ví khác không liên quan", () => {
    const transactions = [
      {
        type: "TRANSFER" as const,
        walletId: "vi-tien-mat",
        toWalletId: "vi-ngan-hang",
        amount: new Decimal(300_000),
      },
    ];
    const unrelatedBalance = computeWalletBalance("vi-khac", new Decimal(500_000), transactions);
    expect(unrelatedBalance.toNumber()).toBe(500_000);
  });

  it("chưa có giao dịch nào ⇒ số dư = số dư ban đầu", () => {
    const balance = computeWalletBalance("vi-tien-mat", new Decimal(123_456), []);
    expect(balance.toNumber()).toBe(123_456);
  });
});
