import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findRules: vi.fn(),
  findRule: vi.fn(),
  createRule: vi.fn(),
  findCategory: vi.fn(),
  findWallet: vi.fn(),
  findManyTransactions: vi.fn(),
  findTransaction: vi.fn(),
  updateTransaction: vi.fn(),
  deleteAllocations: vi.fn(),
  findAllocationRules: vi.fn(),
  lock: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    transactionRule: { findMany: mocks.findRules, findFirst: mocks.findRule, create: mocks.createRule },
    category: { findFirst: mocks.findCategory },
    wallet: { findFirst: mocks.findWallet },
    transaction: { findMany: mocks.findManyTransactions },
    $transaction: mocks.transaction,
  },
}));

import { applyTransactionRules, loadCompiledRules, matchTransactionRule, previewTransactionRules, saveTransactionRule } from "@/lib/services/transaction-rule.service";
import { prisma } from "@/lib/prisma";

const date = new Date("2026-01-01T00:00:00.000Z");
const category = { id: "cat-1", userId: "user-1", name: "Mua sắm", kind: "EXPENSE", isArchived: false };
const rule = {
  id: "rule-1", userId: "user-1", name: "Shopee", pattern: "NAP VI SHOPEEPAY",
  action: "CATEGORY", categoryId: "cat-1", toWalletId: null,
  category, toWallet: null,
};
const transaction = {
  id: "tx-1", type: "EXPENSE", categoryId: null, walletId: "bank-1",
  name: "Thông báo", note: "Số dư: VND 9999\nNAP VI SHOPEEPAY",
  amount: "10000", occurredAt: date, updatedAt: date, manualGoalAllocation: false,
  wallet: { name: "Ngân hàng" }, _count: { allocations: 0 }, splits: [], allocations: [],
};
const selection = { id: "tx-1", updatedAt: date.toISOString(), ruleId: "rule-1", targetId: "cat-1" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.findRules.mockResolvedValue([rule]);
  mocks.findManyTransactions.mockResolvedValue([transaction]);
  mocks.findTransaction.mockResolvedValue(transaction);
  mocks.findAllocationRules.mockResolvedValue([]);
  mocks.transaction.mockImplementation((fn) => fn({
    transactionRule: { findMany: mocks.findRules },
    transaction: { findFirst: mocks.findTransaction, update: mocks.updateTransaction },
    goalAllocation: { deleteMany: mocks.deleteAllocations },
    goalAllocationRule: { findMany: mocks.findAllocationRules },
    $queryRaw: mocks.lock,
  }));
});

