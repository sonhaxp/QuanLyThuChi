import { z } from "zod";
import { Decimal } from "decimal.js";

/** Nhận số tiền dạng number hoặc string từ JSON và chuyển thành Decimal, validate không âm nếu cần. */
export function zMoney(options: { allowNegative?: boolean } = {}) {
  return z
    .union([z.number(), z.string()])
    .transform((val, ctx) => {
      const d = new Decimal(val);
      if (d.isNaN()) {
        ctx.addIssue({ code: "custom", message: "Số tiền không hợp lệ." });
        return z.NEVER;
      }
      if (!options.allowNegative && d.isNegative()) {
        ctx.addIssue({ code: "custom", message: "Số tiền không được âm." });
        return z.NEVER;
      }
      return d;
    });
}

export const zDateTime = z
  .union([z.string(), z.date()])
  .transform((val, ctx) => {
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Ngày tháng không hợp lệ." });
      return z.NEVER;
    }
    return d;
  });

export const zOptionalDateTime = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === null) return null;
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Ngày tháng không hợp lệ." });
      return z.NEVER;
    }
    return d;
  });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export { Decimal };
