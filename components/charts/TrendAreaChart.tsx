"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { formatVnd } from "@/lib/money";

interface DailyPoint {
  date: string;
  income: number;
  expense: number;
}

export function TrendAreaChart({ data }: { data: DailyPoint[] }) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-slate-400">Chưa có giao dịch trong kỳ này.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}tr`} />
        <Tooltip formatter={(v: number) => formatVnd(v)} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="income" name="Thu" stroke="#10b981" fill="#10b98133" strokeWidth={2} />
        <Area type="monotone" dataKey="expense" name="Chi" stroke="#ef4444" fill="#ef444433" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
