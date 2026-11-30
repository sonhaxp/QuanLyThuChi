"use client";

import { useEffect, useState } from "react";
import { BellRing, RefreshCw } from "lucide-react";
import { api, ApiRequestError } from "@/lib/client/api";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingBlock } from "@/components/ui/Spinner";

interface BankNotificationLog {
  id: string;
  receivedAt: string;
  payload: unknown;
}

interface LogsPage {
  logs: BankNotificationLog[];
  page: number;
  hasMore: boolean;
}

export default function BankNotificationsPage() {
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<LogsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.get<LogsPage>(`/api/bank-notification?page=${page}`);
        if (active) setResult(data);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiRequestError ? err.message : "Không thể tải log. Vui lòng thử lại.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [page, refresh]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Log thông báo ngân hàng</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Dữ liệu JSON đã nhận qua API, chỉ hiển thị log thuộc tài khoản của bạn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setPage(1); setRefresh((value) => value + 1); }}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" /> Làm mới
        </button>
      </div>

      {loading ? (
        <LoadingBlock />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-white p-5 text-sm text-red-600 dark:border-red-900 dark:bg-slate-900">
          {error}{" "}
          <button type="button" onClick={() => setRefresh((value) => value + 1)} className="font-semibold underline">
            Thử lại
          </button>
        </div>
      ) : result ? (
        <>
          {result.logs.length === 0 ? (
            <EmptyState
              icon={<BellRing className="h-8 w-8" />}
              title={page === 1 ? "Chưa có thông báo nào" : "Không có thông báo ở trang này"}
              description="Thông báo gửi thành công qua API sẽ xuất hiện tại đây."
            />
          ) : (
            <ul className="space-y-4">
              {result.logs.map((log) => (
                <li key={log.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {new Date(log.receivedAt).toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "medium" })}
                    </p>
                    <span className="break-all text-xs text-slate-400">ID: {log.id}</span>
                  </div>
                  <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                    <code>{JSON.stringify(log.payload, null, 2)}</code>
                  </pre>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300">
            <span>Trang {result.page}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((value) => value - 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Trang trước
              </button>
              <button
                type="button"
                disabled={!result.hasMore}
                onClick={() => setPage((value) => value + 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Trang sau
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
