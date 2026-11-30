import { Decimal } from "decimal.js";
import { toDecimal } from "../money";

export interface WalletBalanceTransaction {
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  walletId: string;
  toWalletId: string | null;
  amount: Decimal;
}

/**
 * Công thức số dư ví (§7.1 PHASE1-ARCHITECTURE.md):
 * currentBalance = initialBalance + Σ INCOME(wallet) + Σ TRANSFER-in(wallet)
 *                                  − Σ EXPENSE(wallet) − Σ TRANSFER-out(wallet)
 * `transactions` phải là tập hợp mọi giao dịch có walletId HOẶC toWalletId = walletId.
 */
export function computeWalletBalance(
  walletId: string,
  initialBalance: Decimal,
  transactions: WalletBalanceTransaction[]
): Decimal {
  return transactions.reduce<Decimal>((balance, t) => {
    if (t.type === "INCOME" && t.walletId === walletId) return balance.plus(t.amount);
    if (t.type === "EXPENSE" && t.walletId === walletId) return balance.minus(t.amount);
    if (t.type === "TRANSFER") {
      let next = balance;
      if (t.walletId === walletId) next = next.minus(t.amount);
      if (t.toWalletId === walletId) next = next.plus(t.amount);
      return next;
    }
    return balance;
  }, toDecimal(initialBalance));
}
