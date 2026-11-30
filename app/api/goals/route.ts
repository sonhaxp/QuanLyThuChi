import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createGoalSchema, goalStatusSchema, goalTypeSchema } from "@/lib/validation/goal.schema";
import { createGoal, listGoals } from "@/lib/services/goal.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const statusParam = request.nextUrl.searchParams.get("status");
  const typeParam = request.nextUrl.searchParams.get("type");
  const goals = await listGoals(userId, {
    status: statusParam ? goalStatusSchema.parse(statusParam) : undefined,
    type: typeParam ? goalTypeSchema.parse(typeParam) : undefined,
  });
  return jsonOk(goals);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const body = await request.json();
  const input = createGoalSchema.parse(body);
  const goal = await createGoal(userId, input);
  return jsonOk(goal, 201);
});
