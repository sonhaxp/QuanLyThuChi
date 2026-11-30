"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { api, ApiRequestError } from "@/lib/client/api";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CategoryFormModal } from "@/components/categories/CategoryFormModal";
import type { CategoryDto } from "@/lib/client/types";

function CategoryColumn({
  title,
  categories,
  onEdit,
  onDelete,
  onAdd,
}: {
  title: string;
  categories: CategoryDto[];
  onEdit: (c: CategoryDto) => void;
  onDelete: (c: CategoryDto) => void;
  onAdd: () => void;
}) {
  const roots = categories.filter((c) => !c.parentId);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
        <button onClick={onAdd} className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
          <Plus className="h-3.5 w-3.5" /> Thêm
        </button>
      </div>
      {roots.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">Chưa có danh mục nào.</p>
      ) : (
        <ul className="space-y-1">
          {roots.map((cat) => (
            <li key={cat.id}>
              <CategoryRow category={cat} onEdit={onEdit} onDelete={onDelete} />
              {childrenOf(cat.id).length > 0 && (
                <ul className="ml-5 mt-1 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-700">
                  {childrenOf(cat.id).map((child) => (
                    <li key={child.id}>
                      <CategoryRow category={child} onEdit={onEdit} onDelete={onDelete} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CategoryRow({
  category,
  onEdit,
  onDelete,
}: {
  category: CategoryDto;
  onEdit: (c: CategoryDto) => void;
  onDelete: (c: CategoryDto) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/60">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: category.color ?? "#94a3b8" }} />
        <span className="text-sm text-slate-700 dark:text-slate-200">{category.name}</span>
      </div>
      <div className="flex gap-1">
        <button onClick={() => onEdit(category)} className="rounded p-1 text-slate-400 hover:text-brand-600">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => onDelete(category)} className="rounded p-1 text-slate-400 hover:text-red-600">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  const [defaultKind, setDefaultKind] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [deleting, setDeleting] = useState<CategoryDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await api.get<CategoryDto[]>("/api/categories");
    setCategories(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete() {
    if (!deleting) return;
    setActionLoading(true);
    setDeleteError(null);
    try {
      await api.delete(`/api/categories/${deleting.id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setDeleteError(err instanceof ApiRequestError ? err.message : "Có lỗi xảy ra.");
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) return <LoadingBlock />;

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Danh mục thu chi</h1>
      {categories.length === 0 ? (
        <EmptyState
          title="Chưa có danh mục nào"
          description="Tạo danh mục thu/chi để phân loại giao dịch."
          action={
            <button
              onClick={() => {
                setEditing(null);
                setDefaultKind("EXPENSE");
                setModalOpen(true);
              }}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Thêm danh mục
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CategoryColumn
            title="Danh mục chi"
            categories={categories.filter((c) => c.kind === "EXPENSE")}
            onEdit={(c) => {
              setEditing(c);
              setModalOpen(true);
            }}
            onDelete={setDeleting}
            onAdd={() => {
              setEditing(null);
              setDefaultKind("EXPENSE");
              setModalOpen(true);
            }}
          />
          <CategoryColumn
            title="Danh mục thu"
            categories={categories.filter((c) => c.kind === "INCOME")}
            onEdit={(c) => {
              setEditing(c);
              setModalOpen(true);
            }}
            onDelete={setDeleting}
            onAdd={() => {
              setEditing(null);
              setDefaultKind("INCOME");
              setModalOpen(true);
            }}
          />
        </div>
      )}

      <CategoryFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        categories={categories}
        editingCategory={editing}
        defaultKind={defaultKind}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Xóa danh mục"
        message={deleteError ?? `Bạn có chắc muốn xóa danh mục "${deleting?.name}"?`}
        loading={actionLoading}
        onConfirm={handleDelete}
        onClose={() => {
          setDeleting(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
