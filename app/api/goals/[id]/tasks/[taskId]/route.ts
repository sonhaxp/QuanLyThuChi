import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { updateGoalTaskSchema } from "@/lib/validation/goal.schema";
import { deleteGoalTask, updateGoalTask } from "@/lib/services/goal.service";

type RouteContext = { params: Promise<{ id: string; taskId: string }> };

export const PATCH = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id, taskId } = await params;
  const body = await request.json();
  const input = updateGoalTaskSchema.parse(body);
  const task = await updateGoalTask(userId, id, taskId, input);
  return jsonOk(task);
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id, taskId } = await params;
  await deleteGoalTask(userId, id, taskId);
  return jsonOk({ deleted: true });
});
