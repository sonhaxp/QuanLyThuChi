import { format, formatDistanceToNow } from "date-fns";
import { vi } from "date-fns/locale";

export function formatDateVn(date: string | Date, withTime = false): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, withTime ? "dd/MM/yyyy HH:mm" : "dd/MM/yyyy", { locale: vi });
}

export function formatRelativeVn(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatDistanceToNow(d, { locale: vi, addSuffix: true });
}

export function toDateInputValue(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "yyyy-MM-dd");
}
