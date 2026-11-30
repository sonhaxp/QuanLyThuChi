import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { listGoalProgressHistory, listGoalStatusHistory } from "@/lib/services/goal.service";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const [progressHistory, statusHistory] = await Promise.all([
    listGoalProgressHistory(userId, id),
    listGoalStatusHistory(userId, id),
  ]);
  return jsonOk({ progressHistory, statusHistory });
});
