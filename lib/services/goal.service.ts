import { Prisma, type Goal, type GoalStatus } from "@prisma/client";
import { prisma } from "../prisma";
import { AppError } from "../errors";
import { Decimal, toDecimal } from "../money";
import { calculateGoalProgress, isGoalOverdue } from "./goal-progress";
import type { GoalProgressInput, GoalProgressResult } from "./goal-progress/types";
import type {
  CreateGoalBudgetInput,
  CreateGoalInput,
  CreateGoalTaskInput,
  UpdateGoalBudgetInput,
  UpdateGoalInput,
  UpdateGoalTaskInput,
} from "../validation/goal.schema";

async function getOwnedGoal(userId: string, goalId: string): Promise<Goal> {
  const goal = await prisma.goal.findUnique({ where: { id: goalId } });
  if (!goal || goal.userId !== userId) {
    throw AppError.notFound("Không tìm thấy mục tiêu.");
  }
  return goal;
}

/**
 * Tính tiến độ của 1 mục tiêu theo đúng calculator tương ứng với `type` (strategy pattern).
 * Với mục tiêu Composite, đệ quy tính tiến độ của từng mục tiêu con (có chặn vòng lặp vô hạn).
 */
async function computeProgressForGoal(
  userId: string,
  goal: Goal,
  visited: Set<string> = new Set()
): Promise<GoalProgressResult> {
  if (visited.has(goal.id)) {
    // Phòng vệ dữ liệu bị tạo vòng lặp cha-con bất thường.
    return { progressPercent: new Decimal(0), actualValueRaw: null, isOverTarget: false, details: {} };
  }
  visited.add(goal.id);

  let input: GoalProgressInput;

  switch (goal.type) {
    case "FINANCIAL": {
      // categoryId của allocation suy ra từ giao dịch gốc (dùng cho ngân sách theo danh mục).
      const [allocations, budgets] = await Promise.all([
        prisma.goalAllocation.findMany({
          where: { goalId: goal.id },
          include: { transaction: { select: { type: true, categoryId: true } } },
        }),
        prisma.goalBudget.findMany({ where: { goalId: goal.id } }),
      ]);
      input = {
        kind: "FINANCIAL",
        targetValue: goal.targetValue ? toDecimal(goal.targetValue) : null,
        financialMetric: goal.financialMetric ?? "REVENUE",
        customActualValue: goal.customActualValue ? toDecimal(goal.customActualValue) : null,
        allocations: allocations.map((a) => ({
          transactionType: a.transaction.type,
          allocatedAmount: toDecimal(a.allocatedAmount),
          countsTowardProgress: a.countsTowardProgress,
          categoryId: a.transaction.categoryId,
        })),
        budgets: budgets.map((b) => ({ categoryId: b.categoryId, budgetAmount: toDecimal(b.budgetAmount) })),
      };
      break;
    }
    case "TASK_BASED": {
      const tasks = await prisma.goalTask.findMany({ where: { goalId: goal.id } });
      input = {
        kind: "TASK_BASED",
        tasks: tasks.map((t) => ({ status: t.status, weight: toDecimal(t.weight) })),
      };
      break;
    }
    case "QUANTITY_BASED": {
      input = {
        kind: "QUANTITY_BASED",
        currentValue: toDecimal(goal.quantityCurrentValue),
        targetValue: toDecimal(goal.targetValue),
      };
      break;
    }
    case "TIME_BASED": {
      input = {
        kind: "TIME_BASED",
        startDate: goal.startDate,
        endDateExpected: goal.endDateExpected,
        targetCount: goal.timeTargetCount,
        completedCount: goal.timeCompletedCount,
      };
      break;
    }
    case "MANUAL": {
      input = {
        kind: "MANUAL",
        manualProgressValue: goal.manualProgressValue ? toDecimal(goal.manualProgressValue) : null,
      };
      break;
    }
    case "COMPOSITE": {
      const children = await prisma.goal.findMany({ where: { parentGoalId: goal.id } });
      const childResults = await Promise.all(
        children.map(async (child) => ({
          progressPercent: (await computeProgressForGoal(userId, child, visited)).progressPercent,
          weight: toDecimal(child.weight),
          status: child.status,
        }))
      );
      input = { kind: "COMPOSITE", children: childResults };
      break;
    }
    default:
      throw new Error(`Loại mục tiêu không hỗ trợ: ${goal.type}`);
  }

  return calculateGoalProgress(input);
}

