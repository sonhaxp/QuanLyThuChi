import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { transferSchema } from "@/lib/validation/wallet.schema";
import { transferBetweenWallets } from "@/lib/services/wallet.service";

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const body = await request.json();
  const input = transferSchema.parse(body);
  const transaction = await transferBetweenWallets(userId, input);
  return jsonOk(transaction, 201);
});
