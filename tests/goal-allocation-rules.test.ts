import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal } from "@/lib/money";

const mocks = vi.hoisted(() => ({
  wallet: { findUnique: vi.fn() },
  category: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn() },
  goal: { findFirst: vi.fn(), findMany: vi.fn() },
  goalAllocationRule: { findMany: vi.fn(), upsert: vi.fn() },
  goalAllocation: { deleteMany: vi.fn(), createMany: vi.fn() },
  transactionSplit: { deleteMany: vi.fn() },
  transaction: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  recurringRule: { findMany: vi.fn(), update: vi.fn() },
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: mocks }));

import { prisma } from "@/lib/prisma";
import { calculateAutomaticAllocations, saveGoalAllocationRule } from "@/lib/services/goal-allocation-rule.service";
import { createTransaction, updateTransaction } from "@/lib/services/transaction.service";
import { processDueRecurringRules } from "@/lib/services/recurring.service";

const rule = (categoryId: string, goalId: string, percentage: string) => ({
  categoryId, goalId, percentage: new Decimal(percentage),
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.$transaction.mockImplementation((fn) => fn(mocks));
  mocks.$queryRaw.mockResolvedValue([{ id: "cat-1" }]);
  mocks.wallet.findUnique.mockResolvedValue({ id: "wallet-1", userId: "user-1", isArchived: false });
  mocks.category.findUnique.mockResolvedValue({ id: "cat-1", userId: "user-1", kind: "INCOME" });
  mocks.category.findUniqueOrThrow.mockResolvedValue({ id: "cat-1", isArchived: false });
  mocks.goal.findFirst.mockResolvedValue({ type: "FINANCIAL" });
  mocks.goalAllocationRule.findMany.mockResolvedValue([]);
  mocks.goalAllocationRule.upsert.mockResolvedValue({ id: "rule-1" });
  mocks.transaction.create.mockResolvedValue({ id: "tx-1" });
  mocks.transaction.update.mockResolvedValue({ id: "tx-1" });
});

