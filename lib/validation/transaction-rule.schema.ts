import { z } from "zod";

export const transactionRuleSchema = z.discriminatedUnion("action", [
  z.object({
    name: z.string().trim().min(1).max(100),
    pattern: z.string().min(1).max(256),
    action: z.literal("CATEGORY"),
    categoryId: z.string().min(1),
    priority: z.number().int().min(0).max(10000),
    enabled: z.boolean(),
  }).strict(),
  z.object({
    name: z.string().trim().min(1).max(100),
    pattern: z.string().min(1).max(256),
    action: z.literal("TRANSFER"),
    toWalletId: z.string().min(1),
    priority: z.number().int().min(0).max(10000),
    enabled: z.boolean(),
  }).strict(),
]);

export type TransactionRuleInput = z.infer<typeof transactionRuleSchema>;
