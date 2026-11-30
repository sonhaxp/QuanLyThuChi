"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api, ApiRequestError } from "@/lib/client/api";
import { goalTaskStatusLabels } from "@/lib/client/labels";
import { formatDateVn } from "@/lib/client/format";
import type { GoalTaskDto } from "@/lib/client/types";

const statusCycle: GoalTaskDto["status"][] = ["NOT_STARTED", "IN_PROGRESS", "DONE"];

export function GoalTaskList({ goalId, tasks, onChanged }: { goalId: string; tasks: GoalTaskDto[]; onChanged: () => void }) {
  const [name, setName] = useState("");
  const [weight, setWeight] = useState("1");
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const rootTasks = tasks.filter((t) => !t.parentTaskId);
  const childrenOf = (id: string) => tasks.filter((t) => t.parentTaskId === id);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAdding(true);
    try {
      await api.post(`/api/goals/${goalId}/tasks`, { name, weight, deadline: deadline || null });
      setName("");
      setWeight("1");
      setDeadline("");
      onChanged();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra.");
    } finally {
      setAdding(false);
    }
  }

  async function cycleStatus(task: GoalTaskDto) {
    const idx = statusCycle.indexOf(task.status);
    const next = idx === -1 ? "NOT_STARTED" : statusCycle[(idx + 1) % statusCycle.length];
    await api.patch(`/api/goals/${goalId}/tasks/${task.id}`, { status: next });
    onChanged();
  }

  async function toggleCancel(task: GoalTaskDto) {
    await api.patch(`/api/goals/${goalId}/tasks/${task.id}`, {
      status: task.status === "CANCELLED" ? "NOT_STARTED" : "CANCELLED",
    });
    onChanged();
  }

  async function removeTask(task: GoalTaskDto) {
    await api.delete(`/api/goals/${goalId}/tasks/${task.id}`);
    onChanged();
  }

  function TaskRow({ task }: { task: GoalTaskDto }) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <button
            onClick={() => cycleStatus(task)}
            disabled={task.status === "CANCELLED"}
            className={`h-5 w-5 shrink-0 rounded-full border-2 text-[10px] font-bold ${
              task.status === "DONE"
                ? "border-emerald-500 bg-emerald-500 text-white"
                : task.status === "IN_PROGRESS"
                  ? "border-amber-500 bg-amber-50 text-amber-600"
                  : "border-slate-300 text-transparent"
            }`}
            title={goalTaskStatusLabels[task.status]}
          >
            {task.status === "DONE" ? "✓" : ""}
          </button>
          <div>
            <p className={`text-sm font-medium ${task.status === "CANCELLED" ? "text-slate-400 line-through" : "text-slate-700 dark:text-slate-200"}`}>
              {task.name}
            </p>
            <p className="text-xs text-slate-400">
              Trọng số {task.weight}
              {task.deadline ? ` · Hạn ${formatDateVn(task.deadline)}` : ""} · {goalTaskStatusLabels[task.status]}
            </p>
          </div>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => toggleCancel(task)}
            className="rounded px-2 py-1 text-xs text-slate-400 hover:text-amber-600"
          >
            {task.status === "CANCELLED" ? "Khôi phục" : "Hủy"}
          </button>
          <button onClick={() => removeTask(task)} className="rounded p-1 text-slate-400 hover:text-red-600">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rootTasks.length === 0 ? (
        <p className="text-sm text-slate-400">Chưa có công việc nào.</p>
      ) : (
        <div className="space-y-2">
          {rootTasks.map((t) => (
            <div key={t.id} className="space-y-1">
              <TaskRow task={t} />
              {childrenOf(t.id).length > 0 && (
                <div className="ml-6 space-y-1">
                  {childrenOf(t.id).map((c) => (
                    <TaskRow key={c.id} task={c} />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={addTask} className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700">
        {error && <p className="w-full text-xs text-red-600">{error}</p>}
        <div className="flex-1 min-w-[160px]">
          <label className="mb-1 block text-xs text-slate-500">Tên công việc</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="w-24">
          <label className="mb-1 block text-xs text-slate-500">Trọng số</label>
          <input
            type="number"
            step="any"
            min={0}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="w-40">
          <label className="mb-1 block text-xs text-slate-500">Deadline</label>
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <button
          type="submit"
          disabled={adding}
          className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Thêm
        </button>
      </form>
    </div>
  );
}
