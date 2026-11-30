import Link from "next/link";
import { AlertTriangle, Target } from "lucide-react";
import { formatDateVn } from "@/lib/client/format";
import { goalStatusLabels, goalTypeLabels } from "@/lib/client/labels";
import { Badge } from "@/components/ui/Badge";
import type { GoalSummaryDto } from "@/lib/client/types";

const statusTone: Record<string, "neutral" | "success" | "danger" | "warning" | "info"> = {
  NOT_STARTED: "neutral",
  IN_PROGRESS: "info",
  PAUSED: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
};

export function GoalCard({ summary }: { summary: GoalSummaryDto }) {
  const { goal, progress, isOverdue } = summary;
  const percent = Number(progress.progressPercent);

  return (
    <Link
      href={`/goals/${goal.id}`}
      className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/30">
            <Target className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100">{goal.name}</p>
            <p className="text-xs text-slate-400">{goalTypeLabels[goal.type]}</p>
          </div>
        </div>
        <Badge tone={statusTone[goal.status]}>{goalStatusLabels[goal.status]}</Badge>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">Tiến độ</span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">{percent.toFixed(0)}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full ${percent >= 100 ? "bg-emerald-500" : isOverdue ? "bg-red-500" : "bg-brand-500"}`}
            style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>{goal.endDateExpected ? `Hạn: ${formatDateVn(goal.endDateExpected)}` : "Không có hạn"}</span>
        {isOverdue && (
          <span className="flex items-center gap-1 font-medium text-red-500">
            <AlertTriangle className="h-3.5 w-3.5" /> Quá hạn
          </span>
        )}
      </div>
    </Link>
  );
}
