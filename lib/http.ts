import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status = 400, code = "ERROR") {
  return NextResponse.json({ ok: false, error: { message, code } }, { status });
}

/**
 * Bọc 1 route handler để chuẩn hóa xử lý lỗi: AppError -> status tương ứng,
 * ZodError -> 422 kèm chi tiết field lỗi, lỗi không lường trước -> 500 (không lộ chi tiết nội bộ).
 */
export function withErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof AppError) {
        return jsonError(err.message, err.status, err.code);
      }
      if (err instanceof ZodError) {
        const firstIssue = err.issues[0];
        return jsonError(
          firstIssue ? `${firstIssue.path.join(".")}: ${firstIssue.message}` : "Dữ liệu không hợp lệ.",
          422,
          "VALIDATION_ERROR"
        );
      }
      console.error("[API error]", err);
      return jsonError("Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.", 500, "INTERNAL_ERROR");
    }
  };
}
