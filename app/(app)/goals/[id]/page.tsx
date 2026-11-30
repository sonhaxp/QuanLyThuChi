"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Pencil, Trash2, AlertTriangle, CalendarClock } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { formatDateVn } from "@/lib/client/format";
import { goalStatusLabels, goalTypeLabels, financialMetricLabels } from "@/lib/client/labels";
import { Badge } from "@/components/ui/Badge";
import { LoadingBlock } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { GoalTaskList } from "@/components/goals/GoalTaskList";
import { GoalBudgetList } from "@/components/goals/GoalBudgetList";
import { GoalAllocationRules } from "@/components/goals/GoalAllocationRules";
import { GoalProgressChart } from "@/components/goals/GoalProgressChart";
import { GoalEditModal } from "@/components/goals/GoalEditModal";
import { GoalCard } from "@/components/goals/GoalCard";
import type { CategoryDto, GoalDetailDto, GoalSummaryDto } from "@/lib/client/types";

const statusTone: Record<string, "neutral" | "success" | "danger" | "warning" | "info"> = {
  NOT_STARTED: "neutral",
  IN_PROGRESS: "info",
  PAUSED: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
};

export default function GoalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [detail, setDetail] = useState<GoalDetailDto | null>(null);
  const [history, setHistory] = useState<{ recordedAt: string; progressPercent: string }[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [childSummaries, setChildSummaries] = useState<GoalSummaryDto[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const [d, h, c] = await Promise.all([
      api.get<GoalDetailDto>(`/api/goals/${id}`),
      api.get<{ progressHistory: { recordedAt: string; progressPercent: string }[] }>(`/api/goals/${id}/history`),
      api.get<CategoryDto[]>("/api/categories"),
    ]);
    setDetail(d);
    setHistory(h.progressHistory);
    setCategories(c);
    if (d.goal.type === "COMPOSITE" && d.childGoals.length > 0) {
      const summaries = await Promise.all(
        d.childGoals.map((cg) => api.get<GoalSummaryDto>(`/api/goals/${cg.id}`))
      );
      setChildSummaries(summaries);
    } else {
      setChildSummaries([]);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete() {
    setDeleteLoading(true);
    await api.delete(`/api/goals/${id}`);
    router.push("/goals");
  }

  if (loading || !detail) return <LoadingBlock />;

  const { goal, progress, isOverdue, tasks, budgets } = detail;
  const percent = Number(progress.progressPercent);
  const details = progress.details as Record<string, unknown>;

  return (
    <div className="space-y-5">
      <Link href="/goals" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 dark:text-slate-400">
        <ArrowLeft className="h-4 w-4" /> Quay lại danh sách mục tiêu
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{goal.name}</h1>
              <Badge tone={statusTone[goal.status]}>{goalStatusLabels[goal.status]}</Badge>
              <Badge tone="neutral">{goalTypeLabels[goal.type]}</Badge>
            </div>
            {goal.description && <p className="text-sm text-slate-500 dark:text-slate-400">{goal.description}</p>}
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5" /> Bắt đầu {formatDateVn(goal.startDate)}
              </span>
              {goal.endDateExpected && <span>Hạn: {formatDateVn(goal.endDateExpected)}</span>}
              {isOverdue && (
                <span className="flex items-center gap-1 font-medium text-red-500">
                  <AlertTriangle className="h-3.5 w-3.5" /> Quá hạn
                </span>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setEditOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              <Pencil className="h-4 w-4" /> Sửa
            </button>
            <button
              onClick={() => setDeleteOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900"
            >
              <Trash2 className="h-4 w-4" /> Xóa
            </button>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-1 flex items-end justify-between">
            <span className="text-sm text-slate-500 dark:text-slate-400">Tiến độ</span>
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{percent.toFixed(1)}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${percent >= 100 ? "bg-emerald-500" : isOverdue ? "bg-red-500" : "bg-brand-500"}`}
              style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
            />
          </div>
          {progress.isOverTarget && (
            <p className="mt-1 text-xs font-medium text-emerald-600">
              Đã vượt mục tiêu! Giá trị thực tế: {progress.actualValueRaw ?? "—"}
            </p>
          )}
        </div>
      </div>

      {goal.type === "FINANCIAL" && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="Tổng doanh thu" value={formatVnd(String(details.revenue ?? 0))} />
          <StatCard label="Tổng chi phí" value={formatVnd(String(details.cost ?? 0))} />
          <StatCard label="Thu nhập ròng" value={formatVnd(String(details.netIncome ?? 0))} />
          <StatCard label="Tỷ lệ chi phí/doanh thu" value={`${Number(details.costRatioPercent ?? 0).toFixed(1)}%`} />
          {goal.financialMetric && (
            <div className="col-span-2 sm:col-span-4">
              <p className="text-xs text-slate-400">
                Chỉ số dùng tính tiến độ: <span className="font-medium text-slate-600 dark:text-slate-300">{financialMetricLabels[goal.financialMetric]}</span>
                {goal.targetValue && <> · Mục tiêu: {formatVnd(goal.targetValue)}</>}
              </p>
            </div>
          )}
        </div>
      )}

      {goal.type === "QUANTITY_BASED" && (
        <div className="grid grid-cols-3 gap-4">
          <StatCard label="Đã đạt" value={`${goal.quantityCurrentValue ?? 0} ${goal.unit ?? ""}`} />
          <StatCard label="Mục tiêu" value={`${goal.targetValue ?? 0} ${goal.unit ?? ""}`} />
          <StatCard label="Còn thiếu" value={`${details.remaining ?? 0} ${goal.unit ?? ""}`} />
        </div>
      )}

      {goal.type === "TIME_BASED" && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="% thời gian đã trôi qua" value={details.elapsedCalendarPercent != null ? `${Number(details.elapsedCalendarPercent).toFixed(1)}%` : "—"} />
          <StatCard label="% hoàn thành thực tế" value={`${Number(details.completionPercent ?? 0).toFixed(1)}%`} />
          <StatCard label="Số ngày còn lại" value={details.daysRemaining != null ? String(details.daysRemaining) : "—"} />
          <StatCard label="Số buổi đã bỏ lỡ" value={details.missedSessions != null ? String(details.missedSessions) : "—"} />
        </div>
      )}

      {goal.type === "TASK_BASED" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Danh sách công việc</h2>
          <GoalTaskList goalId={goal.id} tasks={tasks} onChanged={load} />
        </section>
      )}

      {goal.type === "FINANCIAL" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Tự động gắn giao dịch theo danh mục</h2>
          <GoalAllocationRules goalId={goal.id} categories={categories} />
        </section>
      )}

      {goal.type === "FINANCIAL" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Ngân sách theo danh mục</h2>
          <GoalBudgetList
            goalId={goal.id}
            budgets={budgets}
            usage={(details.budgetUsage as never[]) ?? []}
            categories={categories}
            onChanged={load}
          />
        </section>
      )}

      {goal.type === "COMPOSITE" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800 dark:text-slate-100">Mục tiêu con</h2>
            <Link href="/goals/new" className="text-xs font-medium text-brand-600 hover:underline">
              + Thêm mục tiêu con
            </Link>
          </div>
          {childSummaries.length === 0 ? (
            <p className="text-sm text-slate-400">Chưa có mục tiêu con. Khi tạo mục tiêu mới, chọn mục tiêu này làm &quot;mục tiêu cha&quot;.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {childSummaries.map((s) => (
                <GoalCard key={s.goal.id} summary={s} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 font-semibold text-slate-800 dark:text-slate-100">Tiến độ theo thời gian</h2>
        <GoalProgressChart snapshots={history} />
      </section>

      <GoalEditModal open={editOpen} onClose={() => setEditOpen(false)} onSaved={load} goal={goal} />
      <ConfirmDialog
        open={deleteOpen}
        title="Xóa mục tiêu"
        message={`Bạn có chắc muốn xóa mục tiêu "${goal.name}"? Toàn bộ công việc, ngân sách và lịch sử tiến độ liên quan sẽ bị xóa.`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}
