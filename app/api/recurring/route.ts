import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createRecurringRuleSchema } from "@/lib/validation/recurring.schema";
import { createRecurringRule, listRecurringRules } from "@/lib/services/recurring.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const rules = await listRecurringRules(userId);
  return jsonOk(rules);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const body = await request.json();
  const input = createRecurringRuleSchema.parse(body);
  const rule = await createRecurringRule(userId, input);
  return jsonOk(rule, 201);
});
