import { z } from "zod";
import { zMoney } from "./common";
import { transactionTypeSchema } from "./transaction.schema";

export const recurringFrequencySchema = z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);

export const createRecurringRuleSchema = z.object({
  name: z.string().trim().min(1, "Tên giao dịch định kỳ không được để trống.").max(150),
  type: transactionTypeSchema,
  amount: zMoney(),
  walletId: z.string().min(1),
  toWalletId: z.string().min(1).optional().nullable(),
  categoryId: z.string().min(1).optional().nullable(),
  frequency: recurringFrequencySchema,
  interval: z.number().int().min(1).default(1),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional().nullable(),
  note: z.string().max(1000).optional().nullable(),
});
export type CreateRecurringRuleInput = z.infer<typeof createRecurringRuleSchema>;

export const updateRecurringRuleSchema = createRecurringRuleSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateRecurringRuleInput = z.infer<typeof updateRecurringRuleSchema>;
