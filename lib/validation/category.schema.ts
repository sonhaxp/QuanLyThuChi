import { z } from "zod";

export const categoryKindSchema = z.enum(["INCOME", "EXPENSE"]);

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Tên danh mục không được để trống.").max(100),
  kind: categoryKindSchema,
  icon: z.string().max(50).optional().nullable(),
  color: z.string().max(30).optional().nullable(),
  parentId: z.string().min(1).optional().nullable(),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.partial().extend({
  isArchived: z.boolean().optional(),
});
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