describe("transaction rules", () => {
  it("rejects unsupported regex and targets belonging to another user", async () => {
    const input = { name: "test", pattern: "(?=danger)", action: "CATEGORY" as const, categoryId: "cat-1", priority: 1, enabled: true };
    await expect(saveTransactionRule("user-1", input)).rejects.toThrow(/Regex/);
    mocks.findCategory.mockResolvedValue(null);
    await expect(saveTransactionRule("user-1", { ...input, pattern: "safe" })).rejects.toThrow(/Danh mục/);
    expect(mocks.findCategory).toHaveBeenCalledWith({ where: { id: "cat-1", userId: "user-1" } });
    expect(mocks.createRule).not.toHaveBeenCalled();
    mocks.findWallet.mockResolvedValue(null);
    await expect(saveTransactionRule("user-1", { name: "ATM", pattern: "ATM", action: "TRANSFER", toWalletId: "cash", priority: 1, enabled: true })).rejects.toThrow(/ví tiền mặt/);
    expect(mocks.findWallet).toHaveBeenCalledWith({ where: { id: "cash", userId: "user-1" } });
  });

  it("uses the first applicable rule, respects type and does not match hidden balances", async () => {
    mocks.findRules.mockResolvedValue([
      { ...rule, id: "income", category: { ...category, kind: "INCOME" }, pattern: "SHOPEEPAY" },
      { ...rule, id: "balance", pattern: "9999" },
      rule,
      { ...rule, id: "later" },
    ]);
    const rules = await loadCompiledRules(prisma, "user-1");
    expect(mocks.findRules.mock.calls[0][0]).toMatchObject({
      where: { userId: "user-1", enabled: true },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    expect(matchTransactionRule(rules, "user-1", "EXPENSE", "bank-1", transaction.name, transaction.note)?.rule.id).toBe("rule-1");
  });

  it("previews only eligible transactions and masks historical balances", async () => {
    const preview = await previewTransactionRules("user-1");
    expect(mocks.findManyTransactions.mock.calls[0][0].where).toMatchObject({
      userId: "user-1", categoryId: null, splits: { none: {} },
    });

    expect(preview.matches[0]).toMatchObject({
      id: "tx-1", ruleId: "rule-1", targetId: "cat-1",
      note: "Số dư: ***\nNAP VI SHOPEEPAY", sourceWalletName: "Ngân hàng",
    });
  });

  it("returns a cursor when more eligible history remains", async () => {
    mocks.findManyTransactions.mockResolvedValue(Array.from({ length: 51 }, (_, index) => ({
      ...transaction, id: `tx-${String(index).padStart(2, "0")}`,
    })));
    const preview = await previewTransactionRules("user-1");
    expect(preview.scanned).toBe(50);
    expect(preview.matches).toHaveLength(50);
    expect(preview.nextCursor).toBe("tx-49");
  });

  it("preserves manual allocations when applying a category", async () => {
    mocks.findTransaction.mockResolvedValue({ ...transaction, manualGoalAllocation: true, allocations: [{ id: "manual" }] });
    const result = await applyTransactionRules("user-1", [selection]);
    expect(result.updated).toBe(1);
    expect(mocks.deleteAllocations).not.toHaveBeenCalled();
    expect(mocks.updateTransaction.mock.calls[0][0].data).toEqual({ categoryId: "cat-1" });
  });

  it("skips stale, categorized or differently targeted previews", async () => {
    mocks.findTransaction.mockResolvedValue({ ...transaction, categoryId: "already-set" });
    expect((await applyTransactionRules("user-1", [selection])).updated).toBe(0);
    mocks.findTransaction.mockResolvedValue({ ...transaction, updatedAt: new Date("2026-01-02T00:00:00Z") });
    expect((await applyTransactionRules("user-1", [selection])).skipped[0].reason).toMatch(/thay đổi/);
    mocks.findTransaction.mockResolvedValue(transaction);
    expect((await applyTransactionRules("user-1", [{ ...selection, targetId: "another" }])).skipped[0].reason).toMatch(/thay đổi/);
    expect(mocks.updateTransaction).not.toHaveBeenCalled();
  });

  it("does not turn a transaction with allocations into a transfer", async () => {
    mocks.findRules.mockResolvedValue([{
      ...rule, action: "TRANSFER", categoryId: null, category: null, toWalletId: "cash-1",
      toWallet: { id: "cash-1", userId: "user-1", name: "Tiền mặt", type: "CASH", isArchived: false },
    }]);
    mocks.findTransaction.mockResolvedValue({ ...transaction, allocations: [{ id: "allocation" }] });
    const result = await applyTransactionRules("user-1", [{ ...selection, targetId: "cash-1" }]);
    expect(result.skipped[0].reason).toMatch(/phân bổ/);
    expect(mocks.updateTransaction).not.toHaveBeenCalled();
  });

  it("converts an eligible historical withdrawal to a real transfer", async () => {
    mocks.findRules.mockResolvedValue([{
      ...rule, action: "TRANSFER", categoryId: null, category: null, toWalletId: "cash-1",
      toWallet: { id: "cash-1", userId: "user-1", name: "Tiền mặt", type: "CASH", isArchived: false },
    }]);
    const result = await applyTransactionRules("user-1", [{ ...selection, targetId: "cash-1" }]);
    expect(result).toEqual({ updated: 1, skipped: [] });
    expect(mocks.updateTransaction).toHaveBeenCalledWith({
      where: { id: "tx-1" }, data: { type: "TRANSFER", toWalletId: "cash-1" },
    });
  });
});
