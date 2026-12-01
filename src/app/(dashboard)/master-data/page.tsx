"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Tags,
  Plus,
  Pencil,
  KeyRound,
  UserX,
  UserCheck,
  Trash2,
  X,
  ExternalLink,
} from "lucide-react";
import type {
  CategoryRecord,
  CategoryType,
  UserRecord,
  UserRole,
} from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";

export default function MasterDataPage() {
  const [activeTab, setActiveTab] = useState<"users" | "categories">("users");
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [userForm, setUserForm] = useState({
    employee_code: "",
    full_name: "",
    email: "",
    password: "",
    department: "SOC",
    position: "",
    role: "USER" as UserRole,
    is_active: true,
  });
  const [userSaving, setUserSaving] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryRecord | null>(null);
  const [catForm, setCatForm] = useState({
    name: "",
    type: "HARDWARE" as CategoryType,
    description: "",
    spec_template: [] as string[],
  });
  const [newSpecKey, setNewSpecKey] = useState("");
  const [catSaving, setCatSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, cRes] = await Promise.all([
        fetch("/api/users"),
        fetch("/api/categories"),
      ]);
      const uData = await uRes.json();
      const cData = await cRes.json();
      if (!uRes.ok) throw new Error(uData.error || "Failed to load users");
      if (!cRes.ok) throw new Error(cData.error || "Failed to load categories");
      setUsers(uData.users || []);
      setCategories(cData.categories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const usersPagination = usePagination(users, 10);

  function openNewUser() {
    setEditingUser(null);
    setUserForm({
      employee_code: "",
      full_name: "",
      email: "",
      password: "",
      department: "SOC",
      position: "",
      role: "USER",
      is_active: true,
    });
    setUserModalOpen(true);
  }

  function openEditUser(u: UserRecord) {
    setEditingUser(u);
    setUserForm({
      employee_code: u.employee_code,
      full_name: u.full_name,
      email: u.email,
      password: "",
      department: u.department,
      position: u.position || "",
      role: u.role,
      is_active: u.is_active,
    });
    setUserModalOpen(true);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    const confirmed = await confirmAction({
      title: editingUser
        ? "ยืนยันการแก้ไขข้อมูลพนักงาน?"
        : "ยืนยันการเพิ่มพนักงานใหม่?",
      text: `${userForm.employee_code.trim()} · ${userForm.full_name.trim()}`,
      confirmText: editingUser ? "บันทึกการแก้ไข" : "บันทึกข้อมูล",
      variant: "primary",
    });
    if (!confirmed) return;

    setUserSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        employee_code: userForm.employee_code,
        full_name: userForm.full_name,
        email: userForm.email,
        department: userForm.department,
        position: userForm.position || null,
        role: userForm.role,
        is_active: userForm.is_active,
      };
      if (userForm.password.trim()) {
        payload.password = userForm.password.trim();
      }
      const res = await fetch(
        editingUser ? `/api/users/${editingUser.id}` : "/api/users",
        {
          method: editingUser ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save user");
      setUserModalOpen(false);
      await loadData();
      await showSuccess(
        editingUser ? "อัปเดตข้อมูลพนักงานสำเร็จ" : "เพิ่มพนักงานสำเร็จ"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save user";
      setError(msg);
      await showError("บันทึกไม่สำเร็จ", msg);
    } finally {
      setUserSaving(false);
    }
  }

  async function toggleUserActive(u: UserRecord) {
    const willActivate = !u.is_active;
    const confirmed = await confirmAction({
      title: willActivate
        ? "ยืนยันการเปิดใช้งานบัญชีพนักงาน?"
        : "ยืนยันการระงับการใช้งานบัญชีพนักงาน?",
      text: `${u.employee_code} · ${u.full_name}`,
      confirmText: willActivate ? "เปิดใช้งาน" : "ระงับการใช้งาน",
      variant: willActivate ? "primary" : "warning",
    });
    if (!confirmed) return;

    setError(null);
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: willActivate }),
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.error || "Failed to update user status";
      setError(msg);
      await showError("อัปเดตสถานะไม่สำเร็จ", msg);
      return;
    }
    await loadData();
    await showSuccess(
      willActivate ? "เปิดใช้งานบัญชีสำเร็จ" : "ระงับการใช้งานบัญชีสำเร็จ"
    );
  }

  function openNewCategory() {
    setEditingCat(null);
    setCatForm({
      name: "",
      type: "HARDWARE",
      description: "",
      spec_template: [],
    });
    setNewSpecKey("");
    setCatModalOpen(true);
  }

  function openEditCategory(c: CategoryRecord) {
    setEditingCat(c);
    setCatForm({
      name: c.name,
      type: c.type,
      description: c.description || "",
      spec_template: Array.isArray(c.spec_template) ? [...c.spec_template] : [],
    });
    setNewSpecKey("");
    setCatModalOpen(true);
  }

  function addSpecTemplateKey() {
    const trimmed = newSpecKey.trim();
    if (!trimmed) return;
    if (!catForm.spec_template.includes(trimmed)) {
      setCatForm((prev) => ({
        ...prev,
        spec_template: [...prev.spec_template, trimmed],
      }));
    }
    setNewSpecKey("");
  }

  function removeSpecTemplateKey(key: string) {
    setCatForm((prev) => ({
      ...prev,
      spec_template: prev.spec_template.filter((k) => k !== key),
    }));
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    const confirmed = await confirmAction({
      title: editingCat
        ? "ยืนยันการแก้ไขหมวดหมู่?"
        : "ยืนยันการเพิ่มหมวดหมู่ใหม่?",
      text: `${catForm.name.trim()} (${catForm.type})`,
      confirmText: editingCat ? "บันทึกการแก้ไข" : "บันทึกข้อมูล",
      variant: "primary",
    });
    if (!confirmed) return;

    setCatSaving(true);
    setError(null);
    try {
      const res = await fetch(
        editingCat ? `/api/categories/${editingCat.id}` : "/api/categories",
        {
          method: editingCat ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: catForm.name,
            type: catForm.type,
            description: catForm.description || null,
            spec_template:
              catForm.type === "HARDWARE" ? catForm.spec_template : [],
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save category");
      setCatModalOpen(false);
      await loadData();
      await showSuccess(
        editingCat ? "อัปเดตหมวดหมู่สำเร็จ" : "เพิ่มหมวดหมู่สำเร็จ"
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save category";
      setError(msg);
      await showError("บันทึกไม่สำเร็จ", msg);
    } finally {
      setCatSaving(false);
    }
  }

  async function handleDeleteCategory(c: CategoryRecord) {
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
    await loadData();
    await showSuccess("ลบหมวดหมู่สำเร็จ");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Master Data
          </h1>
          <p className="text-sm text-slate-200 mt-0.5">
            Employees, RBAC roles, and asset categories
          </p>
        </div>
        <button
          type="button"
          onClick={activeTab === "users" ? openNewUser : openNewCategory}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          {activeTab === "users" ? "Add Employee" : "Add Category"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab("users")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "users"
              ? "border-indigo-400 text-white"
              : "border-transparent text-slate-200 hover:text-white"
          }`}
        >
          <Users className="h-4 w-4" />
          Employees ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("categories")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "categories"
              ? "border-indigo-400 text-white"
              : "border-transparent text-slate-200 hover:text-white"
          }`}
        >
          <Tags className="h-4 w-4" />
          Categories ({categories.length})
        </button>
      </div>

      {loading ? (
        <div className="surface-card p-8 text-center text-sm text-slate-200">
          Loading...
        </div>
      ) : activeTab === "users" ? (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0d1322] border-b border-slate-800 text-xs font-medium text-slate-200">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {usersPagination.paginatedItems.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-300">
                      {u.employee_code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-white">
                        {u.full_name}
                      </div>
                      <div className="text-xs text-slate-200">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-100 text-xs font-medium">
                        {u.department}
                      </div>
                      <div className="text-[11px] text-slate-200">
                        {u.position || "-"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.role === "ADMIN" ? "indigo" : "slate"}>
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.is_active ? "emerald" : "rose"}>
                        {u.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/users/${u.id}`}
                          className="btn-secondary px-2.5 py-1.5 text-xs text-indigo-200 border-indigo-400/35"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Assets
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditUser(u)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            u.is_active
                              ? "border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                              : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                          }`}
                        >
                          {u.is_active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" /> Disable
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" /> Enable
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={usersPagination.page}
            pageSize={usersPagination.pageSize}
            totalItems={usersPagination.totalItems}
            totalPages={usersPagination.totalPages}
            onPageChange={usersPagination.setPage}
            onPageSizeChange={usersPagination.setPageSize}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map((c) => (
            <div
              key={c.id}
              className="surface-card p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-white">{c.name}</h3>
                      <Badge
                        variant={c.type === "HARDWARE" ? "indigo" : "purple"}
                      >
                        {c.type}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-200 mt-1">
                      {c.description || "-"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCategory(c)}
                      className="rounded-lg border border-slate-700/80 p-1.5 text-slate-200 hover:bg-slate-800 hover:text-white"
                      title="Edit"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c)}
                      className="rounded-lg border border-rose-500/35 p-1.5 text-rose-300 hover:bg-rose-500/15"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {c.type === "HARDWARE" && (
                  <div className="mt-4 pt-3 border-t border-slate-800">
                    <div className="text-[11px] font-medium text-slate-200 mb-2">
                      Spec Template
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.isArray(c.spec_template) &&
                      c.spec_template.length > 0 ? (
                        c.spec_template.map((k) => (
                          <span
                            key={k}
                            className="rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 font-mono text-xs text-slate-100"
                          >
                            {k}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-200">None</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? "Edit Employee" : "Add Employee"}
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Employee Code *
              </label>
              <input
                type="text"
                required
                value={userForm.employee_code}
                onChange={(e) =>
                  setUserForm({ ...userForm, employee_code: e.target.value })
                }
                placeholder="BMSP-007"
                className="input-dark font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Role *
              </label>
              <select
                value={userForm.role}
                onChange={(e) =>
                  setUserForm({ ...userForm, role: e.target.value as UserRole })
                }
                className="input-dark"
              >
                <option value="USER">USER (พนักงานทั่วไป)</option>
                <option value="ADMIN">ADMIN (ผู้ดูแลระบบ)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={userForm.full_name}
                onChange={(e) =>
                  setUserForm({ ...userForm, full_name: e.target.value })
                }
                className="input-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Email *
              </label>
              <input
                type="email"
                required
                value={userForm.email}
                onChange={(e) =>
                  setUserForm({ ...userForm, email: e.target.value })
                }
                className="input-dark"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Department *
              </label>
              <input
                type="text"
                required
                value={userForm.department}
                onChange={(e) =>
                  setUserForm({ ...userForm, department: e.target.value })
                }
                className="input-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Position
              </label>
              <input
                type="text"
                value={userForm.position}
                onChange={(e) =>
                  setUserForm({ ...userForm, position: e.target.value })
                }
                className="input-dark"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-100 mb-1">
              <KeyRound className="h-3.5 w-3.5 text-slate-200" />
              {editingUser
                ? "New Password (เว้นว่างหากไม่เปลี่ยน)"
                : "Password *"}
            </label>
            <input
              type="password"
              required={!editingUser}
              minLength={6}
              value={userForm.password}
              onChange={(e) =>
                setUserForm({ ...userForm, password: e.target.value })
              }
              placeholder="Min 6 characters"
              className="input-dark"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-100">
            <input
              type="checkbox"
              checked={userForm.is_active}
              onChange={(e) =>
                setUserForm({ ...userForm, is_active: e.target.checked })
              }
            />
            Active account
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={userSaving} className="btn-primary">
              {userSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? "Edit Category" : "Add Category"}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Name *
              </label>
              <input
                type="text"
                required
                value={catForm.name}
                onChange={(e) =>
                  setCatForm({ ...catForm, name: e.target.value })
                }
                className="input-dark"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1">
                Type *
              </label>
              <select
                value={catForm.type}
                onChange={(e) =>
                  setCatForm({ ...catForm, type: e.target.value as CategoryType })
                }
                className="input-dark"
              >
                <option value="HARDWARE">HARDWARE</option>
                <option value="SOFTWARE">SOFTWARE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-100 mb-1">
              Description
            </label>
            <input
              type="text"
              value={catForm.description}
              onChange={(e) =>
                setCatForm({ ...catForm, description: e.target.value })
              }
              className="input-dark"
            />
          </div>

          {catForm.type === "HARDWARE" && (
            <div className="surface-subtle p-3.5 space-y-3">
              <label className="block text-xs font-medium text-slate-100">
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
                      addSpecTemplateKey();
                    }
                  }}
                  placeholder="e.g. CPU, RAM"
                  className="input-dark flex-1 py-1.5 font-mono"
                />
                <button
                  type="button"
                  onClick={addSpecTemplateKey}
                  className="btn-secondary px-3 py-1.5 text-xs shrink-0"
                >
                  + Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {catForm.spec_template.map((k) => (
                  <span
                    key={k}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2.5 py-1 text-xs font-mono text-slate-100"
                  >
                    {k}
                    <button
                      type="button"
                      onClick={() => removeSpecTemplateKey(k)}
                      className="text-slate-200 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={catSaving} className="btn-primary">
              {catSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
