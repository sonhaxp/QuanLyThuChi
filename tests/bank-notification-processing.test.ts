import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { parseBankNotification } from "@/lib/services/bank-notification.service";

const mocks = vi.hoisted(() => ({
  findKey: vi.fn(),
  updateKey: vi.fn(),
  upsertWallet: vi.fn(),
  createTransaction: vi.fn(),
  createLog: vi.fn(),
  transaction: vi.fn(),
  rules: vi.fn(),
  allocationRules: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    apiKey: { findUnique: mocks.findKey },
    $transaction: mocks.transaction,
  },
}));

import { POST } from "@/app/api/bank-notification/route";

const content = {
  appName: "Techcombank",
  deviceId: "iphone-1",
  notificationBody: "+ VND 3,000\nTài khoản: 123456789\nSố dư: VND 3,241,500\nIBFT chuyen tien",
};

function request(body: unknown) {
  return new NextRequest("http://localhost/api/bank-notification", {
    method: "POST",
    headers: { authorization: "Bearer example-key", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Techcombank notification parsing", () => {
  it("extracts signed amounts without confusing them with the balance", () => {
    expect(parseBankNotification({ content })).toMatchObject({ ok: true, type: "INCOME", amount: "3000" });
    expect(parseBankNotification({ content: { ...content, notificationBody: "- VND 1,234,567\nSố dư: VND 300" } }))
      .toMatchObject({ ok: true, type: "EXPENSE", amount: "1234567" });
  });

  it.each([
    "+ VND 0",
    "+ VND 12,34",
    "Số dư: VND 3,000",
    "+ VND 1,000.50",
    "+ VND 10000000000000000",
    "VND 3,000",
  ])("does not interpret ambiguous or invalid amount %s", (notificationBody) => {
    expect(parseBankNotification({ content: { ...content, notificationBody } }).ok).toBe(false);
  });

  it("ignores unsupported sources and missing bodies", () => {
    expect(parseBankNotification({ content: { appName: "Other", notificationBody: "+ VND 1" } }).ok).toBe(false);
    expect(parseBankNotification({ content: { appName: "Techcombank" } }).ok).toBe(false);
  });
});

describe("processing incoming notifications", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.findKey.mockResolvedValue({ id: "key-1", userId: "user-1" });
    mocks.updateKey.mockResolvedValue({ count: 1 });
    mocks.upsertWallet.mockResolvedValue({ id: "wallet-1", isArchived: false });
    mocks.createTransaction.mockResolvedValue({ id: "tx-1" });
    mocks.createLog.mockImplementation(async ({ data }) => ({ id: "log-1", ...data }));
    mocks.rules.mockResolvedValue([]);
    mocks.allocationRules.mockResolvedValue([]);
    mocks.transaction.mockImplementation((fn) => fn({
      apiKey: { updateMany: mocks.updateKey },
      wallet: { upsert: mocks.upsertWallet },
      transaction: { create: mocks.createTransaction },
      bankNotificationLog: { create: mocks.createLog },
      transactionRule: { findMany: mocks.rules },
      goalAllocationRule: { findMany: mocks.allocationRules },
    }));
  });

  it("creates an uncategorized transaction and linked log on every valid delivery", async () => {
    const first = await POST(request({ content }));
    const second = await POST(request({ content }));
    expect(first.status).toBe(201);
    expect((await first.json()).data).toMatchObject({ status: "CREATED", transactionId: "tx-1" });
    expect(second.status).toBe(201);
    expect(mocks.createTransaction).toHaveBeenCalledTimes(2);
    expect(mocks.createTransaction).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        userId: "user-1", walletId: "wallet-1", type: "INCOME", amount: "3000",
      }),
    }));
    expect(mocks.createLog).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ userId: "user-1", status: "CREATED", transactionId: "tx-1" }),
    }));
    expect(mocks.createTransaction.mock.calls[0][0].data.categoryId).toBeNull();
    expect(mocks.createTransaction.mock.calls[0][0].data.occurredAt)
      .toEqual(mocks.createLog.mock.calls[0][0].data.receivedAt);
  });

  it("masks balance before storing the log and transaction note, without masking the transaction amount", async () => {
    const body = {
      content,
      accountBalance: 3241500,
      nested: [{ "Số dư khả dụng": "secret", note: "Balance: VND 10\r\nNội dung khác" }],
    };
    const response = await POST(request(body));
    expect(response.status).toBe(201);
    const stored = mocks.createLog.mock.calls[0][0].data.payload;
    expect(stored.content.notificationBody).toBe(
      "+ VND 3,000\nTài khoản: 123456789\nSố dư: ***\nIBFT chuyen tien"
    );
    expect(stored.accountBalance).toBe("***");
    expect(stored.nested).toEqual([{ "Số dư khả dụng": "***", note: "Balance: ***\r\nNội dung khác" }]);
    expect(mocks.createTransaction.mock.calls[0][0].data).toMatchObject({
      amount: "3000",
      note: stored.content.notificationBody,
    });
  });

  it("creates an expense for a negative amount", async () => {
    const response = await POST(request({ content: { ...content, notificationBody: "- VND 15,000\nSố dư: VND 200" } }));
    expect(response.status).toBe(201);
    expect(mocks.createTransaction).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ type: "EXPENSE", amount: "15000" }),
    }));
  });

  it("applies a matching income category and automatic goal allocation", async () => {
    mocks.rules.mockResolvedValue([{
      id: "rule-1", userId: "user-1", pattern: "QT LUONG", action: "CATEGORY",
      categoryId: "salary", toWalletId: null,
      category: { id: "salary", userId: "user-1", name: "Lương", kind: "INCOME", isArchived: false },
      toWallet: null,
    }]);
    mocks.allocationRules.mockResolvedValue([{ categoryId: "salary", goalId: "goal-1", percentage: "50" }]);
    const response = await POST(request({ content: { ...content, notificationBody: "+ VND 3,000\nqt luong" } }));
    expect(response.status).toBe(201);
    const data = mocks.createTransaction.mock.calls[0][0].data;
    expect(data).toMatchObject({ type: "INCOME", categoryId: "salary" });
    expect(data.allocations.create[0].allocatedAmount.toString()).toBe("1500");
    expect(data.allocations.create[0].goalId).toBe("goal-1");
  });

  it("creates an actual transfer for a matched ATM withdrawal", async () => {
    mocks.rules.mockResolvedValue([{
      id: "rule-2", userId: "user-1", pattern: "RUT TIEN TAI ATM", action: "TRANSFER",
      categoryId: null, toWalletId: "cash-1", category: null,
      toWallet: { id: "cash-1", userId: "user-1", name: "Tiền mặt", type: "CASH", isArchived: false },
    }]);
    const response = await POST(request({ content: { ...content, notificationBody: "- VND 10,000\nRUT TIEN TAI ATM" } }));
    expect(response.status).toBe(201);
    expect(mocks.createTransaction.mock.calls[0][0].data).toMatchObject({
      type: "TRANSFER", walletId: "wallet-1", toWalletId: "cash-1", categoryId: null,
    });
    expect(mocks.allocationRules).not.toHaveBeenCalled();
  });

  it("keeps a transaction uncategorized and records a warning for an unavailable target", async () => {
    mocks.rules.mockResolvedValue([{
      id: "rule-1", userId: "user-1", pattern: "chuyen tien", action: "CATEGORY",
      categoryId: "salary", toWalletId: null,
      category: { id: "salary", userId: "user-1", name: "Lương", kind: "INCOME", isArchived: true },
      toWallet: null,
    }]);
    const response = await POST(request({ content }));
    expect((await response.json()).data).toMatchObject({ status: "CREATED", reason: expect.any(String) });
    expect(mocks.createTransaction.mock.calls[0][0].data).toMatchObject({ type: "INCOME", categoryId: null });
  });

  it("logs unsupported payloads without creating a transaction", async () => {
    const response = await POST(request({ content: { appName: "Other", notificationBody: "+ VND 1\nSo du: 500" } }));
    expect((await response.json()).data).toMatchObject({ status: "SKIPPED", reason: expect.any(String) });
    expect(mocks.createLog.mock.calls[0][0].data.payload.content.notificationBody).toBe("+ VND 1\nSo du: ***");
    expect(mocks.upsertWallet).not.toHaveBeenCalled();
    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });

  it("does not create transactions for a closed wallet", async () => {
    mocks.upsertWallet.mockResolvedValue({ id: "wallet-1", isArchived: true });
    const response = await POST(request({ content }));
    expect((await response.json()).data).toMatchObject({ status: "SKIPPED", reason: expect.any(String) });
    expect(mocks.createTransaction).not.toHaveBeenCalled();
  });

  it("surfaces database errors instead of claiming success", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createTransaction.mockRejectedValue(new Error("database error"));
    try {
      const response = await POST(request({ content }));
      expect(response.status).toBe(500);
      expect(mocks.createLog).not.toHaveBeenCalled();
    } finally {
      errorLog.mockRestore();
    }
  });
});
