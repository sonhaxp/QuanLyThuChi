"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/client/api";
import { formatVnd } from "@/lib/money";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingBlock } from "@/components/ui/Spinner";
import type { CategoryDto, WalletDto } from "@/lib/client/types";

interface Rule {
  id: string;
  name: string;
  pattern: string;
  action: "CATEGORY" | "TRANSFER";
  categoryId: string | null;
  toWalletId: string | null;
  priority: number;
  enabled: boolean;
  category: { name: string } | null;
  toWallet: { name: string } | null;
}

interface PreviewMatch {
  id: string;
  name: string;
  note: string;
  amount: string;
  type: "INCOME" | "EXPENSE";
  occurredAt: string;
  updatedAt: string;
  sourceWalletName: string;
  ruleId: string;
  targetId: string;
  ruleName: string;
  action: "CATEGORY" | "TRANSFER";
  targetName: string;
  issue: string | null;
}

interface Preview {
  matches: PreviewMatch[];
  nextCursor: string | null;
  scanned: number;
}

function message(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : "Có lỗi xảy ra. Vui lòng thử lại.";
}

export default function TransactionRulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [wallets, setWallets] = useState<WalletDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [pattern, setPattern] = useState("");
  const [action, setAction] = useState<"CATEGORY" | "TRANSFER">("CATEGORY");
  const [categoryId, setCategoryId] = useState("");
  const [toWalletId, setToWalletId] = useState("");
  const [priority, setPriority] = useState("100");
  const [enabled, setEnabled] = useState(true);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<{ updated: number; skipped: Array<{ id: string; reason: string }> } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextRules, nextCategories, nextWallets] = await Promise.all([
        api.get<Rule[]>("/api/transaction-rules"),
        api.get<CategoryDto[]>("/api/categories"),
        api.get<WalletDto[]>("/api/wallets"),
      ]);
      setRules(nextRules);
      setCategories(nextCategories);
      setWallets(nextWallets);
    } catch (err) {
      setError(message(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function resetForm() {
    setEditing(null);
    setName("");
    setPattern("");
    setAction("CATEGORY");
    setCategoryId("");
    setToWalletId("");
    setPriority("100");
    setEnabled(true);
  }

  function edit(rule: Rule) {
    setEditing(rule.id);
    setName(rule.name);
    setPattern(rule.pattern);
    setAction(rule.action);
    setCategoryId(rule.categoryId ?? "");
    setToWalletId(rule.toWalletId ?? "");
    setPriority(String(rule.priority));
    setEnabled(rule.enabled);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const common = { name, pattern, priority: Number(priority), enabled };
      const body = action === "CATEGORY"
        ? { ...common, action, categoryId }
        : { ...common, action, toWalletId };
      if (editing) await api.put(`/api/transaction-rules/${editing}`, body);
      else await api.post("/api/transaction-rules", body);
      resetForm();
      setPreview(null);
      setApplyResult(null);
      await load();
    } catch (err) {
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setError(null);
    setSaving(true);
    try {
      await api.delete(`/api/transaction-rules/${id}`);
      setDeleting(null);
      if (editing === id) resetForm();
      setPreview(null);
      setApplyResult(null);
      await load();
    } catch (err) {
      setDeleting(null);
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }

  async function loadPreview(cursor?: string) {
    setPreviewLoading(true);
    setPreviewError(null);
    setApplyResult(null);
    try {
      const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
      setPreview(await api.get<Preview>(`/api/transaction-rules/preview${query}`));
    } catch (err) {
      setPreviewError(message(err));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function apply() {
    if (!preview) return;
    setApplying(true);
    setPreviewError(null);
    try {
      const result = await api.post<{ updated: number; skipped: Array<{ id: string; reason: string }> }>(
        "/api/transaction-rules/apply",
        { items: preview.matches.filter((item) => !item.issue).map(({ id, updatedAt, ruleId, targetId }) => ({ id, updatedAt, ruleId, targetId })) }
      );
      setApplyResult(result);
      setApplyOpen(false);
    } catch (err) {
      setPreviewError(message(err));
      setApplyOpen(false);
    } finally {
      setApplying(false);
    }
  }

  const applicable = preview?.matches.filter((item) => !item.issue).length ?? 0;
  const fieldClass = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Quy tắc giao dịch</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tự phân loại thông báo ngân hàng mới hoặc xem trước và áp dụng cho giao dịch cũ chưa có danh mục.
        </p>
      </div>
      {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
      {loading ? <LoadingBlock /> : (
        <>
          <section className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 font-semibold">{editing ? "Sửa quy tắc" : "Tạo quy tắc"}</h2>
            <form onSubmit={save} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="rule-name" className="mb-1 block text-sm">Tên quy tắc</label>
                  <input id="rule-name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Ví dụ: Mua sắm ShopeePay" />
                </div>
                <div>
                  <label htmlFor="rule-pattern" className="mb-1 block text-sm">Regex</label>
                  <input id="rule-pattern" className={fieldClass} value={pattern} onChange={(e) => setPattern(e.target.value)} required maxLength={256} placeholder="NAP VI SHOPEEPAY" />
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Không phân biệt chữ hoa/thường; khớp tên và ghi chú giao dịch. Dùng cú pháp RE2, không hỗ trợ backreference hoặc lookahead.
                Nhập biểu thức không có dấu / bao quanh.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="rule-action" className="mb-1 block text-sm">Hành động</label>
                  <select id="rule-action" className={fieldClass} value={action} onChange={(e) => setAction(e.target.value === "TRANSFER" ? "TRANSFER" : "CATEGORY")}>
                    <option value="CATEGORY">Gắn danh mục</option>
                    <option value="TRANSFER">Rút tiền về ví tiền mặt</option>
                  </select>
                </div>
                <div>
                  {action === "CATEGORY" ? (
                    <>
                      <label htmlFor="rule-category" className="mb-1 block text-sm">Danh mục</label>
                      <select id="rule-category" className={fieldClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                        <option value="">— Chọn —</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name} ({category.kind === "INCOME" ? "Thu" : "Chi"})</option>)}
                      </select>
                    </>
                  ) : (
                    <>
                      <label htmlFor="rule-wallet" className="mb-1 block text-sm">Ví tiền mặt đích</label>
                      <select id="rule-wallet" className={fieldClass} value={toWalletId} onChange={(e) => setToWalletId(e.target.value)} required>
                        <option value="">— Chọn ví tiền mặt —</option>
                        {wallets.filter((wallet) => wallet.type === "CASH" && !wallet.isArchived).map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
                      </select>
                    </>
                  )}
                </div>
                <div>
                  <label htmlFor="rule-priority" className="mb-1 block text-sm">Ưu tiên (số nhỏ trước)</label>
                  <input id="rule-priority" className={fieldClass} type="number" min={0} max={10000} step={1} required value={priority} onChange={(e) => setPriority(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Bật quy tắc</label>
                <button type="submit" disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{saving ? "Đang lưu..." : "Lưu quy tắc"}</button>
                {editing && <button type="button" onClick={resetForm} className="text-sm text-slate-500 underline">Hủy sửa</button>}
              </div>
            </form>
          </section>
          <section className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 font-semibold">Danh sách quy tắc</h2>
            <p className="mb-3 text-xs text-slate-500">Chỉ quy tắc phù hợp đầu tiên được áp dụng. Cùng mức ưu tiên thì quy tắc tạo trước được xét trước.</p>
            {rules.length === 0 ? <p className="text-sm text-slate-400">Chưa có quy tắc.</p> : (
              <ul className="divide-y dark:divide-slate-800">
                {rules.map((rule) => (
                  <li key={rule.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold">{rule.name} {!rule.enabled && <span className="text-slate-400">(đã tắt)</span>}</p>
                      <p className="break-all text-slate-500">{rule.pattern}</p>
                      <p className="text-slate-500">Ưu tiên {rule.priority} · {rule.action === "CATEGORY" ? "Danh mục" : "Chuyển đến ví"}: {rule.category?.name ?? rule.toWallet?.name ?? "Không khả dụng"}</p>
                    </div>
                    <div className="flex gap-3">
                      <button type="button" disabled={saving} onClick={() => edit(rule)} className="text-brand-600 underline disabled:opacity-50">Sửa</button>
                      <button type="button" disabled={saving} onClick={() => setDeleting(rule.id)} className="text-red-600 underline disabled:opacity-50">Xóa</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">Áp dụng cho lịch sử</h2>
            <p className="mt-1 text-sm text-slate-500">
              Xem tối đa 50 giao dịch chưa có danh mục mỗi lượt. Giao dịch đã gắn danh mục hoặc chia danh mục được giữ nguyên.
              Chuyển khoản sẽ thay đổi số dư ví và báo cáo thu/chi.
            </p>
            <button type="button" disabled={previewLoading} onClick={() => loadPreview()}
              className="mt-3 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800">
              {previewLoading ? "Đang tải..." : "Xem trước từ đầu"}
            </button>
            {previewError && <p role="alert" className="mt-3 text-sm text-red-600">{previewError}</p>}
            {preview && (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-slate-500">Đã kiểm tra {preview.scanned} giao dịch; {preview.matches.length} giao dịch khớp.</p>
                {preview.matches.map((item) => (
                  <div key={item.id} className="rounded-lg border p-3 text-sm dark:border-slate-700">
                    <p className="font-semibold">{item.name} · {item.type === "INCOME" ? "+" : "-"}{formatVnd(item.amount)} · {new Date(item.occurredAt).toLocaleDateString("vi-VN")}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-xs text-slate-500">{item.note}</p>
                    <p className="mt-1 text-xs text-slate-500">Ví nguồn: {item.sourceWalletName}</p>
                    <p className="mt-1 text-xs">{item.ruleName} → {item.action === "CATEGORY" ? "Danh mục" : "Ví tiền mặt"}: {item.targetName}</p>
                    {item.issue && <p className="mt-1 text-xs text-red-600">Bỏ qua: {item.issue}</p>}
                  </div>
                ))}
                {applyResult && (
                  <div role="status" className="text-sm text-slate-600 dark:text-slate-300">
                    Đã áp dụng {applyResult.updated} giao dịch; bỏ qua {applyResult.skipped.length}.
                    {applyResult.skipped.map((item) => <p key={item.id} className="text-xs text-amber-600">{item.id}: {item.reason}</p>)}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={!applicable || previewLoading || Boolean(applyResult)} onClick={() => setApplyOpen(true)}
                    className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    Áp dụng {applicable} giao dịch hiển thị
                  </button>
                  {preview.nextCursor && (
                    <button type="button" disabled={previewLoading} onClick={() => loadPreview(preview.nextCursor ?? undefined)}
                      className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:border-slate-700">
                      Xem lượt tiếp theo
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Xóa quy tắc"
        message="Quy tắc sẽ không còn được áp dụng. Các giao dịch đã xử lý không bị thay đổi."
        confirmLabel="Xóa"
        loading={saving}
        onConfirm={() => { if (deleting) void remove(deleting); }}
        onClose={() => { if (!saving) setDeleting(null); }}
      />
      <ConfirmDialog
        open={applyOpen}
        title="Áp dụng quy tắc cho lịch sử"
        message={`Áp dụng cho tối đa ${applicable} giao dịch đang hiển thị. Chuyển khoản có thể thay đổi số dư và báo cáo. Giao dịch đã thay đổi sau khi xem trước sẽ được kiểm tra lại.`}
        confirmLabel="Áp dụng"
        danger={false}
        loading={applying}
        onConfirm={apply}
        onClose={() => { if (!applying) setApplyOpen(false); }}
      />
    </div>
  );
}
