export type PeriodPreset = "today" | "week" | "month" | "quarter" | "year" | "custom";

export interface PeriodRange {
  from: Date;
  to: Date;
}

function startOfDay(d: Date) {
  const n = new Date(d);
  n.setHours(0, 0, 0, 0);
  return n;
}
function endOfDay(d: Date) {
  const n = new Date(d);
  n.setHours(23, 59, 59, 999);
  return n;
}

export function computePeriodRange(preset: PeriodPreset, now: Date = new Date()): PeriodRange {
  switch (preset) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "week": {
      const day = now.getDay() === 0 ? 7 : now.getDay(); // Thứ 2 là ngày đầu tuần
      const from = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day - 1)));
      const to = endOfDay(new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6));
      return { from, to };
    }
    case "month":
      return {
        from: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)),
        to: endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      };
    case "quarter": {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      return {
        from: startOfDay(new Date(now.getFullYear(), quarterStartMonth, 1)),
        to: endOfDay(new Date(now.getFullYear(), quarterStartMonth + 3, 0)),
      };
    }
    case "year":
      return {
        from: startOfDay(new Date(now.getFullYear(), 0, 1)),
        to: endOfDay(new Date(now.getFullYear(), 11, 31)),
      };
    default:
      return { from: startOfDay(now), to: endOfDay(now) };
  }
}

export const periodPresetLabels: Record<PeriodPreset, string> = {
  today: "Hôm nay",
  week: "Tuần này",
  month: "Tháng này",
  quarter: "Quý này",
  year: "Năm này",
  custom: "Tùy chọn",
};
