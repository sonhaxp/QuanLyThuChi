import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { updateRecurringRuleSchema } from "@/lib/validation/recurring.schema";
import { deleteRecurringRule, updateRecurringRule } from "@/lib/services/recurring.service";

type RouteContext = { params: Promise<{ id: string }> };

export const PATCH = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = updateRecurringRuleSchema.parse(body);
  const rule = await updateRecurringRule(userId, id, input);
  return jsonOk(rule);
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  await deleteRecurringRule(userId, id);
  return jsonOk({ deleted: true });
});
