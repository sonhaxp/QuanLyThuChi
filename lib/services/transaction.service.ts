import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "../prisma";
import { AppError } from "../errors";
import { Decimal, sumDecimal, toDecimal } from "../money";
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  SetAllocationsInput,
  UpdateTransactionInput,
} from "../validation/transaction.schema";

function isUniqueConstraintError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

async function assertWalletUsable(userId: string, walletId: string, label: string) {
  const wallet = await prisma.wallet.findUnique({ where: { id: walletId } });
  if (!wallet || wallet.userId !== userId) {
    throw AppError.notFound(`Không tìm thấy ${label}.`);
  }
  if (wallet.isArchived) {
    throw AppError.validation(`${label} đã bị đóng, không thể ghi nhận giao dịch mới.`);
  }
  return wallet;
}

async function assertCategoryUsable(
  userId: string,
  categoryId: string,
  expectedKind: "INCOME" | "EXPENSE"
) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.userId !== userId) {
    throw AppError.notFound("Không tìm thấy danh mục.");
  }
  if (category.kind !== expectedKind) {
    throw AppError.validation(
      `Danh mục "${category.name}" không phù hợp với loại giao dịch ${expectedKind === "INCOME" ? "thu" : "chi"}.`
    );
  }
  return category;
}

async function assertGoalsBelongToUser(userId: string, goalIds: string[]) {
  if (goalIds.length === 0) return;
  const goals = await prisma.goal.findMany({ where: { id: { in: goalIds } } });
  const foundIds = new Set(goals.map((g) => g.id));
  for (const id of goalIds) {
    if (!foundIds.has(id)) throw AppError.notFound(`Không tìm thấy mục tiêu ${id}.`);
  }
  for (const g of goals) {
    if (g.userId !== userId) throw AppError.forbidden();
  }
}

function validateSplitsSum(amount: Decimal, splits: Array<{ amount: Decimal }> | undefined) {
  if (!splits || splits.length === 0) return;
  const total = sumDecimal(splits.map((s) => s.amount));
  if (!total.equals(amount)) {
    throw AppError.validation(
      `Tổng các danh mục con (${total.toString()}) phải bằng số tiền giao dịch (${amount.toString()}).`
    );
  }
}

function validateAllocationsSum(
  amount: Decimal,
  allocations: Array<{ allocatedAmount: Decimal }> | undefined
) {
  if (!allocations || allocations.length === 0) return;
  const total = sumDecimal(allocations.map((a) => a.allocatedAmount));
  if (total.greaterThan(amount)) {
    throw AppError.validation(
      `Tổng số tiền phân bổ cho mục tiêu (${total.toString()}) không được vượt quá số tiền giao dịch (${amount.toString()}).`
    );
  }
}

const transactionInclude = {
  splits: true,
  allocations: { include: { goal: { select: { id: true, name: true, type: true } } } },
  category: true,
  wallet: true,
  toWallet: true,
} satisfies Prisma.TransactionInclude;

export async function listTransactions(userId: string, query: ListTransactionsQuery) {
  const where: Prisma.TransactionWhereInput = {
    userId,
    ...(query.type ? { type: query.type } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.walletId ? { OR: [{ walletId: query.walletId }, { toWalletId: query.walletId }] } : {}),
    ...(query.goalId ? { allocations: { some: { goalId: query.goalId } } } : {}),
    ...(query.search ? { name: { contains: query.search, mode: "insensitive" } } : {}),
    ...(query.from || query.to
      ? {
          occurredAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: transactionInclude,
      orderBy: { occurredAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.transaction.count({ where }),
  ]);

  return { items, total, page: query.page, pageSize: query.pageSize };
}

async function getOwnedTransaction(userId: string, id: string) {
  const transaction = await prisma.transaction.findUnique({ where: { id }, include: transactionInclude });
  if (!transaction || transaction.userId !== userId) {
    throw AppError.notFound("Không tìm thấy giao dịch.");
  }
  return transaction;
}

export async function getTransaction(userId: string, id: string) {
  return getOwnedTransaction(userId, id);
}

export async function createTransaction(userId: string, input: CreateTransactionInput) {
  const amount = input.amount;
  const splits = input.splits;
  const goalAllocations = input.goalAllocations;

  if (input.type === "TRANSFER") {
    if (input.walletId === input.toWalletId) {
      throw AppError.validation("Ví nguồn và ví đích phải khác nhau.");
    }
    await assertWalletUsable(userId, input.walletId, "ví nguồn");
    await assertWalletUsable(userId, input.toWalletId, "ví đích");
  } else {
    await assertWalletUsable(userId, input.walletId, input.type === "INCOME" ? "ví nhận tiền" : "ví thanh toán");
    const hasCategory = Boolean(input.categoryId);
    const hasSplits = Boolean(splits && splits.length > 0);
    if (hasCategory && hasSplits) {
      throw AppError.validation("Chỉ chọn danh mục chính HOẶC chia nhiều danh mục con, không dùng cả hai.");
    }
    if (!hasCategory && !hasSplits) {
      throw AppError.validation("Vui lòng chọn danh mục hoặc chia danh mục con cho giao dịch.");
    }
    if (input.categoryId) {
      await assertCategoryUsable(userId, input.categoryId, input.type);
    }
    if (splits) {
      validateSplitsSum(amount, splits);
      for (const s of splits) {
        await assertCategoryUsable(userId, s.categoryId, input.type);
      }
    }
  }

  validateAllocationsSum(amount, goalAllocations);
  if (goalAllocations) {
    await assertGoalsBelongToUser(userId, goalAllocations.map((a) => a.goalId));
  }

  const clientRequestId = input.clientRequestId ?? randomUUID();

  try {
    return await prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          userId,
          type: input.type,
          name: input.name,
          amount,
          occurredAt: input.occurredAt,
          walletId: input.walletId,
          toWalletId: input.type === "TRANSFER" ? input.toWalletId : null,
          categoryId: input.type === "TRANSFER" ? null : (input.categoryId ?? null),
          note: input.note ?? null,
          receiptImageUrl: input.receiptImageUrl ?? null,
          clientRequestId,
          ...(splits && splits.length > 0
            ? { splits: { create: splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount, note: s.note ?? null })) } }
            : {}),
          ...(goalAllocations && goalAllocations.length > 0
            ? {
                allocations: {
                  create: goalAllocations.map((a) => ({
                    goalId: a.goalId,
                    allocatedAmount: a.allocatedAmount,
                    countsTowardProgress: a.countsTowardProgress,
                    note: a.note ?? null,
                  })),
                },
              }
            : {}),
        },
        include: transactionInclude,
      });
      return transaction;
    });
  } catch (err: unknown) {
    if (isUniqueConstraintError(err)) {
      const existing = await prisma.transaction.findUnique({
        where: { userId_clientRequestId: { userId, clientRequestId } },
        include: transactionInclude,
      });
      if (existing) return existing;
    }
    throw err;
  }
}

