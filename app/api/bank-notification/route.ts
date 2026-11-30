import type { NextRequest } from "next/server";
import { getBearerApiKey, hashApiKey } from "@/lib/api-key";
import { AppError } from "@/lib/errors";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { readJsonObject } from "@/lib/json-body";
import { prisma } from "@/lib/prisma";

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

  const payload = await readJsonObject(request);
  const log = await prisma.$transaction(async (tx) => {
    const updated = await tx.apiKey.updateMany({
      where: { id: key.id, userId: key.userId },
      data: { lastUsedAt: new Date() },
    });
    if (updated.count === 0) return null;
    return tx.bankNotificationLog.create({
      data: { userId: key.userId, payload },
      select: { id: true, receivedAt: true },
    });
  });

  if (!log) {
    throw new AppError("API key không hợp lệ.", 401, "UNAUTHORIZED");
  }
  return jsonOk({ received: true, logId: log.id, receivedAt: log.receivedAt }, 201);
});
