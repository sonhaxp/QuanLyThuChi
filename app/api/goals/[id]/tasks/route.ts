import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createGoalTaskSchema } from "@/lib/validation/goal.schema";
import { createGoalTask } from "@/lib/services/goal.service";

type RouteContext = { params: Promise<{ id: string }> };

export const POST = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = createGoalTaskSchema.parse(body);
  const task = await createGoalTask(userId, id, input);
  return jsonOk(task, 201);
});
