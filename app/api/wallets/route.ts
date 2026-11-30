import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createWalletSchema } from "@/lib/validation/wallet.schema";
import { createWallet, listWallets } from "@/lib/services/wallet.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const includeArchived = request.nextUrl.searchParams.get("includeArchived") === "true";
  const wallets = await listWallets(userId, includeArchived);
  return jsonOk(wallets);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const body = await request.json();
  const input = createWalletSchema.parse(body);
  const wallet = await createWallet(userId, input);
  return jsonOk(wallet, 201);
});
