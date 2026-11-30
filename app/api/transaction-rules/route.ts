import type { NextRequest } from "next/server";
import { requireUserId } from "@/lib/auth";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { transactionRuleSchema } from "@/lib/validation/transaction-rule.schema";
import { listTransactionRules, saveTransactionRule } from "@/lib/services/transaction-rule.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  return jsonOk(await listTransactionRules(userId));
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const input = transactionRuleSchema.parse(await request.json());
  return jsonOk(await saveTransactionRule(userId, input), 201);
});
