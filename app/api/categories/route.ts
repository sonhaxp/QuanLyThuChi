import type { NextRequest } from "next/server";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createCategorySchema, categoryKindSchema } from "@/lib/validation/category.schema";
import { createCategory, listCategories } from "@/lib/services/category.service";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const kindParam = request.nextUrl.searchParams.get("kind");
  const kind = kindParam ? categoryKindSchema.parse(kindParam) : undefined;
  const includeArchived = request.nextUrl.searchParams.get("includeArchived") === "true";
  const categories = await listCategories(userId, kind, includeArchived);
  return jsonOk(categories);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = requireUserId(request);
  const body = await request.json();
  const input = createCategorySchema.parse(body);
  const category = await createCategory(userId, input);
  return jsonOk(category, 201);
});
