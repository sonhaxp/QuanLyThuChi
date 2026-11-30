import type { Prisma } from "@prisma/client";

function isBalanceField(key: string): boolean {
  const normalized = key.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return normalized.startsWith("sodu") || normalized.endsWith("sodu")
    || normalized.startsWith("balance") || normalized.endsWith("balance");
}

export function maskBalanceText(value: string): string {
  return value.replace(/(số[ \t]+dư|so[ \t]+du|balance)([ \t]*:[ \t]*)[^\r\n]*/giu, "$1$2***");
}

function maskValue(value: unknown): Prisma.InputJsonValue | null {
  if (typeof value === "string") {
    return maskBalanceText(value);
  }
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (Array.isArray(value)) return value.map(maskValue);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, isBalanceField(key) ? "***" : maskValue(child)])
    );
  }
  throw new TypeError("Dữ liệu JSON không hợp lệ.");
}

export function maskBankNotificationBalances(payload: Prisma.InputJsonObject): Prisma.InputJsonObject {
  return Object.fromEntries(
    Object.entries(payload).map(([key, value]) => [key, isBalanceField(key) ? "***" : maskValue(value)])
  );
}
