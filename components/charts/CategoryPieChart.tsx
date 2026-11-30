"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatVnd } from "@/lib/money";

const COLORS = ["#6366f1", "#ef4444", "#10b981", "#f59e0b", "#06b6d4", "#8b5cf6", "#ec4899", "#64748b", "#84cc16", "#f97316"];

interface Item {
  name: string;
  value: number;
  color?: string | null;
}

export function CategoryPieChart({ items }: { items: Item[] }) {
  if (items.length === 0) {
    return <p className="py-10 text-center text-sm text-slate-400">Chưa có dữ liệu trong kỳ này.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={items} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
          {items.map((item, idx) => (
            <Cell key={item.name} fill={item.color ?? COLORS[idx % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(v: number) => formatVnd(v)} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
