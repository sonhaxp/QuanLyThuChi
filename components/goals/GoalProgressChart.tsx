"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { formatDateVn } from "@/lib/client/format";

interface Snapshot {
  recordedAt: string;
  progressPercent: string;
}

export function GoalProgressChart({ snapshots }: { snapshots: Snapshot[] }) {
  if (snapshots.length < 2) {
    return <p className="py-6 text-center text-sm text-slate-400">Chưa đủ dữ liệu lịch sử để vẽ biểu đồ.</p>;
  }
  const data = snapshots.map((s) => ({
    date: formatDateVn(s.recordedAt),
    percent: Number(s.progressPercent),
  }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} unit="%" />
        <Tooltip formatter={(v: number) => [`${v.toFixed(1)}%`, "Tiến độ"]} />
        <Line type="monotone" dataKey="percent" stroke="#4f46e5" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