async function recordSnapshotIfNeeded(goalId: string, result: GoalProgressResult) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const existingToday = await prisma.goalProgressSnapshot.findFirst({
    where: { goalId, recordedAt: { gte: todayStart } },
    orderBy: { recordedAt: "desc" },
  });
  const progressNumber = result.progressPercent.toNumber();
  if (existingToday && toDecimal(existingToday.progressPercent).toNumber() === progressNumber) {
    return; // Đã có snapshot cùng ngày với cùng giá trị, tránh ghi trùng.
  }
  await prisma.goalProgressSnapshot.create({
    data: {
      goalId,
      progressPercent: progressNumber,
      actualValue: result.actualValueRaw ? result.actualValueRaw.toDecimalPlaces(2).toNumber() : null,
    },
  });
}

export async function getGoalSummary(userId: string, goalId: string) {
  const goal = await getOwnedGoal(userId, goalId);
  const result = await computeProgressForGoal(userId, goal);
  const overdue = isGoalOverdue({
    status: goal.status,
    endDateExpected: goal.endDateExpected,
    progressPercent: result.progressPercent,
  });
  return { goal, progress: result, isOverdue: overdue };
}

export async function listGoals(userId: string, filters?: { status?: GoalStatus; type?: Goal["type"] }) {
  const goals = await prisma.goal.findMany({
    where: { userId, ...(filters?.status ? { status: filters.status } : {}), ...(filters?.type ? { type: filters.type } : {}) },
    orderBy: { createdAt: "desc" },
  });
  return Promise.all(
    goals.map(async (goal) => {
      const result = await computeProgressForGoal(userId, goal);
      return {
        goal,
        progress: result,
        isOverdue: isGoalOverdue({
          status: goal.status,
          endDateExpected: goal.endDateExpected,
          progressPercent: result.progressPercent,
        }),
      };
    })
  );
}

export async function createGoal(userId: string, input: CreateGoalInput) {
  if (input.parentGoalId) {
    await getOwnedGoal(userId, input.parentGoalId);
  }
  const goal = await prisma.goal.create({
    data: {
      userId,
      name: input.name,
      description: input.description ?? null,
      imageUrl: input.imageUrl ?? null,
      type: input.type,
      startDate: input.startDate,
      endDateExpected: input.endDateExpected,
      targetValue: input.targetValue ?? null,
      unit: input.unit ?? null,
      status: input.status,
      note: input.note ?? null,
      parentGoalId: input.parentGoalId ?? null,
      weight: input.weight,
      financialMetric: input.financialMetric ?? null,
      customActualValue: input.customActualValue ?? null,
      quantityCurrentValue: input.quantityCurrentValue ?? new Decimal(0),
      timeTargetCount: input.timeTargetCount ?? null,
      timeCompletedCount: input.timeCompletedCount,
      manualProgressValue: input.manualProgressValue ?? null,
    },
  });
  await prisma.goalStatusHistory.create({
    data: { goalId: goal.id, fromStatus: null, toStatus: goal.status, note: "Khởi tạo mục tiêu" },
  });
  return goal;
}

export async function updateGoal(userId: string, goalId: string, input: UpdateGoalInput) {
  const existing = await getOwnedGoal(userId, goalId);
  if (input.parentGoalId) {
    if (input.parentGoalId === goalId) {
      throw AppError.validation("Mục tiêu không thể là mục tiêu cha của chính nó.");
    }
    await getOwnedGoal(userId, input.parentGoalId);
  }

  const goal = await prisma.goal.update({
    where: { id: goalId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDateExpected !== undefined ? { endDateExpected: input.endDateExpected } : {}),
      ...(input.targetValue !== undefined ? { targetValue: input.targetValue } : {}),
      ...(input.unit !== undefined ? { unit: input.unit } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      ...(input.parentGoalId !== undefined ? { parentGoalId: input.parentGoalId } : {}),
      ...(input.weight !== undefined ? { weight: input.weight } : {}),
      ...(input.financialMetric !== undefined ? { financialMetric: input.financialMetric } : {}),
      ...(input.customActualValue !== undefined ? { customActualValue: input.customActualValue } : {}),
      ...(input.quantityCurrentValue !== undefined ? { quantityCurrentValue: input.quantityCurrentValue } : {}),
      ...(input.timeTargetCount !== undefined ? { timeTargetCount: input.timeTargetCount } : {}),
      ...(input.timeCompletedCount !== undefined ? { timeCompletedCount: input.timeCompletedCount } : {}),
      ...(input.manualProgressValue !== undefined ? { manualProgressValue: input.manualProgressValue } : {}),
      ...(input.status === "COMPLETED" ? { completedAt: new Date() } : {}),
    },
  });

  if (input.status !== undefined && input.status !== existing.status) {
    await prisma.goalStatusHistory.create({
      data: { goalId, fromStatus: existing.status, toStatus: input.status },
    });
  }

  const result = await computeProgressForGoal(userId, goal);
  await recordSnapshotIfNeeded(goalId, result);

  return goal;
}

