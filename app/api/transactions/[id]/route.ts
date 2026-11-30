import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { updateTransactionSchema } from "@/lib/validation/transaction.schema";
import { deleteTransaction, getTransaction, updateTransaction } from "@/lib/services/transaction.service";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const transaction = await getTransaction(userId, id);
  return jsonOk(transaction);
});

export const PATCH = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = updateTransactionSchema.parse(body);
  const transaction = await updateTransaction(userId, id, input);
  return jsonOk(transaction);
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  await deleteTransaction(userId, id);
  return jsonOk({ deleted: true });
});
