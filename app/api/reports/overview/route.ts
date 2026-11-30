import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk, jsonError } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { getOverviewReport } from "@/lib/services/report.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const fromParam = request.nextUrl.searchParams.get("from");
  const toParam = request.nextUrl.searchParams.get("to");

  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1);
  const defaultTo = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const from = fromParam ? new Date(fromParam) : defaultFrom;
  const to = toParam ? new Date(toParam) : defaultTo;
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    return jsonError("Khoảng thời gian không hợp lệ.", 422);
  }

  const report = await getOverviewReport(userId, { from, to });
  return jsonOk(report);
});
