import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireUserId } from "@/lib/auth";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { applyTransactionRules } from "@/lib/services/transaction-rule.service";

const applySchema = z.object({
  items: z.array(z.object({
    id: z.string().min(1).max(100),
    updatedAt: z.iso.datetime(),
    ruleId: z.string().min(1).max(100),
    targetId: z.string().min(1).max(100),
  }).strict()).min(1).max(50)
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length, "ID giao dịch không được trùng nhau."),
}).strict();

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const input = applySchema.parse(await request.json());
  return jsonOk(await applyTransactionRules(userId, input.items));
});
