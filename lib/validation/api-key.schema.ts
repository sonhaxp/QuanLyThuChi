import { z } from "zod";

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1, "Tên API key không được để trống.").max(64),
}).strict();
