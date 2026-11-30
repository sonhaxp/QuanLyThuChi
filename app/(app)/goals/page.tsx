"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { api } from "@/lib/client/api";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { GoalCard } from "@/components/goals/GoalCard";
import { goalStatusLabels } from "@/lib/client/labels";
import type { GoalSummaryDto } from "@/lib/client/types";

const statusFilters = ["ALL", "IN_PROGRESS", "NOT_STARTED", "PAUSED", "COMPLETED", "CANCELLED"] as const;

export default function GoalsPage() {
  const [goals, setGoals] = useState<GoalSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<(typeof statusFilters)[number]>("ALL");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const query = statusFilter !== "ALL" ? `?status=${statusFilter}` : "";
      const data = await api.get<GoalSummaryDto[]>(`/api/goals${query}`);
      setGoals(data);
      setLoading(false);
    })();
  }, [statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Mục tiêu</h1>
        <Link
          href="/goals/new"
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Tạo mục tiêu
        </Link>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        {statusFilters.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === s
                ? "bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
            }`}
          >
            {s === "ALL" ? "Tất cả" : goalStatusLabels[s]}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingBlock />
      ) : goals.length === 0 ? (
        <EmptyState
          title="Chưa có mục tiêu nào"
          description="Tạo mục tiêu tài chính, công việc, số lượng, thời gian... để bắt đầu theo dõi."
          action={
            <Link href="/goals/new" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              Tạo mục tiêu đầu tiên
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {goals.map((g) => (
            <GoalCard key={g.goal.id} summary={g} />
          ))}
        </div>
      )}
    </div>
  );
}
