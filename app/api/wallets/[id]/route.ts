import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { updateWalletSchema } from "@/lib/validation/wallet.schema";
import { archiveWallet, deleteWallet, getWallet, updateWallet } from "@/lib/services/wallet.service";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const wallet = await getWallet(userId, id);
  return jsonOk(wallet);
});

export const PATCH = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = updateWalletSchema.parse(body);
  const wallet = await updateWallet(userId, id, input);
  return jsonOk(wallet);
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const shouldArchive = request.nextUrl.searchParams.get("archive") === "true";
  if (shouldArchive) {
    await archiveWallet(userId, id);
  } else {
    await deleteWallet(userId, id);
  }
  return jsonOk({ deleted: true });
});
