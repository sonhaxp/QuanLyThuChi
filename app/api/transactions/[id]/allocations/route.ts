import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { setAllocationsSchema } from "@/lib/validation/transaction.schema";
import { setGoalAllocations } from "@/lib/services/transaction.service";

type RouteContext = { params: Promise<{ id: string }> };

export const PUT = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = setAllocationsSchema.parse(body);
  const transaction = await setGoalAllocations(userId, id, input);
  return jsonOk(transaction);
});
