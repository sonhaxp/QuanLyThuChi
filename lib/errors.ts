/**
 * Lớp lỗi nghiệp vụ dùng chung cho toàn bộ service/API layer.
 * Route handler sẽ bắt AppError để trả về đúng HTTP status + message, tránh rò rỉ chi tiết nội bộ.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }

  static unauthorized(message = "Bạn cần đăng nhập để thực hiện thao tác này.") {
    return new AppError(message, 401, "UNAUTHORIZED");
  }

  static forbidden(message = "Bạn không có quyền truy cập dữ liệu này.") {
    return new AppError(message, 403, "FORBIDDEN");
  }

  static notFound(message = "Không tìm thấy dữ liệu.") {
    return new AppError(message, 404, "NOT_FOUND");
  }

  static conflict(message: string) {
    return new AppError(message, 409, "CONFLICT");
  }

  static validation(message: string) {
    return new AppError(message, 422, "VALIDATION_ERROR");
  }
}
