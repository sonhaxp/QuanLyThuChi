import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "../prisma";
import { AppError } from "../errors";
import { Decimal, sumDecimal, toDecimal } from "../money";
import { calculateAutomaticAllocations } from "./goal-allocation-rule.service";
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  SetAllocationsInput,
  UpdateTransactionInput,
} from "../validation/transaction.schema";

function isUniqueConstraintError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

async function assertWalletUsable(userId: string, walletId: string, label: string, db: Prisma.TransactionClient = prisma) {
  const wallet = await db.wallet.findUnique({ where: { id: walletId } });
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
  expectedKind: "INCOME" | "EXPENSE",
  db: Prisma.TransactionClient = prisma
) {
  const category = await db.category.findUnique({ where: { id: categoryId } });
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

async function assertGoalsBelongToUser(userId: string, goalIds: string[], db: Prisma.TransactionClient = prisma) {
  if (goalIds.length === 0) return;
  const goals = await db.goal.findMany({ where: { id: { in: goalIds } } });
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

async function getOwnedTransaction(userId: string, id: string, db: Prisma.TransactionClient = prisma) {
  const transaction = await db.transaction.findUnique({ where: { id }, include: transactionInclude });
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
      const automaticAllocations = input.type === "TRANSFER" || goalAllocations !== undefined
        ? []
        : await calculateAutomaticAllocations(tx, userId,
            splits && splits.length > 0
              ? splits.map((split) => ({ categoryId: split.categoryId, amount: split.amount }))
              : input.categoryId ? [{ categoryId: input.categoryId, amount }] : [],
            input.type
          );
      const allocations = goalAllocations ?? automaticAllocations;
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
          manualGoalAllocation: goalAllocations !== undefined,
          ...(splits && splits.length > 0
            ? { splits: { create: splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount, note: s.note ?? null })) } }
            : {}),
          ...(allocations.length > 0
            ? {
                allocations: {
                  create: allocations.map((a) => ({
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
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "transactions" WHERE "id" = ${id} AND "userId" = ${userId} FOR UPDATE`;
    const existing = await getOwnedTransaction(userId, id, tx);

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
      await assertWalletUsable(userId, nextWalletId, "ví nguồn", tx);
      if (nextToWalletId) await assertWalletUsable(userId, nextToWalletId, "ví đích", tx);
    } else {
      if (input.toWalletId) {
        throw AppError.validation("Giao dịch thu/chi không có ví đích.");
      }
      await assertWalletUsable(userId, nextWalletId, "ví giao dịch", tx);
      if (nextCategoryId) {
        await assertCategoryUsable(userId, nextCategoryId, existing.type, tx);
      }
    }

    if (input.splits) {
      validateSplitsSum(nextAmount, input.splits);
      for (const s of input.splits) {
        await assertCategoryUsable(userId, s.categoryId, existing.type as "INCOME" | "EXPENSE", tx);
      }
    }
    if (!input.splits && input.amount !== undefined && existing.splits.length > 0) {
      validateSplitsSum(nextAmount, existing.splits.map((split) => ({ amount: toDecimal(split.amount) })));
    }

    if (input.goalAllocations) {
      validateAllocationsSum(nextAmount, input.goalAllocations);
      await assertGoalsBelongToUser(userId, input.goalAllocations.map((a) => a.goalId), tx);
    }

    const existingAllocatedTotal = sumDecimal(existing.allocations.map((a) => toDecimal(a.allocatedAmount)));
    const shouldRecalculate = !existing.manualGoalAllocation &&
      (input.categoryId !== undefined || input.amount !== undefined || input.splits !== undefined);
    if (!input.goalAllocations && !shouldRecalculate && existingAllocatedTotal.greaterThan(nextAmount)) {
      throw AppError.validation(
        "Số tiền mới nhỏ hơn tổng đã phân bổ cho mục tiêu. Hãy điều chỉnh phân bổ trước khi giảm số tiền."
      );
    }

    if (input.splits) {
      await tx.transactionSplit.deleteMany({ where: { transactionId: id } });
    }
    let allocations = input.goalAllocations;
    if (!allocations && shouldRecalculate && existing.type !== "TRANSFER") {
      const splits = input.splits ?? existing.splits.map((split) => ({
        categoryId: split.categoryId, amount: toDecimal(split.amount),
      }));
      const categoryAmounts = splits.length > 0
        ? splits.map((split) => ({ categoryId: split.categoryId, amount: split.amount }))
        : nextCategoryId ? [{ categoryId: nextCategoryId, amount: nextAmount }] : [];
      allocations = await calculateAutomaticAllocations(tx, userId, categoryAmounts, existing.type);
    }
    if (allocations) {
      await tx.goalAllocation.deleteMany({ where: { transactionId: id } });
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
        ...(input.goalAllocations !== undefined ? { manualGoalAllocation: true } : {}),
        ...(allocations ? {
          allocations: { create: allocations.map((a) => ({
            goalId: a.goalId,
            allocatedAmount: a.allocatedAmount,
            countsTowardProgress: a.countsTowardProgress,
            note: a.note ?? null,
          })) },
        } : {}),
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
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "transactions" WHERE "id" = ${transactionId} AND "userId" = ${userId} FOR UPDATE`;
    const transaction = await getOwnedTransaction(userId, transactionId, tx);
    validateAllocationsSum(toDecimal(transaction.amount), input.allocations);
    await assertGoalsBelongToUser(userId, input.allocations.map((a) => a.goalId), tx);
    await tx.goalAllocation.deleteMany({ where: { transactionId } });
    await tx.transaction.update({ where: { id: transactionId }, data: { manualGoalAllocation: true } });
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
    return getOwnedTransaction(userId, transactionId, tx);
  });
}
