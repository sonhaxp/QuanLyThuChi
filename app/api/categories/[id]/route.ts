import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { updateCategorySchema } from "@/lib/validation/category.schema";
import { deleteCategory, updateCategory } from "@/lib/services/category.service";

type RouteContext = { params: Promise<{ id: string }> };

export const PATCH = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  const body = await request.json();
  const input = updateCategorySchema.parse(body);
  const category = await updateCategory(userId, id, input);
  return jsonOk(category);
});

export const DELETE = withErrorHandling(async (request: NextRequest, { params }: RouteContext) => {
  const userId = requireUserId(request);
  const { id } = await params;
  await deleteCategory(userId, id);
  return jsonOk({ deleted: true });
});
