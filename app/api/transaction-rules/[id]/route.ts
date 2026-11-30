import type { NextRequest } from "next/server";
import { requireUserId } from "@/lib/auth";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { transactionRuleSchema } from "@/lib/validation/transaction-rule.schema";
import { deleteTransactionRule, saveTransactionRule } from "@/lib/services/transaction-rule.service";

type RouteContext = { params: Promise<{ id: string }> };

export const PUT = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const input = transactionRuleSchema.parse(await request.json());
  return jsonOk(await saveTransactionRule(userId, input, id));
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  await deleteTransactionRule(userId, id);
  return jsonOk({ deleted: true });
});
