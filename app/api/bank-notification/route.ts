import type { NextRequest } from "next/server";
import { z } from "zod";
import { getBearerApiKey, hashApiKey } from "@/lib/api-key";
import { requireUserId } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { readJsonObject } from "@/lib/json-body";
import { maskBankNotificationBalances } from "@/lib/bank-notification-privacy";
import { prisma } from "@/lib/prisma";
import { saveBankNotification } from "@/lib/services/bank-notification.service";

const pageSchema = z.coerce.number().int().min(1).max(100000).default(1);
const PAGE_SIZE = 20;

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const page = pageSchema.parse(request.nextUrl.searchParams.get("page") ?? undefined);
  const logs = await prisma.bankNotificationLog.findMany({
    where: { userId },
    select: { id: true, payload: true, receivedAt: true, status: true, reason: true, transactionId: true },
    orderBy: [{ receivedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });
  return jsonOk({ logs: logs.slice(0, PAGE_SIZE), page, hasMore: logs.length > PAGE_SIZE });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const apiKey = getBearerApiKey(request.headers.get("authorization"));
  if (!apiKey) {
    throw new AppError("Thiếu hoặc sai định dạng API key.", 401, "UNAUTHORIZED");
  }

  const keyHash = hashApiKey(apiKey);
  const key = await prisma.apiKey.findUnique({
    where: { keyHash },
    select: { id: true, userId: true },
  });
  if (!key) {
    throw new AppError("API key không hợp lệ.", 401, "UNAUTHORIZED");
  }

  const payload = maskBankNotificationBalances(await readJsonObject(request));
  const log = await prisma.$transaction(async (tx) => {
    const updated = await tx.apiKey.updateMany({
      where: { id: key.id, userId: key.userId },
      data: { lastUsedAt: new Date() },
    });
    if (updated.count === 0) return null;
    return saveBankNotification(tx, key.userId, payload);
  });

  if (!log) {
    throw new AppError("API key không hợp lệ.", 401, "UNAUTHORIZED");
  }
  return jsonOk({
    received: true,
    logId: log.id,
    receivedAt: log.receivedAt,
    status: log.status,
    reason: log.reason,
    transactionId: log.transactionId,
  }, 201);
});
