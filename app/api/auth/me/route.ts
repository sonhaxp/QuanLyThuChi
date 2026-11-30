import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return jsonOk({ id: user.id, email: user.email, name: user.name });
});
