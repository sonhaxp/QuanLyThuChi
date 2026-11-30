import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { updateGoalSchema } from "@/lib/validation/goal.schema";
import { deleteGoal, getGoalSummary, updateGoal } from "@/lib/services/goal.service";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const summary = await getGoalSummary(userId, id);
  const [tasks, budgets, childGoals] = await Promise.all([
    prisma.goalTask.findMany({ where: { goalId: id }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    prisma.goalBudget.findMany({ where: { goalId: id }, include: { category: true } }),
    prisma.goal.findMany({ where: { parentGoalId: id } }),
  ]);
  return jsonOk({ ...summary, tasks, budgets, childGoals });
});

export const PATCH = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = updateGoalSchema.parse(body);
  const goal = await updateGoal(userId, id, input);
  return jsonOk(goal);
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  await deleteGoal(userId, id);
  return jsonOk({ deleted: true });
});
