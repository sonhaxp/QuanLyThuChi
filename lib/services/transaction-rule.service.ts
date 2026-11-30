import { RE2JS, RE2JSCompileException, RE2JSSyntaxException } from "re2js";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { AppError } from "../errors";
import { maskBalanceText } from "../bank-notification-privacy";
import { toDecimal } from "../money";
import { calculateAutomaticAllocations } from "./goal-allocation-rule.service";
import type { TransactionRuleInput } from "../validation/transaction-rule.schema";

const ruleInclude = {
  category: { select: { id: true, userId: true, name: true, kind: true, isArchived: true } },
  toWallet: { select: { id: true, userId: true, name: true, type: true, isArchived: true } },
} satisfies Prisma.TransactionRuleInclude;

type Rule = Prisma.TransactionRuleGetPayload<{ include: typeof ruleInclude }>;
type CompiledRule = { rule: Rule; regex: RE2JS };

function compilePattern(pattern: string): RE2JS {
  try {
    return RE2JS.compile(pattern, RE2JS.CASE_INSENSITIVE | RE2JS.MULTILINE);
  } catch (error) {
    if (error instanceof RE2JSSyntaxException || error instanceof RE2JSCompileException) {
      throw AppError.validation(`Regex không hợp lệ hoặc không được hỗ trợ: ${error.message}`);
    }
    throw error;
  }
}

