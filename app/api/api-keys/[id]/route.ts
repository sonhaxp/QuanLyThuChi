import type { NextRequest } from "next/server";
import { requireUserId } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const result = await prisma.apiKey.deleteMany({ where: { id, userId } });
  if (result.count === 0) {
    throw AppError.notFound("Không tìm thấy API key.");
  }
  return jsonOk({ deleted: true });
});
