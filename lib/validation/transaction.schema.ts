import { z } from "zod";
import { zMoney, zDateTime } from "./common";

export const transactionTypeSchema = z.enum(["INCOME", "EXPENSE", "TRANSFER"]);

const splitSchema = z.object({
  categoryId: z.string().min(1),
  amount: zMoney(),
  note: z.string().max(300).optional().nullable(),
});

const goalAllocationSchema = z.object({
  goalId: z.string().min(1),
  allocatedAmount: zMoney(),
  countsTowardProgress: z.boolean().default(true),
  note: z.string().max(300).optional().nullable(),
});

const baseTransactionFields = {
  name: z.string().trim().min(1, "Tên giao dịch không được để trống.").max(150),
  amount: zMoney(),
  occurredAt: zDateTime,
  note: z.string().max(1000).optional().nullable(),
  receiptImageUrl: z.string().url().max(2000).optional().nullable(),
  clientRequestId: z.string().max(100).optional().nullable(),
  splits: z.array(splitSchema).optional(),
  goalAllocations: z.array(goalAllocationSchema).optional(),
};

export const createTransactionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("INCOME"),
    walletId: z.string().min(1, "Vui lòng chọn ví nhận tiền."),
    categoryId: z.string().min(1).optional().nullable(),
    ...baseTransactionFields,
  }),
  z.object({
    type: z.literal("EXPENSE"),
    walletId: z.string().min(1, "Vui lòng chọn ví thanh toán."),
    categoryId: z.string().min(1).optional().nullable(),
    ...baseTransactionFields,
  }),
  z.object({
    type: z.literal("TRANSFER"),
    walletId: z.string().min(1, "Vui lòng chọn ví nguồn."),
    toWalletId: z.string().min(1, "Vui lòng chọn ví đích."),
    ...baseTransactionFields,
  }),
]);
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export const updateTransactionSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  amount: zMoney().optional(),
  occurredAt: zDateTime.optional(),
  walletId: z.string().min(1).optional(),
  toWalletId: z.string().min(1).optional().nullable(),
  categoryId: z.string().min(1).optional().nullable(),
  note: z.string().max(1000).optional().nullable(),
  receiptImageUrl: z.string().url().max(2000).optional().nullable(),
  splits: z.array(splitSchema).optional(),
  goalAllocations: z.array(goalAllocationSchema).optional(),
});
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  type: transactionTypeSchema.optional(),
  categoryId: z.string().min(1).optional(),
  walletId: z.string().min(1).optional(),
  goalId: z.string().min(1).optional(),
  search: z.string().max(200).optional(),
});
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export const setAllocationsSchema = z.object({
  allocations: z.array(goalAllocationSchema),
});
export type SetAllocationsInput = z.infer<typeof setAllocationsSchema>;
