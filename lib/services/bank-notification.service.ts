import type { Prisma } from "@prisma/client";
import { Decimal } from "../money";
import { calculateAutomaticAllocations } from "./goal-allocation-rule.service";
import { loadCompiledRules, matchTransactionRule } from "./transaction-rule.service";

type ParsedNotification =
  | { ok: true; type: "INCOME" | "EXPENSE"; amount: string; note: string }
  | { ok: false; reason: string };

export function parseBankNotification(payload: Prisma.InputJsonObject): ParsedNotification {
  const content: unknown = payload.content;
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    return { ok: false, reason: "Thiếu nội dung thông báo." };
  }
  if (!("appName" in content) || typeof content.appName !== "string" || content.appName.trim().toLowerCase() !== "techcombank") {
    return { ok: false, reason: "Chưa hỗ trợ ứng dụng ngân hàng này." };
  }
  if (!("notificationBody" in content) || typeof content.notificationBody !== "string") {
    return { ok: false, reason: "Thiếu nội dung thông báo ngân hàng." };
  }

  const body = content.notificationBody;
  const firstLine = body.split(/\r?\n/, 1)[0].trim();
  const match = /^([+-])\s*VND\s+((?:\d{1,3}(?:,\d{3})+|\d+))$/i.exec(firstLine);
  if (!match) {
    return { ok: false, reason: "Không nhận diện được số tiền VND có dấu +/- ở dòng đầu." };
  }
  const amount = match[2].replace(/,/g, "").replace(/^0+/, "") || "0";
  if (amount === "0" || amount.length > 16) {
    return { ok: false, reason: "Số tiền phải lớn hơn 0 và không vượt quá giới hạn lưu trữ." };
  }

  return {
    ok: true,
    type: match[1] === "+" ? "INCOME" : "EXPENSE",
    amount,
    note: body.slice(0, 1000),
  };
}

export async function saveBankNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  payload: Prisma.InputJsonObject
) {
  const parsed = parseBankNotification(payload);
  const receivedAt = new Date();
  if (!parsed.ok) {
    return tx.bankNotificationLog.create({
      data: { userId, payload, receivedAt, status: "SKIPPED", reason: parsed.reason },
      select: { id: true, receivedAt: true, status: true, reason: true, transactionId: true },
    });
  }

  const wallet = await tx.wallet.upsert({
    where: { userId_notificationSource: { userId, notificationSource: "bank" } },
    create: { userId, name: "Thông báo ngân hàng", type: "BANK", notificationSource: "bank" },
    update: { notificationSource: "bank" },
    select: { id: true, isArchived: true },
  });
  if (wallet.isArchived) {
    return tx.bankNotificationLog.create({
      data: { userId, payload, receivedAt, status: "SKIPPED", reason: "Ví thông báo ngân hàng đã bị đóng." },
      select: { id: true, receivedAt: true, status: true, reason: true, transactionId: true },
    });
  }
  const rules = await loadCompiledRules(tx, userId);
  const match = matchTransactionRule(rules, userId, parsed.type, wallet.id, "Thông báo Techcombank", parsed.note);
  const categoryId = match && !match.issue && match.rule.action === "CATEGORY" ? match.rule.categoryId : null;
  const toWalletId = match && !match.issue && match.rule.action === "TRANSFER" ? match.rule.toWalletId : null;
  const allocations = categoryId
    ? await calculateAutomaticAllocations(tx, userId, [{ categoryId, amount: new Decimal(parsed.amount) }], parsed.type)
    : [];
  const transaction = await tx.transaction.create({
    data: {
      userId,
      walletId: wallet.id,
      type: toWalletId ? "TRANSFER" : parsed.type,
      categoryId,
      toWalletId,
      amount: parsed.amount,
      name: "Thông báo Techcombank",
      note: parsed.note,
      occurredAt: receivedAt,
      ...(allocations.length ? { allocations: { create: allocations } } : {}),
    },
    select: { id: true },
  });
  return tx.bankNotificationLog.create({
    data: { userId, payload, receivedAt, status: "CREATED", transactionId: transaction.id, reason: match?.issue ?? null },
    select: { id: true, receivedAt: true, status: true, reason: true, transactionId: true },
  });
}
