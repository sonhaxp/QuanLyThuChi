import { Decimal } from "decimal.js";

export type GoalTypeLiteral =
  | "FINANCIAL"
  | "TASK_BASED"
  | "QUANTITY_BASED"
  | "TIME_BASED"
  | "MANUAL"
  | "COMPOSITE";

export type GoalStatusLiteral =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELLED";

export type FinancialMetricLiteral = "REVENUE" | "NET_INCOME" | "ACCUMULATED_AMOUNT" | "CUSTOM";
export type TransactionTypeLiteral = "INCOME" | "EXPENSE" | "TRANSFER";
export type GoalTaskStatusLiteral = "NOT_STARTED" | "IN_PROGRESS" | "DONE" | "CANCELLED";

/**
 * Kết quả tính tiến độ chuẩn hóa, dùng chung cho mọi phương pháp tính.
 * `progressPercent` luôn được giới hạn [0, 100] để hiển thị.
 * `actualValueRaw` giữ nguyên giá trị gốc (có thể âm hoặc vượt mục tiêu) để không mất thông tin.
 */
export interface GoalProgressResult {
  progressPercent: Decimal;
  actualValueRaw: Decimal | null;
  isOverTarget: boolean;
  details: Record<string, unknown>;
}

export interface GoalAllocationInput {
  transactionType: TransactionTypeLiteral;
  allocatedAmount: Decimal;
  countsTowardProgress: boolean;
  categoryId?: string | null;
}

export interface GoalBudgetInput {
  categoryId: string;
  budgetAmount: Decimal;
}

export interface FinancialGoalInput {
  kind: "FINANCIAL";
  targetValue: Decimal | null;
  financialMetric: FinancialMetricLiteral;
  customActualValue: Decimal | null;
  allocations: GoalAllocationInput[];
  budgets: GoalBudgetInput[];
}

export interface TaskBasedGoalInput {
  kind: "TASK_BASED";
  tasks: Array<{ status: GoalTaskStatusLiteral; weight: Decimal }>;
}

export interface QuantityBasedGoalInput {
  kind: "QUANTITY_BASED";
  currentValue: Decimal;
  targetValue: Decimal;
}

export interface TimeBasedGoalInput {
  kind: "TIME_BASED";
  startDate: Date;
  endDateExpected: Date | null;
  targetCount: number | null;
  completedCount: number;
  now?: Date;
}

export interface ManualGoalInput {
  kind: "MANUAL";
  manualProgressValue: Decimal | null;
}

export interface CompositeGoalInput {
  kind: "COMPOSITE";
  children: Array<{ progressPercent: Decimal; weight: Decimal; status: GoalStatusLiteral }>;
}

export type GoalProgressInput =
  | FinancialGoalInput
  | TaskBasedGoalInput
  | QuantityBasedGoalInput
  | TimeBasedGoalInput
  | ManualGoalInput
  | CompositeGoalInput;
