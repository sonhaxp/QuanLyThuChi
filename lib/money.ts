/**
 * Helper dùng chung cho mọi phép toán tiền tệ trong ứng dụng.
 * Luôn dùng Decimal (decimal.js) thay vì number/float để tránh sai số khi cộng trừ tiền.
 * Prisma Decimal (giá trị đọc/ghi từ DB) tương thích trực tiếp với decimal.js Decimal.
 */
import { Decimal } from "decimal.js";

// `PrismaDecimalLike` cho phép nhận trực tiếp giá trị Prisma.Decimal (cùng dựa trên decimal.js nhưng
// có thể là instance của 1 bản decimal.js khác được @prisma/client đóng gói riêng).
type PrismaDecimalLike = { toFixed: (dp?: number) => string };
export type MoneyInput = Decimal | PrismaDecimalLike | number | string | null | undefined;

export function toDecimal(value: MoneyInput): Decimal {
  if (value === null || value === undefined) return new Decimal(0);
  if (value instanceof Decimal) return value;
  if (typeof value === "object" && typeof value.toFixed === "function") {
    return new Decimal(value.toString());
  }
  return new Decimal(value as string | number);
}

export function sumDecimal(values: MoneyInput[]): Decimal {
  return values.reduce<Decimal>((acc, v) => acc.plus(toDecimal(v)), new Decimal(0));
}

/** Giới hạn phần trăm hiển thị trong [min, max], mặc định [0, 100]. */
export function clampPercent(value: Decimal | number, min = 0, max = 100): Decimal {
  const d = toDecimal(value);
  if (d.lessThan(min)) return new Decimal(min);
  if (d.greaterThan(max)) return new Decimal(max);
  return d;
}

/** Tính % an toàn, trả về 0 khi mẫu số <= 0 (tránh chia cho 0 / số âm vô nghĩa). */
export function safeRatioPercent(numerator: MoneyInput, denominator: MoneyInput): Decimal {
  const denom = toDecimal(denominator);
  if (denom.lessThanOrEqualTo(0)) return new Decimal(0);
  return toDecimal(numerator).dividedBy(denom).times(100);
}

export function isPositive(value: MoneyInput): boolean {
  return toDecimal(value).greaterThan(0);
}

export function roundMoney(value: MoneyInput, decimalPlaces = 0): Decimal {
  return toDecimal(value).toDecimalPlaces(decimalPlaces, Decimal.ROUND_HALF_UP);
}

/** Định dạng số tiền theo chuẩn Việt Nam, ví dụ 1234567 -> "1.234.567 ₫". */
export function formatVnd(value: MoneyInput): string {
  const amount = roundMoney(value, 0);
  const negative = amount.isNegative();
  const digits = amount.abs().toFixed(0);
  const withSeparators = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${withSeparators} ₫`;
}

export { Decimal };
