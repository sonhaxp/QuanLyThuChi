import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createTransactionSchema, listTransactionsQuerySchema } from "@/lib/validation/transaction.schema";
import { createTransaction, listTransactions } from "@/lib/services/transaction.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const query = listTransactionsQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  const result = await listTransactions(userId, query);
  return jsonOk(result);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const body = await request.json();
  const input = createTransactionSchema.parse(body);
  const transaction = await createTransaction(userId, input);
  return jsonOk(transaction, 201);
});
