import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireUserId } from "@/lib/auth";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { previewTransactionRules } from "@/lib/services/transaction-rule.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const cursor = z.string().min(1).max(100).optional().parse(request.nextUrl.searchParams.get("cursor") ?? undefined);
  return jsonOk(await previewTransactionRules(userId, cursor));
});
