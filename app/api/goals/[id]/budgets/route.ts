import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createGoalBudgetSchema } from "@/lib/validation/goal.schema";
import { createGoalBudget } from "@/lib/services/goal.service";

type RouteContext = { params: Promise<{ id: string }> };

export const POST = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = createGoalBudgetSchema.parse(body);
  const budget = await createGoalBudget(userId, id, input);
  return jsonOk(budget, 201);
});
