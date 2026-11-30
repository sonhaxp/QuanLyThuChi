"use client";

import { type PeriodPreset, periodPresetLabels } from "@/lib/client/period";

const presets: PeriodPreset[] = ["today", "week", "month", "quarter", "year", "custom"];

export function PeriodPicker({
  value,
  onChange,
  customFrom,
  customTo,
  onCustomChange,
}: {
  value: PeriodPreset;
  onChange: (preset: PeriodPreset) => void;
  customFrom?: string;
  customTo?: string;
  onCustomChange?: (from: string, to: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        {presets.map((p) => (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              value === p
                ? "bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
            }`}
          >
            {periodPresetLabels[p]}
          </button>
        ))}
      </div>
      {value === "custom" && onCustomChange && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => onCustomChange(e.target.value, customTo ?? "")}
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <span className="text-xs text-slate-400">đến</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => onCustomChange(customFrom ?? "", e.target.value)}
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      )}
    </div>
  );
}
