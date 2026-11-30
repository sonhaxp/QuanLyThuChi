import { prisma } from "../prisma";
import { AppError } from "../errors";
import type { CreateCategoryInput, UpdateCategoryInput } from "../validation/category.schema";

async function getCategoryOrThrow(userId: string, categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.userId !== userId) {
    throw AppError.notFound("Không tìm thấy danh mục.");
  }
  return category;
}

export async function listCategories(userId: string, kind?: "INCOME" | "EXPENSE", includeArchived = false) {
  return prisma.category.findMany({
    where: {
      userId,
      ...(kind ? { kind } : {}),
      ...(includeArchived ? {} : { isArchived: false }),
    },
    orderBy: [{ parentId: "asc" }, { createdAt: "asc" }],
  });
}

export async function createCategory(userId: string, input: CreateCategoryInput) {
  if (input.parentId) {
    const parent = await getCategoryOrThrow(userId, input.parentId);
    if (parent.kind !== input.kind) {
      throw AppError.validation("Danh mục con phải cùng loại (thu/chi) với danh mục cha.");
    }
  }
  return prisma.category.create({
    data: {
      userId,
      name: input.name,
      kind: input.kind,
      icon: input.icon ?? null,
      color: input.color ?? null,
      parentId: input.parentId ?? null,
    },
  });
}

export async function updateCategory(userId: string, categoryId: string, input: UpdateCategoryInput) {
  await getCategoryOrThrow(userId, categoryId);
  if (input.parentId) {
    if (input.parentId === categoryId) {
      throw AppError.validation("Danh mục không thể là cha của chính nó.");
    }
    await getCategoryOrThrow(userId, input.parentId);
  }
  return prisma.category.update({
    where: { id: categoryId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.kind !== undefined ? { kind: input.kind } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
      ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    },
  });
}

/** Không cho xóa danh mục đang được sử dụng hoặc còn danh mục con (§3.3). */
export async function deleteCategory(userId: string, categoryId: string) {
  await getCategoryOrThrow(userId, categoryId);
  const [childCount, transactionCount, splitCount, budgetCount] = await Promise.all([
    prisma.category.count({ where: { parentId: categoryId } }),
    prisma.transaction.count({ where: { categoryId } }),
    prisma.transactionSplit.count({ where: { categoryId } }),
    prisma.goalBudget.count({ where: { categoryId } }),
  ]);
  if (childCount > 0) {
    throw AppError.conflict("Danh mục còn danh mục con, hãy xử lý danh mục con trước.");
  }
  if (transactionCount > 0 || splitCount > 0 || budgetCount > 0) {
    throw AppError.conflict(
      "Danh mục đang được sử dụng trong giao dịch hoặc ngân sách mục tiêu, không thể xóa."
    );
  }
  await prisma.category.delete({ where: { id: categoryId } });
}
