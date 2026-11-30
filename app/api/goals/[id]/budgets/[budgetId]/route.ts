import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { updateGoalBudgetSchema } from "@/lib/validation/goal.schema";
import { deleteGoalBudget, updateGoalBudget } from "@/lib/services/goal.service";

type RouteContext = { params: Promise<{ id: string; budgetId: string }> };

export const PATCH = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id, budgetId } = await params;
  const body = await request.json();
  const input = updateGoalBudgetSchema.parse(body);
  const budget = await updateGoalBudget(userId, id, budgetId, input);
  return jsonOk(budget);
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id, budgetId } = await params;
  await deleteGoalBudget(userId, id, budgetId);
  return jsonOk({ deleted: true });
});