describe("automatic goal allocations", () => {
  it("allocates percentages for several goals and split categories without exceeding the amount", async () => {
    mocks.goalAllocationRule.findMany.mockResolvedValue([
      rule("cat-1", "goal-1", "60"),
      rule("cat-1", "goal-2", "40"),
      rule("cat-2", "goal-1", "25"),
    ]);
    const result = await calculateAutomaticAllocations(prisma, "user-1", [
      { categoryId: "cat-1", amount: new Decimal("100.01") },
      { categoryId: "cat-2", amount: new Decimal("20") },
    ], "INCOME");
    expect(result.map((a) => [a.goalId, a.allocatedAmount.toFixed(2)])).toEqual([
      ["goal-1", "65.00"], ["goal-2", "40.00"],
    ]);
    expect(mocks.goalAllocationRule.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        category: { userId: "user-1", kind: "INCOME" },
        goal: { userId: "user-1", type: "FINANCIAL", status: "IN_PROGRESS" },
      }),
    }));
  });

  it("preserves cent precision for large amounts and does not allocate fractions of a cent", async () => {
    mocks.goalAllocationRule.findMany.mockResolvedValue([rule("cat-1", "goal-1", "99.99")]);
    const result = await calculateAutomaticAllocations(prisma, "user-1", [
      { categoryId: "cat-1", amount: new Decimal("9999999999999999.99") },
    ], "EXPENSE");
    expect(result[0].allocatedAmount.toFixed(2)).toBe("9998999999999999.99");
  });

  it("rejects a rule if the category's combined percentages exceed 100", async () => {
    mocks.goalAllocationRule.findMany.mockResolvedValue([{ percentage: new Decimal("60") }]);
    await expect(saveGoalAllocationRule("user-1", "goal-1", "cat-1", new Decimal("40.01")))
      .rejects.toMatchObject({ status: 422 });
    expect(mocks.goalAllocationRule.upsert).not.toHaveBeenCalled();
    await saveGoalAllocationRule("user-1", "goal-1", "cat-1", new Decimal("40"));
    expect(mocks.goalAllocationRule.upsert).toHaveBeenCalledOnce();
  });

  it("allocates a newly created categorized transaction unless allocations were manually supplied", async () => {
    mocks.goalAllocationRule.findMany.mockResolvedValue([rule("cat-1", "goal-1", "50")]);
    const input = {
      type: "INCOME" as const, name: "Thu", walletId: "wallet-1", categoryId: "cat-1",
      amount: new Decimal("100"), occurredAt: new Date(),
    };
    await createTransaction("user-1", input);
    expect(mocks.transaction.create.mock.calls[0][0].data.allocations.create[0].allocatedAmount.toString()).toBe("50");
    await createTransaction("user-1", { ...input, goalAllocations: [] });
    expect(mocks.transaction.create.mock.calls[1][0].data).toMatchObject({ manualGoalAllocation: true });
    expect(mocks.transaction.create.mock.calls[1][0].data.allocations).toBeUndefined();
  });

  it("applies rules when categorizing a bank transaction, but preserves manual allocations", async () => {
    const existing = {
      id: "tx-1", userId: "user-1", type: "INCOME", walletId: "wallet-1",
      categoryId: null, toWalletId: null, amount: new Decimal("100"),
      manualGoalAllocation: false, splits: [], allocations: [],
    };
    mocks.transaction.findUnique.mockResolvedValue(existing);
    mocks.goalAllocationRule.findMany.mockResolvedValue([rule("cat-1", "goal-1", "75")]);
    await updateTransaction("user-1", "tx-1", { categoryId: "cat-1" });
    expect(mocks.goalAllocation.deleteMany).toHaveBeenCalledOnce();
    expect(mocks.transaction.update.mock.calls[0][0].data.allocations.create[0].allocatedAmount.toString()).toBe("75");

    vi.clearAllMocks();
    mocks.transaction.findUnique.mockResolvedValue({ ...existing, manualGoalAllocation: true });
    await updateTransaction("user-1", "tx-1", { categoryId: "cat-1" });
    expect(mocks.goalAllocationRule.findMany).not.toHaveBeenCalled();
    expect(mocks.goalAllocation.deleteMany).not.toHaveBeenCalled();
  });

  it("atomically saves a manual allocation and disables automatic replacement on later edits", async () => {
    mocks.transaction.findUnique.mockResolvedValue({
      id: "tx-1", userId: "user-1", type: "INCOME", walletId: "wallet-1",
      categoryId: null, toWalletId: null, amount: new Decimal("100"),
      manualGoalAllocation: false, splits: [], allocations: [],
    });
    mocks.goal.findMany.mockResolvedValue([{ id: "goal-1", userId: "user-1" }]);
    await updateTransaction("user-1", "tx-1", {
      categoryId: "cat-1",
      goalAllocations: [{ goalId: "goal-1", allocatedAmount: new Decimal("30"), countsTowardProgress: true }],
    });
    expect(mocks.goalAllocationRule.findMany).not.toHaveBeenCalled();
    expect(mocks.transaction.update.mock.calls[0][0].data).toMatchObject({
      manualGoalAllocation: true,
      allocations: { create: [{ goalId: "goal-1", allocatedAmount: new Decimal("30"), countsTowardProgress: true, note: null }] },
    });
  });

  it("rejects manual allocations larger than the transaction and foreign goals", async () => {
    mocks.transaction.findUnique.mockResolvedValue({
      id: "tx-1", userId: "user-1", type: "INCOME", walletId: "wallet-1",
      categoryId: null, toWalletId: null, amount: new Decimal("100"),
      manualGoalAllocation: false, splits: [], allocations: [],
    });
    const allocation = { goalId: "goal-1", allocatedAmount: new Decimal("101"), countsTowardProgress: true };
    await expect(updateTransaction("user-1", "tx-1", { goalAllocations: [allocation] })).rejects.toMatchObject({ status: 422 });
    mocks.goal.findMany.mockResolvedValue([{ id: "goal-1", userId: "other-user" }]);
    await expect(updateTransaction("user-1", "tx-1", {
      goalAllocations: [{ ...allocation, allocatedAmount: new Decimal("50") }],
    })).rejects.toMatchObject({ status: 403 });
    expect(mocks.transaction.update).not.toHaveBeenCalled();
  });

  it("applies category rules to newly generated recurring transactions", async () => {
    const now = new Date("2026-01-01T00:00:00Z");
    mocks.recurringRule.findMany.mockResolvedValue([{
      id: "recurring-1", userId: "user-1", type: "EXPENSE", name: "Định kỳ",
      amount: new Decimal("200"), walletId: "wallet-1", toWalletId: null,
      categoryId: "cat-1", note: null, frequency: "DAILY", interval: 1,
      nextRunDate: now, lastRunDate: null, endDate: null,
    }]);
    mocks.goalAllocationRule.findMany.mockResolvedValue([rule("cat-1", "goal-1", "25")]);
    expect(await processDueRecurringRules(now)).toBe(1);
    expect(mocks.transaction.create.mock.calls[0][0].data.allocations.create[0].allocatedAmount.toString()).toBe("50");
    expect(mocks.goalAllocationRule.findMany.mock.calls[0][0].where.category.kind).toBe("EXPENSE");
  });
});
