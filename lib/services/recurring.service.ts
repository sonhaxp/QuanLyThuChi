import { prisma } from "../prisma";
import { AppError } from "../errors";
import { toDecimal } from "../money";
import { calculateAutomaticAllocations } from "./goal-allocation-rule.service";
import type {
  CreateRecurringRuleInput,
  UpdateRecurringRuleInput,
} from "../validation/recurring.schema";

function advanceDate(date: Date, frequency: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY", interval: number): Date {
  const next = new Date(date);
  switch (frequency) {
    case "DAILY":
      next.setDate(next.getDate() + interval);
      break;
    case "WEEKLY":
      next.setDate(next.getDate() + interval * 7);
      break;
    case "MONTHLY":
      next.setMonth(next.getMonth() + interval);
      break;
    case "YEARLY":
      next.setFullYear(next.getFullYear() + interval);
      break;
  }
  return next;
}

async function assertWalletOwned(userId: string, walletId: string) {
  const wallet = await prisma.wallet.findUnique({ where: { id: walletId } });
  if (!wallet || wallet.userId !== userId) throw AppError.notFound("Không tìm thấy ví.");
}

export async function listRecurringRules(userId: string) {
  return prisma.recurringRule.findMany({ where: { userId }, orderBy: { nextRunDate: "asc" } });
}

export async function createRecurringRule(userId: string, input: CreateRecurringRuleInput) {
  await assertWalletOwned(userId, input.walletId);
  if (input.type === "TRANSFER") {
    if (!input.toWalletId) throw AppError.validation("Giao dịch chuyển khoản định kỳ cần ví đích.");
    await assertWalletOwned(userId, input.toWalletId);
  }
  return prisma.recurringRule.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      amount: input.amount,
      walletId: input.walletId,
      toWalletId: input.type === "TRANSFER" ? input.toWalletId : null,
      categoryId: input.type === "TRANSFER" ? null : (input.categoryId ?? null),
      frequency: input.frequency,
      interval: input.interval,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      nextRunDate: input.startDate,
      note: input.note ?? null,
    },
  });
}

async function getOwnedRule(userId: string, ruleId: string) {
  const rule = await prisma.recurringRule.findUnique({ where: { id: ruleId } });
  if (!rule || rule.userId !== userId) throw AppError.notFound("Không tìm thấy quy tắc định kỳ.");
  return rule;
}

export async function updateRecurringRule(userId: string, ruleId: string, input: UpdateRecurringRuleInput) {
  await getOwnedRule(userId, ruleId);
  return prisma.recurringRule.update({
    where: { id: ruleId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(input.walletId !== undefined ? { walletId: input.walletId } : {}),
      ...(input.toWalletId !== undefined ? { toWalletId: input.toWalletId } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.frequency !== undefined ? { frequency: input.frequency } : {}),
      ...(input.interval !== undefined ? { interval: input.interval } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function deleteRecurringRule(userId: string, ruleId: string) {
  await getOwnedRule(userId, ruleId);
  await prisma.recurringRule.delete({ where: { id: ruleId } });
}

/**
 * Sinh giao dịch cho mọi quy tắc định kỳ đã đến hạn (nextRunDate <= now), có "bắt kịp" (catch-up)
 * nếu job không chạy đúng lịch trong vài ngày. Dùng clientRequestId = `${ruleId}:${nextRunDate}` để
 * idempotent — chạy job nhiều lần trong ngày không tạo giao dịch trùng.
 */
export async function processDueRecurringRules(now: Date = new Date()): Promise<number> {
  const dueRules = await prisma.recurringRule.findMany({
    where: { isActive: true, nextRunDate: { lte: now } },
  });

  let createdCount = 0;
  for (const rule of dueRules) {
    let cursor = rule.nextRunDate;
    let lastRun = rule.lastRunDate;
    // Catch-up: sinh giao dịch cho tất cả các kỳ đã quá hạn, dừng lại nếu vượt endDate hoặc now.
    while (cursor.getTime() <= now.getTime() && (!rule.endDate || cursor.getTime() <= rule.endDate.getTime())) {
      const clientRequestId = `recurring:${rule.id}:${cursor.toISOString().slice(0, 10)}`;
      try {
        await prisma.$transaction(async (tx) => {
          const allocations = rule.type !== "TRANSFER" && rule.categoryId
            ? await calculateAutomaticAllocations(
                tx, rule.userId, [{ categoryId: rule.categoryId, amount: toDecimal(rule.amount) }], rule.type
              )
            : [];
          await tx.transaction.create({
            data: {
              userId: rule.userId,
              type: rule.type,
              name: rule.name,
              amount: rule.amount,
              occurredAt: cursor,
              walletId: rule.walletId,
              toWalletId: rule.toWalletId,
              categoryId: rule.categoryId,
              note: rule.note,
              recurringRuleId: rule.id,
              clientRequestId,
              ...(allocations.length ? { allocations: { create: allocations } } : {}),
            },
          });
        });
        createdCount += 1;
      } catch (err) {
        if (!(typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002")) {
          throw err;
        }
        // Đã tồn tại giao dịch cho kỳ này (idempotent) — bỏ qua, vẫn tiến lịch.
      }
      lastRun = cursor;
      cursor = advanceDate(cursor, rule.frequency, rule.interval);
    }

    await prisma.recurringRule.update({
      where: { id: rule.id },
      data: {
        nextRunDate: cursor,
        lastRunDate: lastRun,
        ...(rule.endDate && cursor.getTime() > rule.endDate.getTime() ? { isActive: false } : {}),
      },
    });
  }
  return createdCount;
}