export async function updateTransaction(userId: string, id: string, input: UpdateTransactionInput) {
  const existing = await getOwnedTransaction(userId, id);

  const nextAmount = input.amount ?? toDecimal(existing.amount);
  const nextWalletId = input.walletId ?? existing.walletId;
  const nextToWalletId =
    input.toWalletId !== undefined ? input.toWalletId : existing.toWalletId;
  const nextCategoryId = input.categoryId !== undefined ? input.categoryId : existing.categoryId;

  if (existing.type === "TRANSFER") {
    if (input.categoryId) {
      throw AppError.validation("Giao dịch chuyển khoản không có danh mục.");
    }
    if (nextToWalletId && nextWalletId === nextToWalletId) {
      throw AppError.validation("Ví nguồn và ví đích phải khác nhau.");
    }
    await assertWalletUsable(userId, nextWalletId, "ví nguồn");
    if (nextToWalletId) await assertWalletUsable(userId, nextToWalletId, "ví đích");
  } else {
    if (input.toWalletId) {
      throw AppError.validation("Giao dịch thu/chi không có ví đích.");
    }
    await assertWalletUsable(userId, nextWalletId, "ví giao dịch");
    if (nextCategoryId) {
      await assertCategoryUsable(userId, nextCategoryId, existing.type);
    }
  }

  if (input.splits) {
    validateSplitsSum(nextAmount, input.splits);
    for (const s of input.splits) {
      await assertCategoryUsable(userId, s.categoryId, existing.type as "INCOME" | "EXPENSE");
    }
  }

  // Sau khi đổi số tiền, các phân bổ mục tiêu hiện có không được vượt quá số tiền mới.
  const existingAllocatedTotal = sumDecimal(existing.allocations.map((a) => toDecimal(a.allocatedAmount)));
  if (existingAllocatedTotal.greaterThan(nextAmount)) {
    throw AppError.validation(
      "Số tiền mới nhỏ hơn tổng đã phân bổ cho mục tiêu. Hãy điều chỉnh phân bổ trước khi giảm số tiền."
    );
  }

  return prisma.$transaction(async (tx) => {
    if (input.splits) {
      await tx.transactionSplit.deleteMany({ where: { transactionId: id } });
    }
    return tx.transaction.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.amount !== undefined ? { amount: input.amount } : {}),
        ...(input.occurredAt !== undefined ? { occurredAt: input.occurredAt } : {}),
        ...(input.walletId !== undefined ? { walletId: input.walletId } : {}),
        ...(input.toWalletId !== undefined ? { toWalletId: input.toWalletId } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.receiptImageUrl !== undefined ? { receiptImageUrl: input.receiptImageUrl } : {}),
        ...(input.splits
          ? {
              splits: {
                create: input.splits.map((s) => ({
                  categoryId: s.categoryId,
                  amount: s.amount,
                  note: s.note ?? null,
                })),
              },
            }
          : {}),
      },
      include: transactionInclude,
    });
  });
}

export async function deleteTransaction(userId: string, id: string) {
  await getOwnedTransaction(userId, id);
  await prisma.transaction.delete({ where: { id } });
}

export async function setGoalAllocations(userId: string, transactionId: string, input: SetAllocationsInput) {
  const transaction = await getOwnedTransaction(userId, transactionId);
  validateAllocationsSum(toDecimal(transaction.amount), input.allocations);
  await assertGoalsBelongToUser(userId, input.allocations.map((a) => a.goalId));

  return prisma.$transaction(async (tx) => {
    await tx.goalAllocation.deleteMany({ where: { transactionId } });
    if (input.allocations.length > 0) {
      await tx.goalAllocation.createMany({
        data: input.allocations.map((a) => ({
          transactionId,
          goalId: a.goalId,
          allocatedAmount: a.allocatedAmount,
          countsTowardProgress: a.countsTowardProgress,
          note: a.note ?? null,
        })),
      });
    }
    return getOwnedTransaction(userId, transactionId);
  });
}