export async function deleteGoal(userId: string, goalId: string) {
  await getOwnedGoal(userId, goalId);
  await prisma.goal.delete({ where: { id: goalId } });
}

// ---------------------------- Goal Task ----------------------------

export async function createGoalTask(userId: string, goalId: string, input: CreateGoalTaskInput) {
  const goal = await getOwnedGoal(userId, goalId);
  if (goal.type !== "TASK_BASED") {
    throw AppError.validation("Chỉ mục tiêu loại công việc (TaskBased) mới có checklist công việc.");
  }
  if (input.parentTaskId) {
    const parentTask = await prisma.goalTask.findUnique({ where: { id: input.parentTaskId } });
    if (!parentTask || parentTask.goalId !== goalId) {
      throw AppError.notFound("Không tìm thấy công việc cha.");
    }
  }
  return prisma.goalTask.create({
    data: {
      goalId,
      name: input.name,
      description: input.description ?? null,
      startDate: input.startDate ?? null,
      deadline: input.deadline ?? null,
      status: input.status,
      weight: input.weight,
      parentTaskId: input.parentTaskId ?? null,
      order: input.order,
    },
  });
}

async function getOwnedGoalTask(userId: string, goalId: string, taskId: string) {
  await getOwnedGoal(userId, goalId);
  const task = await prisma.goalTask.findUnique({ where: { id: taskId } });
  if (!task || task.goalId !== goalId) {
    throw AppError.notFound("Không tìm thấy công việc.");
  }
  return task;
}

export async function updateGoalTask(
  userId: string,
  goalId: string,
  taskId: string,
  input: UpdateGoalTaskInput
) {
  await getOwnedGoalTask(userId, goalId, taskId);
  const task = await prisma.goalTask.update({
    where: { id: taskId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.deadline !== undefined ? { deadline: input.deadline } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.weight !== undefined ? { weight: input.weight } : {}),
      ...(input.parentTaskId !== undefined ? { parentTaskId: input.parentTaskId } : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
    },
  });
  const goal = await getOwnedGoal(userId, goalId);
  const result = await computeProgressForGoal(userId, goal);
  await recordSnapshotIfNeeded(goalId, result);
  return task;
}

export async function deleteGoalTask(userId: string, goalId: string, taskId: string) {
  await getOwnedGoalTask(userId, goalId, taskId);
  await prisma.goalTask.delete({ where: { id: taskId } });
}

// ---------------------------- Goal Budget ----------------------------

export async function createGoalBudget(userId: string, goalId: string, input: CreateGoalBudgetInput) {
  const goal = await getOwnedGoal(userId, goalId);
  if (goal.type !== "FINANCIAL") {
    throw AppError.validation("Chỉ mục tiêu tài chính mới có ngân sách theo danh mục.");
  }
  const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
  if (!category || category.userId !== userId) {
    throw AppError.notFound("Không tìm thấy danh mục.");
  }
  try {
    return await prisma.goalBudget.create({
      data: { goalId, categoryId: input.categoryId, budgetAmount: input.budgetAmount },
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002") {
      throw AppError.conflict("Danh mục này đã có ngân sách cho mục tiêu, hãy sửa thay vì tạo mới.");
    }
    throw err;
  }
}

async function getOwnedGoalBudget(userId: string, goalId: string, budgetId: string) {
  await getOwnedGoal(userId, goalId);
  const budget = await prisma.goalBudget.findUnique({ where: { id: budgetId } });
  if (!budget || budget.goalId !== goalId) {
    throw AppError.notFound("Không tìm thấy ngân sách.");
  }
  return budget;
}

export async function updateGoalBudget(
  userId: string,
  goalId: string,
  budgetId: string,
  input: UpdateGoalBudgetInput
) {
  await getOwnedGoalBudget(userId, goalId, budgetId);
  return prisma.goalBudget.update({ where: { id: budgetId }, data: { budgetAmount: input.budgetAmount } });
}

export async function deleteGoalBudget(userId: string, goalId: string, budgetId: string) {
  await getOwnedGoalBudget(userId, goalId, budgetId);
  await prisma.goalBudget.delete({ where: { id: budgetId } });
}

export async function listGoalProgressHistory(userId: string, goalId: string) {
  await getOwnedGoal(userId, goalId);
  return prisma.goalProgressSnapshot.findMany({ where: { goalId }, orderBy: { recordedAt: "asc" } });
}

export async function listGoalStatusHistory(userId: string, goalId: string) {
  await getOwnedGoal(userId, goalId);
  return prisma.goalStatusHistory.findMany({ where: { goalId }, orderBy: { changedAt: "asc" } });
}

export { Prisma };
