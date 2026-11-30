import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireUserId } from "@/lib/auth";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { Decimal } from "@/lib/money";
import { listGoalAllocationRules, saveGoalAllocationRule } from "@/lib/services/goal-allocation-rule.service";

type RouteContext = { params: Promise<{ id: string }> };
const ruleSchema = z.object({
  categoryId: z.string().min(1),
  percentage: z.union([z.string(), z.number()]).transform(String)
    .refine((value) => /^(?:100(?:\.0{1,2})?|\d{1,2}(?:\.\d{1,2})?)$/.test(value) && new Decimal(value).greaterThan(0),
      "Tỷ lệ phải lớn hơn 0 và không vượt quá 100%, tối đa 2 chữ số thập phân."),
});

export const GET = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  return jsonOk(await listGoalAllocationRules(userId, id));
});

export const POST = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const input = ruleSchema.parse(await request.json());
  return jsonOk(await saveGoalAllocationRule(userId, id, input.categoryId, new Decimal(input.percentage)));
});
