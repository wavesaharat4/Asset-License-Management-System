"use client";

import { useCallback, useEffect, useState } from "react";
import { Tags, Plus, Pencil, Trash2, Search, X } from "lucide-react";
import type { CategoryRecord, CategoryType } from "@/types/itam";
import { getCached, setCached } from "@/lib/client-cache";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export default function CategoriesPage() {
  const cachedCats = getCached<CategoryRecord[]>("/api/categories");
  const [categories, setCategories] = useState<CategoryRecord[]>(
    () => cachedCats ?? []
  );
  const [loading, setLoading] = useState(() => !cachedCats);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<"ALL" | CategoryType>("ALL");
  const [q, setQ] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryRecord | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("HARDWARE");
  const [description, setDescription] = useState("");
  const [specTemplate, setSpecTemplate] = useState<string[]>([]);
  const [newSpecKey, setNewSpecKey] = useState("");
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!getCached<CategoryRecord[]>("/api/categories")) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load categories");
      const list = data.categories || [];
      setCategories(list);
      setCached("/api/categories", list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function openNewModal(defaultType: CategoryType = "HARDWARE") {
    setEditingCat(null);
    setName("");
    setType(defaultType);
    setDescription("");
    setSpecTemplate([]);
    setNewSpecKey("");
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(c: CategoryRecord) {
    setEditingCat(c);
    setName(c.name);
    setType(c.type);
    setDescription(c.description || "");
    setSpecTemplate(Array.isArray(c.spec_template) ? [...c.spec_template] : []);
    setNewSpecKey("");
    setError(null);
    setModalOpen(true);
  }

  function addSpecKey() {
    const trimmed = newSpecKey.trim();
    if (!trimmed) return;
    if (!specTemplate.includes(trimmed)) {
      setSpecTemplate((prev) => [...prev, trimmed]);
    }
    setNewSpecKey("");
  }

  function removeSpecKey(key: string) {
    setSpecTemplate((prev) => prev.filter((k) => k !== key));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const confirmed = await confirmAction({
      title: editingCat
        ? "ยืนยันการแก้ไขหมวดหมู่?"
        : "ยืนยันการเพิ่มหมวดหมู่ใหม่?",
      text: `${name.trim()} (${type})`,
      confirmText: editingCat ? "บันทึกการแก้ไข" : "บันทึกข้อมูล",
      variant: "primary",
    });
    if (!confirmed) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        editingCat ? `/api/categories/${editingCat.id}` : "/api/categories",
        {
          method: editingCat ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            type,
            description: description || null,
            spec_template: type !== "SOFTWARE" ? specTemplate : [],
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save category");
      setModalOpen(false);
      await loadCategories();
      await showSuccess(
        editingCat ? "อัปเดตหมวดหมู่สำเร็จ" : "เพิ่มหมวดหมู่สำเร็จ"
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save category";
      setError(msg);
      await showError("บันทึกไม่สำเร็จ", msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: CategoryRecord) {
    const confirmed = await confirmAction({
      title: "ยืนยันการลบหมวดหมู่?",
      text: `ต้องการลบหมวดหมู่ "${c.name}" ใช่หรือไม่`,
      confirmText: "ยืนยันลบ",
      variant: "danger",
    });
    if (!confirmed) return;

    setError(null);
    const res = await fetch(`/api/categories/${c.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.error || "Failed to delete category";
      setError(msg);
      await showError("ลบหมวดหมู่ไม่สำเร็จ", msg);
      return;
    }
    await loadCategories();
    await showSuccess("ลบหมวดหมู่สำเร็จ");
  }

  const hwCount = categories.filter((c) => c.type === "HARDWARE").length;
  const swCount = categories.filter((c) => c.type === "SOFTWARE").length;
  const officeCount = categories.filter((c) => c.type === "OFFICE_ASSET").length;

  const filtered = categories.filter((c) => {
    const matchType = typeFilter === "ALL" || c.type === typeFilter;
    const term = q.trim().toLowerCase();
    const matchQ =
      !term ||
      c.name.toLowerCase().includes(term) ||
      (c.description || "").toLowerCase().includes(term);
    return matchType && matchQ;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Categories
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Hardware, office furniture &amp; software categories (กำหนดหมวดหมู่และเทมเพลตสเปก)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewModal("HARDWARE")}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Hardware
          </button>
          <button
            type="button"
            onClick={() => openNewModal("OFFICE_ASSET")}
            className="btn-secondary"
          >
            <Plus className="h-4 w-4" />
            Add Office Asset
          </button>
          <button
            type="button"
            onClick={() => openNewModal("SOFTWARE")}
            className="btn-secondary"
          >
            <Plus className="h-4 w-4" />
            Add Software
          </button>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-slate-600">
            Category Type
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter("ALL")}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                typeFilter === "ALL"
                  ? "bg-slate-900/90 border-slate-900/90 text-white shadow-sm backdrop-blur-sm"
                  : "bg-white/85 border-slate-300/90 text-slate-700 hover:border-slate-400 hover:bg-white backdrop-blur-md"
              }`}
            >
              All ({categories.length})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("HARDWARE")}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                typeFilter === "HARDWARE"
                  ? "bg-slate-900/90 border-slate-900/90 text-white shadow-sm backdrop-blur-sm"
                  : "bg-white/85 border-slate-300/90 text-slate-700 hover:border-slate-400 hover:bg-white backdrop-blur-md"
              }`}
            >
              Hardware ({hwCount})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("OFFICE_ASSET")}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                typeFilter === "OFFICE_ASSET"
                  ? "bg-slate-900/90 border-slate-900/90 text-white shadow-sm backdrop-blur-sm"
                  : "bg-white/85 border-slate-300/90 text-slate-700 hover:border-slate-400 hover:bg-white backdrop-blur-md"
              }`}
            >
              Office Assets ({officeCount})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("SOFTWARE")}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
                typeFilter === "SOFTWARE"
                  ? "bg-slate-900/90 border-slate-900/90 text-white shadow-sm backdrop-blur-sm"
                  : "bg-white/85 border-slate-300/90 text-slate-700 hover:border-slate-400 hover:bg-white backdrop-blur-md"
              }`}
            >
              Software ({swCount})
            </button>
          </div>
        </div>

        <div className="w-full sm:w-72">
          <label
            htmlFor="catSearchInput"
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Search
          </label>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="catSearchInput"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search categories..."
              className="input-dark pl-9 py-1.5"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600">
          Loading...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No categories found"
          description="Add a hardware or software category above."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="surface-card p-5 flex flex-col justify-between gap-4 hover:border-white hover:bg-white/75 transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Tags className="h-4 w-4 text-slate-700 shrink-0" />
                      <h3 className="font-semibold text-slate-900">{c.name}</h3>
                    </div>
                    <Badge variant={c.type === "HARDWARE" ? "sky" : "amber"}>
                      {c.type}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300/90 bg-white/85 backdrop-blur-md text-slate-700 hover:border-slate-400 hover:bg-white hover:text-slate-900 shadow-sm transition-colors"
                      title="Edit"
                      aria-label={`Edit ${c.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm text-rose-700 hover:bg-rose-100/90 transition-colors"
                      title="Delete"
                      aria-label={`Delete ${c.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 mt-3">
                  {c.description || "-"}
                </p>

                {(c.type === "HARDWARE" || c.type === "OFFICE_ASSET") && (
                  <div className="mt-4 pt-3 border-t border-slate-200/60">
                    <div className="text-[11px] font-medium text-slate-600 mb-2">
                      Spec Template (เทมเพลตสเปกเริ่มต้น)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.isArray(c.spec_template) &&
                      c.spec_template.length > 0 ? (
                        c.spec_template.map((k) => (
                          <span
                            key={k}
                            className="rounded-lg bg-white/75 border border-slate-200/70 px-2 py-0.5 font-mono text-xs text-slate-700"
                          >
                            {k}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-500">None</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingCat ? `Edit Category: ${editingCat.name}` : "Add Category"
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Monitor, UPS, Cloud SaaS"
                className="input-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Type <span className="text-rose-500">*</span>
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CategoryType)}
                className="input-dark"
              >
                <option value="HARDWARE">HARDWARE</option>
                <option value="OFFICE_ASSET">OFFICE_ASSET (โต๊ะ/ตู้/ครุภัณฑ์)</option>
                <option value="SOFTWARE">SOFTWARE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-dark"
            />
          </div>

          {(type === "HARDWARE" || type === "OFFICE_ASSET") && (
            <div className="surface-subtle p-3.5 space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Default Spec Template (ฟิลด์สเปกที่จะเติมอัตโนมัติ)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSpecKey}
                  onChange={(e) => setNewSpecKey(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSpecKey();
                    }
                  }}
                  placeholder="e.g. CPU, RAM, Capacity"
                  className="input-dark flex-1 py-1.5 font-mono"
                />
                <button
                  type="button"
                  onClick={addSpecKey}
                  className="btn-secondary px-3 py-1.5 text-xs shrink-0"
                >
                  + Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {specTemplate.map((k) => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/80 border border-slate-200/75 px-2.5 py-1 text-xs font-mono text-slate-700"
                  >
                    {k}
                    <button
                      type="button"
                      onClick={() => removeSpecKey(k)}
                      className="text-slate-500 hover:text-rose-600 transition-colors"
                      aria-label={`Remove ${k}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/60">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
