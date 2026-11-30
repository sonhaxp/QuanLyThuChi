// Kiểu dữ liệu dùng ở client, phản ánh payload JSON trả về từ API (Decimal/Date -> string khi serialize).

export interface WalletDto {
  id: string;
  name: string;
  type: "CASH" | "BANK" | "EWALLET" | "OTHER";
  initialBalance: string;
  currentBalance: string;
  icon: string | null;
  color: string | null;
  isArchived: boolean;
  createdAt: string;
}

export interface CategoryDto {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  icon: string | null;
  color: string | null;
  parentId: string | null;
  isArchived: boolean;
}

export interface TransactionSplitDto {
  id: string;
  categoryId: string;
  amount: string;
  note: string | null;
  category?: CategoryDto;
}

export interface GoalAllocationDto {
  id: string;
  transactionId: string;
  goalId: string;
  allocatedAmount: string;
  countsTowardProgress: boolean;
  note: string | null;
  goal?: { id: string; name: string; type: string };
}

export interface TransactionDto {
  id: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  name: string;
  amount: string;
  occurredAt: string;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  note: string | null;
  receiptImageUrl: string | null;
  splits: TransactionSplitDto[];
  allocations: GoalAllocationDto[];
  category?: CategoryDto | null;
  wallet?: WalletDto;
  toWallet?: WalletDto | null;
}

export type GoalType = "FINANCIAL" | "TASK_BASED" | "QUANTITY_BASED" | "TIME_BASED" | "MANUAL" | "COMPOSITE";
export type GoalStatus = "NOT_STARTED" | "IN_PROGRESS" | "PAUSED" | "COMPLETED" | "CANCELLED";

export interface GoalDto {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  type: GoalType;
  startDate: string;
  endDateExpected: string | null;
  targetValue: string | null;
  unit: string | null;
  status: GoalStatus;
  note: string | null;
  parentGoalId: string | null;
  weight: string;
  financialMetric: string | null;
  customActualValue: string | null;
  quantityCurrentValue: string | null;
  timeTargetCount: number | null;
  timeCompletedCount: number;
  manualProgressValue: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface GoalProgressResultDto {
  progressPercent: string;
  actualValueRaw: string | null;
  isOverTarget: boolean;
  details: Record<string, unknown>;
}

export interface GoalSummaryDto {
  goal: GoalDto;
  progress: GoalProgressResultDto;
  isOverdue: boolean;
}

export interface GoalTaskDto {
  id: string;
  goalId: string;
  parentTaskId: string | null;
  name: string;
  description: string | null;
  startDate: string | null;
  deadline: string | null;
  status: "NOT_STARTED" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  weight: string;
  order: number;
}

export interface GoalBudgetDto {
  id: string;
  goalId: string;
  categoryId: string;
  budgetAmount: string;
  category?: CategoryDto;
}

export interface GoalDetailDto extends GoalSummaryDto {
  tasks: GoalTaskDto[];
  budgets: GoalBudgetDto[];
  childGoals: GoalDto[];
}

export interface RecurringRuleDto {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: string;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  frequency: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  interval: number;
  startDate: string;
  endDate: string | null;
  nextRunDate: string;
  lastRunDate: string | null;
  isActive: boolean;
  note: string | null;
}

export interface OverviewTotalsDto {
  totalIncome: string;
  totalExpense: string;
  netIncome: string;
}

export interface OverviewReportDto {
  period: { from: string; to: string };
  totals: OverviewTotalsDto;
  previousTotals: OverviewTotalsDto;
  comparison: {
    incomeChange: string;
    incomeChangePercent: string;
    expenseChange: string;
    expenseChangePercent: string;
    netIncomeChange: string;
  };
  expenseByCategory: Array<{ categoryId: string | null; total: string; category: CategoryDto | null }>;
  incomeByCategory: Array<{ categoryId: string | null; total: string; category: CategoryDto | null }>;
  dailyTrend: Array<{ date: string; income: number; expense: number }>;
}

export interface GoalsReportDto {
  totalGoals: number;
  completedGoals: number;
  overdueGoals: number;
  onTrackGoals: number;
  behindGoals: number;
  goals: GoalSummaryDto[];
}
