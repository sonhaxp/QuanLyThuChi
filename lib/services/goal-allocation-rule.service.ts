import type { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { AppError } from "../errors";
import { Decimal, sumDecimal } from "../money";

async function assertFinancialGoal(userId: string, goalId: string) {
  const goal = await prisma.goal.findFirst({ where: { id: goalId, userId }, select: { type: true } });
  if (!goal) throw AppError.notFound("Không tìm thấy mục tiêu.");
  if (goal.type !== "FINANCIAL") throw AppError.validation("Chỉ mục tiêu tài chính hỗ trợ quy tắc phân bổ.");
}

export async function listGoalAllocationRules(userId: string, goalId: string) {
  await assertFinancialGoal(userId, goalId);
  return prisma.goalAllocationRule.findMany({
    where: { goalId },
    include: { category: { select: { id: true, name: true, kind: true, isArchived: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function saveGoalAllocationRule(userId: string, goalId: string, categoryId: string, percentage: Decimal) {
  await assertFinancialGoal(userId, goalId);
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "categories" WHERE "id" = ${categoryId} AND "userId" = ${userId} FOR UPDATE
    `;
    if (!locked.length) throw AppError.notFound("Không tìm thấy danh mục.");
    const category = await tx.category.findUniqueOrThrow({ where: { id: categoryId } });
    if (category.isArchived) throw AppError.validation("Danh mục đã lưu trữ.");
    const otherRules = await tx.goalAllocationRule.findMany({
      where: { categoryId, goalId: { not: goalId } },
      select: { percentage: true },
    });
    if (sumDecimal(otherRules.map((rule) => rule.percentage)).plus(percentage).greaterThan(100)) {
      throw AppError.validation("Tổng tỷ lệ của danh mục này trên tất cả mục tiêu không được vượt quá 100%.");
    }
    return tx.goalAllocationRule.upsert({
      where: { goalId_categoryId: { goalId, categoryId } },
      create: { goalId, categoryId, percentage },
      update: { percentage },
      include: { category: { select: { id: true, name: true, kind: true, isArchived: true } } },
    });
  });
}

export async function deleteGoalAllocationRule(userId: string, goalId: string, ruleId: string) {
  await assertFinancialGoal(userId, goalId);
  const rule = await prisma.goalAllocationRule.findFirst({ where: { id: ruleId, goalId } });
  if (!rule) throw AppError.notFound("Không tìm thấy quy tắc.");
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "categories" WHERE "id" = ${rule.categoryId} FOR UPDATE`;
    const result = await tx.goalAllocationRule.deleteMany({ where: { id: ruleId, goalId } });
    if (!result.count) throw AppError.notFound("Không tìm thấy quy tắc.");
  });
}

export async function calculateAutomaticAllocations(
  tx: Prisma.TransactionClient,
  userId: string,
  categoryAmounts: Array<{ categoryId: string; amount: Decimal }>,
  type: "INCOME" | "EXPENSE"
) {
  if (!categoryAmounts.length) return [];
  const rules = await tx.goalAllocationRule.findMany({
    where: {
      categoryId: { in: categoryAmounts.map((item) => item.categoryId) },
      category: { userId, kind: type },
      goal: { userId, type: "FINANCIAL", status: "IN_PROGRESS" },
    },
    select: { categoryId: true, goalId: true, percentage: true },
  });
  const amounts = new Map<string, Decimal>();
  const PreciseDecimal = Decimal.clone({ precision: 40 });
  for (const item of categoryAmounts) {
    for (const rule of rules) {
      if (rule.categoryId !== item.categoryId) continue;
      const allocated = new PreciseDecimal(item.amount.toString()).times(rule.percentage.toString()).dividedBy(100)
        .toDecimalPlaces(2, Decimal.ROUND_DOWN);
      amounts.set(rule.goalId, (amounts.get(rule.goalId) ?? new Decimal(0)).plus(allocated));
    }
  }
  return Array.from(amounts, ([goalId, allocatedAmount]) => ({
    goalId, allocatedAmount, countsTowardProgress: true, note: null,
  })).filter((allocation) => allocation.allocatedAmount.greaterThan(0));
}
