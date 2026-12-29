import { useCallback, useEffect, useState } from "react";
import { Lock, Pencil, Plus, Tags, Trash2, Loader2 } from "lucide-react";
import { categoriesAPI } from "../services/api";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/format";
import {
  AVAILABLE_COLORS,
  AVAILABLE_ICONS,
  CategoryBadge,
  CategoryIcon,
} from "../components/CategoryIcon";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Modal,
} from "../components/UIStates";

export default function CategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [tab, setTab] = useState("expense");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: "",
    category_type: "expense",
    icon: "tag",
    color: "#6366F1",
  });
  const [saving, setSaving] = useState(false);
  const [deletingCat, setDeletingCat] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await categoriesAPI.list();
      setCategories(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load categories."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", category_type: tab, icon: "tag", color: "#6366F1" });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      category_type: cat.category_type,
      icon: cat.icon,
      color: cat.color,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Please enter a category name.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await categoriesAPI.update(editing.id, {
          name: form.name.trim(),
          icon: form.icon,
          color: form.color,
        });
        toast.success("Category updated.");
      } else {
        await categoriesAPI.create({
          name: form.name.trim(),
          category_type: form.category_type,
          icon: form.icon,
          color: form.color,
        });
        toast.success("Custom category created.");
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save category."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingCat) return;
    setDeleting(true);
    try {
      await categoriesAPI.remove(deletingCat.id);
      toast.success("Category deleted.");
      setDeletingCat(null);
      loadCategories();
    } catch (err) {
      toast.error(getErrorMessage(err, "Cannot delete category."));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = categories.filter((c) => c.category_type === tab);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Categories</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Organize transactions with default and custom categories.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Category
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
        {["expense", "income"].map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setTab(type)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold capitalize transition-all ${
              tab === type ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {type} Categories
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading categories..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCategories} />
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Tags}
            title="No categories here"
            description="Create a custom category to organize your transactions."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((cat) => (
            <div key={cat.id} className="card card-hover p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CategoryBadge category={cat} />
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 truncate">{cat.name}</h3>
                    <p className="text-xs text-slate-500">
                      {cat.transaction_count} transaction{cat.transaction_count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                {cat.is_default ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 shrink-0"
                    title="Default system category"
                  >
                    <Lock className="h-3 w-3" />
                    Default
                  </span>
                ) : (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCat(cat)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      aria-label={`Delete ${cat.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Category" : "Create Custom Category"}
        subtitle="Customize name, icon, and accent color."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="cat-name" className="label-text">
              Category Name
            </label>
            <input
              id="cat-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Subscriptions, Pet Care"
              className="input-field"
              maxLength={80}
              required
            />
          </div>

          {!editing && (
            <div>
              <label htmlFor="cat-type" className="label-text">
                Type
              </label>
              <select
                id="cat-type"
                value={form.category_type}
                onChange={(e) => setForm((p) => ({ ...p, category_type: e.target.value }))}
                className="input-field"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
          )}

          <div>
            <span className="label-text">Icon</span>
            <div className="grid grid-cols-8 gap-2">
              {AVAILABLE_ICONS.map((iconName) => (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, icon: iconName }))}
                  className={`h-9 w-9 rounded-lg flex items-center justify-center border transition-all ${
                    form.icon === iconName
                      ? "border-indigo-500 bg-indigo-50 text-indigo-600 ring-2 ring-indigo-500/20"
                      : "border-slate-200 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <CategoryIcon name={iconName} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label-text">Color</span>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, color: hex }))}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    form.color === hex ? "ring-2 ring-offset-2 ring-slate-900 scale-110" : ""
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select color ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Save Changes" : "Create Category"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingCat)}
        title="Delete Category"
        message={`Delete custom category "${deletingCat?.name}"? Categories used by existing transactions cannot be deleted.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeletingCat(null)}
      />
    </div>
  );
}
