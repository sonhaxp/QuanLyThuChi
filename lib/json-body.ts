import { AppError } from "@/lib/errors";
import type { Prisma } from "@prisma/client";

const MAX_JSON_BODY_BYTES = 1_048_576;

export async function readJsonObject(request: Request): Promise<Prisma.InputJsonObject> {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new AppError("Content-Type phải là application/json.", 415, "UNSUPPORTED_MEDIA_TYPE");
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    throw new AppError("Payload vượt quá giới hạn 1 MB.", 413, "PAYLOAD_TOO_LARGE");
  }

  if (!request.body) {
    throw AppError.validation("Payload JSON không được để trống.");
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        await reader.cancel();
        throw new AppError("Payload vượt quá giới hạn 1 MB.", 413, "PAYLOAD_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(Buffer.concat(chunks)));
  } catch {
    throw AppError.validation("Nội dung gửi lên phải là JSON hợp lệ.");
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw AppError.validation("Payload phải là một JSON object.");
  }

  return parsed as Prisma.InputJsonObject;
}
