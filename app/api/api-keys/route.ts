import type { NextRequest } from "next/server";
import { requireUserId } from "@/lib/auth";
import { generateApiKey, hashApiKey } from "@/lib/api-key";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { createApiKeySchema } from "@/lib/validation/api-key.schema";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const apiKeys = await prisma.apiKey.findMany({
    where: { userId },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true },
    orderBy: { createdAt: "desc" },
  });
  return jsonOk(apiKeys);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const input = createApiKeySchema.parse(await request.json());
  const apiKey = generateApiKey();
  const record = await prisma.apiKey.create({
    data: { userId, name: input.name, keyHash: hashApiKey(apiKey) },
    select: { id: true, name: true, createdAt: true },
  });

  return jsonOk({ ...record, apiKey }, 201);
});
