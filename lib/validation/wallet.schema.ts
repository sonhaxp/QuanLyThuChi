import { z } from "zod";
import { zMoney, Decimal } from "./common";

export const walletTypeSchema = z.enum(["CASH", "BANK", "EWALLET", "OTHER"]);

export const createWalletSchema = z.object({
  name: z.string().trim().min(1, "Tên ví không được để trống.").max(100),
  type: walletTypeSchema.default("CASH"),
  initialBalance: zMoney({ allowNegative: true }).default(new Decimal(0)),
  icon: z.string().max(50).optional().nullable(),
  color: z.string().max(30).optional().nullable(),
});
export type CreateWalletInput = z.infer<typeof createWalletSchema>;

export const updateWalletSchema = createWalletSchema.partial().extend({
  isArchived: z.boolean().optional(),
});
export type UpdateWalletInput = z.infer<typeof updateWalletSchema>;

export const transferSchema = z.object({
  fromWalletId: z.string().min(1),
  toWalletId: z.string().min(1),
  amount: zMoney(),
  occurredAt: z.coerce.date().default(() => new Date()),
  note: z.string().max(500).optional().nullable(),
  clientRequestId: z.string().max(100).optional().nullable(),
});
export type TransferInput = z.infer<typeof transferSchema>;
