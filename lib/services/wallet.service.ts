import { prisma } from "../prisma";
import { AppError } from "../errors";
import { computeWalletBalance } from "./wallet-balance";
import { Decimal, toDecimal } from "../money";
import type { CreateWalletInput, TransferInput, UpdateWalletInput } from "../validation/wallet.schema";
import { randomUUID } from "node:crypto";

async function getWalletOrThrow(userId: string, walletId: string) {
  const wallet = await prisma.wallet.findUnique({ where: { id: walletId } });
  if (!wallet || wallet.userId !== userId) {
    throw AppError.notFound("Không tìm thấy ví.");
  }
  return wallet;
}

async function computeBalanceFor(walletId: string, initialBalance: Decimal) {
  const transactions = await prisma.transaction.findMany({
    where: { OR: [{ walletId }, { toWalletId: walletId }] },
    select: { type: true, walletId: true, toWalletId: true, amount: true },
  });
  return computeWalletBalance(
    walletId,
    initialBalance,
    transactions.map((t) => ({ ...t, amount: toDecimal(t.amount) }))
  );
}

export async function listWallets(userId: string, includeArchived = false) {
  const wallets = await prisma.wallet.findMany({
    where: { userId, ...(includeArchived ? {} : { isArchived: false }) },
    orderBy: { createdAt: "asc" },
  });
  return Promise.all(
    wallets.map(async (w) => ({
      ...w,
      currentBalance: await computeBalanceFor(w.id, toDecimal(w.initialBalance)),
    }))
  );
}

export async function getWallet(userId: string, walletId: string) {
  const wallet = await getWalletOrThrow(userId, walletId);
  const currentBalance = await computeBalanceFor(wallet.id, toDecimal(wallet.initialBalance));
  return { ...wallet, currentBalance };
}

export async function createWallet(userId: string, input: CreateWalletInput) {
  const wallet = await prisma.wallet.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      initialBalance: input.initialBalance,
      icon: input.icon ?? null,
      color: input.color ?? null,
    },
  });
  return { ...wallet, currentBalance: toDecimal(wallet.initialBalance) };
}

export async function updateWallet(userId: string, walletId: string, input: UpdateWalletInput) {
  await getWalletOrThrow(userId, walletId);
  const wallet = await prisma.wallet.update({
    where: { id: walletId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.initialBalance !== undefined ? { initialBalance: input.initialBalance } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    },
  });
  const currentBalance = await computeBalanceFor(wallet.id, toDecimal(wallet.initialBalance));
  return { ...wallet, currentBalance };
}

/** Đóng ví nhưng bảo toàn lịch sử giao dịch (§3.4) — không xóa cứng. */
export async function archiveWallet(userId: string, walletId: string) {
  await getWalletOrThrow(userId, walletId);
  return prisma.wallet.update({ where: { id: walletId }, data: { isArchived: true } });
}

/** Chỉ cho phép xóa cứng ví chưa từng phát sinh giao dịch; nếu đã có lịch sử, hướng dẫn dùng archive. */
export async function deleteWallet(userId: string, walletId: string) {
  await getWalletOrThrow(userId, walletId);
  const usageCount = await prisma.transaction.count({
    where: { OR: [{ walletId }, { toWalletId: walletId }] },
  });
  if (usageCount > 0) {
    throw AppError.conflict(
      "Ví đã có giao dịch liên quan, không thể xóa. Hãy đóng ví (archive) để bảo toàn lịch sử."
    );
  }
  await prisma.wallet.delete({ where: { id: walletId } });
}

export async function transferBetweenWallets(userId: string, input: TransferInput) {
  if (input.fromWalletId === input.toWalletId) {
    throw AppError.validation("Ví nguồn và ví đích phải khác nhau.");
  }
  const [fromWallet, toWallet] = await Promise.all([
    getWalletOrThrow(userId, input.fromWalletId),
    getWalletOrThrow(userId, input.toWalletId),
  ]);

  const clientRequestId = input.clientRequestId ?? randomUUID();

  try {
    const transaction = await prisma.transaction.create({
      data: {
        userId,
        type: "TRANSFER",
        name: `Chuyển tiền: ${fromWallet.name} → ${toWallet.name}`,
        amount: input.amount,
        occurredAt: input.occurredAt,
        walletId: fromWallet.id,
        toWalletId: toWallet.id,
        note: input.note ?? null,
        clientRequestId,
      },
    });
    return transaction;
  } catch (err: unknown) {
    if (isUniqueConstraintError(err)) {
      const existing = await prisma.transaction.findUnique({
        where: { userId_clientRequestId: { userId, clientRequestId } },
      });
      if (existing) return existing;
    }
    throw err;
  }
}

function isUniqueConstraintError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}
