import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { getGoalsReport } from "@/lib/services/report.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const report = await getGoalsReport(userId);
  return jsonOk(report);
});