export async function listTransactionRules(userId: string) {
  return prisma.transactionRule.findMany({
    where: { userId },
    include: ruleInclude,
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}

export async function saveTransactionRule(userId: string, input: TransactionRuleInput, id?: string) {
  compilePattern(input.pattern);
  if (id) {
    const existing = await prisma.transactionRule.findFirst({ where: { id, userId }, select: { id: true } });
    if (!existing) throw AppError.notFound("Không tìm thấy quy tắc.");
  }
  if (input.action === "CATEGORY") {
    const category = await prisma.category.findFirst({ where: { id: input.categoryId, userId } });
    if (!category || category.isArchived) throw AppError.validation("Danh mục không tồn tại hoặc đã lưu trữ.");
  } else {
    const wallet = await prisma.wallet.findFirst({ where: { id: input.toWalletId, userId } });
    if (!wallet || wallet.isArchived || wallet.type !== "CASH") {
      throw AppError.validation("Vui lòng chọn ví tiền mặt còn hoạt động.");
    }
  }
  const data = {
    name: input.name,
    pattern: input.pattern,
    action: input.action,
    categoryId: input.action === "CATEGORY" ? input.categoryId : null,
    toWalletId: input.action === "TRANSFER" ? input.toWalletId : null,
    priority: input.priority,
    enabled: input.enabled,
  };
  if (id) {
    return prisma.transactionRule.update({ where: { id, userId }, data, include: ruleInclude });
  }
  return prisma.transactionRule.create({ data: { ...data, userId }, include: ruleInclude });
}

export async function deleteTransactionRule(userId: string, id: string) {
  const deleted = await prisma.transactionRule.deleteMany({ where: { id, userId } });
  if (!deleted.count) throw AppError.notFound("Không tìm thấy quy tắc.");
}

export async function loadCompiledRules(db: Prisma.TransactionClient, userId: string): Promise<CompiledRule[]> {
  const rules = await db.transactionRule.findMany({
    where: { userId, enabled: true },
    include: ruleInclude,
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
  return rules.map((rule) => ({ rule, regex: compilePattern(rule.pattern) }));
}

export function matchTransactionRule(
  rules: CompiledRule[],
  userId: string,
  type: "INCOME" | "EXPENSE",
  walletId: string,
  name: string,
  note: string | null
) {
  const text = maskBalanceText(`${name}\n${note ?? ""}`);
  for (const { rule, regex } of rules) {
    if (rule.action === "CATEGORY" && rule.category && rule.category.kind !== type) continue;
    if (rule.action === "TRANSFER" && type !== "EXPENSE") continue;
    if (!regex.test(text)) continue;
    if (rule.action === "CATEGORY") {
      if (!rule.category || rule.category.userId !== userId || rule.category.isArchived) {
        return { rule, issue: "Danh mục của quy tắc không còn khả dụng." };
      }
    } else if (!rule.toWallet || rule.toWallet.userId !== userId || rule.toWallet.type !== "CASH"
      || rule.toWallet.isArchived || rule.toWallet.id === walletId) {
      return { rule, issue: "Ví tiền mặt đích của quy tắc không còn khả dụng hoặc trùng ví nguồn." };
    }
    return { rule, issue: null };
  }
  return null;
}

const PREVIEW_SIZE = 50;

export async function previewTransactionRules(userId: string, cursor?: string) {
  const [rules, transactions] = await Promise.all([
    loadCompiledRules(prisma, userId),
    prisma.transaction.findMany({
      where: {
        userId, type: { in: ["INCOME", "EXPENSE"] }, categoryId: null,
        splits: { none: {} },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: {
        id: true, type: true, name: true, note: true, amount: true, occurredAt: true, updatedAt: true, walletId: true,
        wallet: { select: { name: true } },
        manualGoalAllocation: true, _count: { select: { allocations: true } },
      },
      orderBy: { id: "asc" },
      take: PREVIEW_SIZE + 1,
    }),
  ]);
  const page = transactions.slice(0, PREVIEW_SIZE);
  const matches = page.flatMap((transaction) => {
    if (transaction.type === "TRANSFER") return [];
    const match = matchTransactionRule(rules, userId, transaction.type, transaction.walletId, transaction.name, transaction.note);
    if (!match) return [];
    const issue = match.issue ?? (match.rule.action === "TRANSFER"
      && (transaction.manualGoalAllocation || transaction._count.allocations > 0)
      ? "Giao dịch đã có phân bổ mục tiêu, không tự chuyển loại." : null);
    return [{
      id: transaction.id, name: maskBalanceText(transaction.name), note: maskBalanceText(transaction.note ?? ""),
      amount: transaction.amount, type: transaction.type, occurredAt: transaction.occurredAt,
      updatedAt: transaction.updatedAt, sourceWalletName: transaction.wallet.name,
      ruleId: match.rule.id, targetId: match.rule.categoryId ?? match.rule.toWalletId,
      ruleName: match.rule.name, action: match.rule.action,
      targetName: match.rule.category?.name ?? match.rule.toWallet?.name ?? "",
      issue,
    }];
  });
  return {
    matches,
    nextCursor: transactions.length > PREVIEW_SIZE ? page[page.length - 1].id : null,
    scanned: page.length,
  };
}

export async function applyTransactionRules(
  userId: string,
  items: Array<{ id: string; updatedAt: string; ruleId: string; targetId: string }>
) {
  return prisma.$transaction(async (tx) => {
    const rules = await loadCompiledRules(tx, userId);
    let updated = 0;
    const skipped: Array<{ id: string; reason: string }> = [];
    for (const item of [...items].sort((a, b) => a.id.localeCompare(b.id))) {
      const { id } = item;
      await tx.$queryRaw`SELECT "id" FROM "transactions" WHERE "id" = ${id} AND "userId" = ${userId} FOR UPDATE`;
      const transaction = await tx.transaction.findFirst({
        where: { id, userId },
        include: { splits: { select: { id: true } }, allocations: { select: { id: true } } },
      });
      if (!transaction || transaction.type === "TRANSFER" || transaction.categoryId || transaction.splits.length) {
        skipped.push({ id, reason: "Giao dịch không tồn tại hoặc đã có danh mục/phân chia." });
        continue;
      }
      if (transaction.updatedAt.toISOString() !== item.updatedAt) {
        skipped.push({ id, reason: "Giao dịch đã thay đổi sau khi xem trước." });
        continue;
      }
      const match = matchTransactionRule(rules, userId, transaction.type, transaction.walletId, transaction.name, transaction.note);
      if (!match || match.issue) {
        skipped.push({ id, reason: match?.issue ?? "Không còn quy tắc phù hợp." });
        continue;
      }
      if (match.rule.id !== item.ruleId || (match.rule.categoryId ?? match.rule.toWalletId) !== item.targetId) {
        skipped.push({ id, reason: "Quy tắc hoặc đích áp dụng đã thay đổi sau khi xem trước." });
        continue;
      }
      if (match.rule.action === "TRANSFER") {
        if (transaction.manualGoalAllocation || transaction.allocations.length) {
          skipped.push({ id, reason: "Giao dịch đã có phân bổ mục tiêu, không tự chuyển loại." });
          continue;
        }
        await tx.transaction.update({
          where: { id },
          data: { type: "TRANSFER", toWalletId: match.rule.toWalletId },
        });
      } else {
        const categoryId = match.rule.categoryId;
        if (!categoryId) throw AppError.validation("Quy tắc thiếu danh mục.");
        const allocations = transaction.manualGoalAllocation ? null
          : await calculateAutomaticAllocations(tx, userId, [{ categoryId, amount: toDecimal(transaction.amount) }], transaction.type);
        if (allocations) await tx.goalAllocation.deleteMany({ where: { transactionId: id } });
        await tx.transaction.update({
          where: { id },
          data: {
            categoryId,
            ...(allocations ? { allocations: { create: allocations } } : {}),
          },
        });
      }
      updated++;
    }
    return { updated, skipped };
  }, { timeout: 30000 });
}
