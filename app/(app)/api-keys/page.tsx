"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Clock3, Copy, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { ApiRequestError, api } from "@/lib/client/api";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingBlock } from "@/components/ui/Spinner";

interface ApiKeyDto {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
}

interface CreatedApiKey extends ApiKeyDto {
  apiKey: string;
}

function formatDate(value: string | null): string {
  if (!value) return "Chưa sử dụng";
  return new Date(value).toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" });
}

function getErrorMessage(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : "Có lỗi xảy ra. Vui lòng thử lại.";
}

export default function ApiKeysPage() {
  const [apiKeys, setApiKeys] = useState<ApiKeyDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdKey, setCreatedKey] = useState<CreatedApiKey | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revoking, setRevoking] = useState<ApiKeyDto | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [revokingLoading, setRevokingLoading] = useState(false);

  const loadApiKeys = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setApiKeys(await api.get<ApiKeyDto[]>("/api/api-keys"));
    } catch (error) {
      setLoadError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApiKeys();
  }, [loadApiKeys]);

  async function createApiKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setCreateError(null);
    setCopyError(null);
    setCopied(false);
    try {
      const result = await api.post<CreatedApiKey>("/api/api-keys", { name: name.trim() });
      setCreatedKey(result);
      setName("");
      await loadApiKeys();
    } catch (error) {
      setCreateError(getErrorMessage(error));
    } finally {
      setCreating(false);
    }
  }

  async function copyApiKey() {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey.apiKey);
      setCopied(true);
      setCopyError(null);
    } catch {
      setCopyError("Không thể sao chép tự động. Hãy chọn và sao chép key bên trên.");
    }
  }

  async function revokeApiKey() {
    if (!revoking) return;
    setRevokingLoading(true);
    setRevokeError(null);
    try {
      await api.delete(`/api/api-keys/${revoking.id}`);
      setRevoking(null);
      await loadApiKeys();
    } catch (error) {
      setRevokeError(getErrorMessage(error));
    } finally {
      setRevokingLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Quản lý API key</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tạo key để xác thực và nhận thông báo ngân hàng vào tài khoản của bạn.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-start gap-3">
          <div className="rounded-xl bg-brand-50 p-2 text-brand-600 dark:bg-brand-900/30 dark:text-brand-300">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-800 dark:text-slate-100">Tạo API key mới</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Key chỉ hiển thị một lần sau khi tạo. Hãy lưu lại ở nơi an toàn.
            </p>
          </div>
        </div>

        <form onSubmit={createApiKey} className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="api-key-name">Tên API key</label>
          <input
            id="api-key-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={64}
            required
            placeholder="Ví dụ: Tích hợp ngân hàng"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={creating || !name.trim() || Boolean(createdKey)}
            className="flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {creating ? "Đang tạo..." : "Tạo API key"}
          </button>
        </form>
        {createError && <p role="alert" className="mt-3 text-sm text-red-600">{createError}</p>}

        {createdKey && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
            <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="text-sm font-medium">
                Sao chép và lưu key ngay. Vì lý do bảo mật, bạn sẽ không thể xem lại key sau khi đóng thông báo này.
              </p>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                aria-label="API key mới"
                readOnly
                value={createdKey.apiKey}
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 dark:border-amber-900 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={copyApiKey}
                className="flex items-center justify-center gap-2 rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-900/40"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Đã sao chép" : "Sao chép"}
              </button>
              <button
                type="button"
                onClick={() => setCreatedKey(null)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Đã lưu, ẩn key
              </button>
            </div>
            {copyError && <p role="alert" className="mt-2 text-sm text-red-600">{copyError}</p>}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 font-semibold text-slate-800 dark:text-slate-100">API key của bạn</h2>
        {loading ? (
          <LoadingBlock />
        ) : loadError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm text-red-600">
            <span>{loadError}</span>
            <button type="button" onClick={loadApiKeys} className="font-semibold underline">Thử lại</button>
          </div>
        ) : apiKeys.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-8 w-8" />}
            title="Bạn chưa có API key"
            description="Tạo key ở phía trên để bắt đầu kết nối thông báo ngân hàng."
          />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {apiKeys.map((key) => (
              <li key={key.id} className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800 dark:text-slate-100">{key.name}</p>
                  <div className="mt-1 flex flex-col gap-1 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:gap-4">
                    <span className="flex items-center gap-1">
                      <Clock3 className="h-3.5 w-3.5" /> Tạo: {formatDate(key.createdAt)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock3 className="h-3.5 w-3.5" /> Dùng gần nhất: {formatDate(key.lastUsedAt)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRevoking(key);
                    setRevokeError(null);
                  }}
                  aria-label={`Thu hồi API key ${key.name}`}
                  className="flex shrink-0 items-center justify-center gap-2 self-start rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 sm:self-auto"
                >
                  <Trash2 className="h-4 w-4" /> Thu hồi
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold text-slate-800 dark:text-slate-100">Cách gửi thông báo</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Gửi yêu cầu POST tới <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">/api/bank-notification</code>
          {" "}với header Authorization dạng Bearer và payload JSON.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">
          <code>{`curl -X POST https://your-domain/api/bank-notification \\
  -H "Authorization: Bearer <API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{"content":{"appName":"Techcombank","deviceId":"iphone-1","notificationBody":"+ VND 3,000\\nTài khoản: 123456789\\nSố dư: VND 3,241,500\\nIBFT chuyen tien"}}'`}</code>
        </pre>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Thông báo Techcombank đúng định dạng được tự động tạo giao dịch chưa có danh mục.
          {" "}<Link href="/bank-notifications" className="font-semibold text-brand-600 underline dark:text-brand-300">Xem log ngân hàng</Link>.
        </p>
      </section>

      <ConfirmDialog
        open={Boolean(revoking)}
        title="Thu hồi API key"
        message={
          revokeError ??
          `Thu hồi "${revoking?.name}" sẽ khiến mọi ứng dụng đang dùng key này không thể gửi thông báo nữa. Bạn có chắc chắn?`
        }
        confirmLabel="Thu hồi key"
        loading={revokingLoading}
        onConfirm={revokeApiKey}
        onClose={() => {
          setRevoking(null);
          setRevokeError(null);
        }}
      />
    </div>
  );
}
