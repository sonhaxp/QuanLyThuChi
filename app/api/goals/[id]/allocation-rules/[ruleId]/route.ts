import type { NextRequest } from "next/server";
import { requireUserId } from "@/lib/auth";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { deleteGoalAllocationRule } from "@/lib/services/goal-allocation-rule.service";

type RouteContext = { params: Promise<{ id: string; ruleId: string }> };

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id, ruleId } = await params;
  await deleteGoalAllocationRule(userId, id, ruleId);
  return jsonOk({ deleted: true });
});
