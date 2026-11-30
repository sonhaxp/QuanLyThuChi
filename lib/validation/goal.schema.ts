import { z } from "zod";
import { zMoney, zOptionalDateTime, Decimal } from "./common";

export const goalTypeSchema = z.enum([
  "FINANCIAL",
  "TASK_BASED",
  "QUANTITY_BASED",
  "TIME_BASED",
  "MANUAL",
  "COMPOSITE",
]);
export const goalStatusSchema = z.enum([
  "NOT_STARTED",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
]);
export const financialMetricSchema = z.enum([
  "REVENUE",
  "NET_INCOME",
  "ACCUMULATED_AMOUNT",
  "CUSTOM",
]);

export const createGoalSchema = z
  .object({
    name: z.string().trim().min(1, "Tên mục tiêu không được để trống.").max(150),
    description: z.string().max(2000).optional().nullable(),
    imageUrl: z.string().url().max(2000).optional().nullable(),
    type: goalTypeSchema,
    startDate: z.coerce.date().default(() => new Date()),
    endDateExpected: zOptionalDateTime,
    targetValue: zMoney({ allowNegative: false }).optional().nullable(),
    unit: z.string().max(50).optional().nullable(),
    status: goalStatusSchema.default("NOT_STARTED"),
    note: z.string().max(2000).optional().nullable(),
    parentGoalId: z.string().min(1).optional().nullable(),
    weight: zMoney({ allowNegative: false }).default(new Decimal(1)),

    financialMetric: financialMetricSchema.optional(),
    customActualValue: zMoney({ allowNegative: true }).optional().nullable(),

    quantityCurrentValue: zMoney({ allowNegative: true }).optional(),

    timeTargetCount: z.number().int().positive().optional().nullable(),
    timeCompletedCount: z.number().int().min(0).default(0),

    manualProgressValue: zMoney({ allowNegative: true }).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "FINANCIAL" && !data.financialMetric) {
      ctx.addIssue({
        code: "custom",
        path: ["financialMetric"],
        message: "Mục tiêu tài chính phải chọn chỉ số dùng để tính tiến độ.",
      });
    }
    if (data.type === "QUANTITY_BASED" && (data.targetValue === null || data.targetValue === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["targetValue"],
        message: "Mục tiêu số lượng phải có giá trị mục tiêu.",
      });
    }
    if (data.type === "TIME_BASED" && !data.endDateExpected && !data.timeTargetCount) {
      ctx.addIssue({
        code: "custom",
        path: ["timeTargetCount"],
        message: "Mục tiêu thời gian cần có ngày kết thúc dự kiến hoặc số buổi mục tiêu.",
      });
    }
  });
export type CreateGoalInput = z.infer<typeof createGoalSchema>;

export const updateGoalSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  description: z.string().max(2000).optional().nullable(),
  imageUrl: z.string().url().max(2000).optional().nullable(),
  startDate: z.coerce.date().optional(),
  endDateExpected: zOptionalDateTime.optional(),
  targetValue: zMoney({ allowNegative: false }).optional().nullable(),
  unit: z.string().max(50).optional().nullable(),
  status: goalStatusSchema.optional(),
  note: z.string().max(2000).optional().nullable(),
  parentGoalId: z.string().min(1).optional().nullable(),
  weight: zMoney({ allowNegative: false }).optional(),
  financialMetric: financialMetricSchema.optional(),
  customActualValue: zMoney({ allowNegative: true }).optional().nullable(),
  quantityCurrentValue: zMoney({ allowNegative: true }).optional(),
  timeTargetCount: z.number().int().positive().optional().nullable(),
  timeCompletedCount: z.number().int().min(0).optional(),
  manualProgressValue: zMoney({ allowNegative: true }).optional().nullable(),
});
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;

export const goalTaskStatusSchema = z.enum(["NOT_STARTED", "IN_PROGRESS", "DONE", "CANCELLED"]);

export const createGoalTaskSchema = z.object({
  name: z.string().trim().min(1, "Tên công việc không được để trống.").max(150),
  description: z.string().max(2000).optional().nullable(),
  startDate: z.coerce.date().optional().nullable(),
  deadline: z.coerce.date().optional().nullable(),
  status: goalTaskStatusSchema.default("NOT_STARTED"),
  weight: zMoney({ allowNegative: false }).default(new Decimal(1)),
  parentTaskId: z.string().min(1).optional().nullable(),
  order: z.number().int().default(0),
});
export type CreateGoalTaskInput = z.infer<typeof createGoalTaskSchema>;

export const updateGoalTaskSchema = createGoalTaskSchema.partial();
export type UpdateGoalTaskInput = z.infer<typeof updateGoalTaskSchema>;

export const createGoalBudgetSchema = z.object({
  categoryId: z.string().min(1),
  budgetAmount: zMoney(),
});
export type CreateGoalBudgetInput = z.infer<typeof createGoalBudgetSchema>;

export const updateGoalBudgetSchema = z.object({
  budgetAmount: zMoney(),
});
export type UpdateGoalBudgetInput = z.infer<typeof updateGoalBudgetSchema>;
