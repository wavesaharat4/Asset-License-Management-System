"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Pencil,
  KeyRound,
  UserX,
  UserCheck,
  ExternalLink,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import type { UserRecord, UserRole } from "@/types/itam";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { getCached, setCached } from "@/lib/client-cache";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";

export default function MasterDataPage() {
  const cachedUsers = getCached<UserRecord[]>("/api/users");
  const [users, setUsers] = useState<UserRecord[]>(() => cachedUsers ?? []);
  const [loading, setLoading] = useState(() => !cachedUsers);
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
  const [showPassword, setShowPassword] = useState(false);

  const loadData = useCallback(async () => {
    if (!getCached("/api/users")) {
      setLoading(true);
    }
    setError(null);
    try {
      const uRes = await fetch("/api/users");
      const uData = await uRes.json();
      if (!uRes.ok) throw new Error(uData.error || "Failed to load users");
      const nextUsers = uData.users || [];
      setUsers(nextUsers);
      setCached("/api/users", nextUsers);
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
    setShowPassword(false);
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
    setShowPassword(false);
    setUserModalOpen(true);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    const confirmed = await confirmAction({
      title: editingUser
        ? "Save changes to this employee?"
        : "Add new employee?",
      text: `${userForm.employee_code.trim()} · ${userForm.full_name.trim()}`,
      confirmText: editingUser ? "Save Changes" : "Save Employee",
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
        editingUser ? "Employee updated successfully" : "Employee added successfully"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save user";
      setError(msg);
      await showError("Save Failed", msg);
    } finally {
      setUserSaving(false);
    }
  }

  async function toggleUserActive(u: UserRecord) {
    const willActivate = !u.is_active;
    const confirmed = await confirmAction({
      title: willActivate
        ? "Activate this employee account?"
        : "Deactivate this employee account?",
      text: `${u.employee_code} · ${u.full_name}`,
      confirmText: willActivate ? "Activate" : "Deactivate",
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
      await showError("Failed to Update Status", msg);
      return;
    }
    await loadData();
    await showSuccess(
      willActivate ? "Account activated successfully" : "Account deactivated successfully"
    );
  }

  async function deleteUser(u: UserRecord) {
    const confirmed = await confirmAction({
      title: "Delete this employee account?",
      text: `${u.employee_code} · ${u.full_name} will be soft-deleted from active lists while preserving audit history.`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (!confirmed) return;

    setError(null);
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.error || "Failed to delete user";
      setError(msg);
      await showError("Delete Failed", msg);
      return;
    }
    await loadData();
    await showSuccess("Employee account deleted (soft delete)");
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">Master Data</h1>
          <p className="page-subtitle">
            Manage employee accounts, departments, and RBAC roles ({users.length} accounts)
          </p>
        </div>
        <button type="button" onClick={openNewUser} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-8 text-center text-sm text-slate-600">
          Loading...
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/50 border-b border-slate-200/60 text-xs font-semibold text-slate-700">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {usersPagination.paginatedItems.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-white/70 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-sky-700">
                      {u.employee_code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {u.full_name}
                      </div>
                      <div className="text-xs text-slate-600">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800 text-xs font-medium">
                        {u.department}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {u.position || "-"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.role === "ADMIN" ? "sky" : "slate"}>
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
                          className="btn-secondary px-2.5 py-1.5 text-xs text-sky-700 border-sky-200/80 bg-sky-50/75 hover:bg-sky-100/85"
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
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium backdrop-blur-sm transition-colors ${
                            u.is_active
                              ? "border-rose-200/90 bg-rose-50/85 text-rose-700 hover:bg-rose-100/90"
                              : "border-emerald-200/90 bg-emerald-50/85 text-emerald-700 hover:bg-emerald-100/90"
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
                        <button
                          type="button"
                          onClick={() => deleteUser(u)}
                          title="Soft delete employee"
                          className="btn-danger px-2.5 py-1.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Employee Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={userForm.employee_code}
                onChange={(e) =>
                  setUserForm({ ...userForm, employee_code: e.target.value })
                }
                className="input-dark font-mono"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Unique employee ID · Cannot duplicate existing staff
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Role <span className="text-rose-500">*</span>
              </label>
              <select
                value={userForm.role}
                onChange={(e) =>
                  setUserForm({ ...userForm, role: e.target.value as UserRole })
                }
                className="input-dark"
              >
                <option value="USER">USER (Standard Employee)</option>
                <option value="ADMIN">ADMIN (IT Administrator)</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                USER accesses My Assets &amp; QR view; ADMIN manages all data
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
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
              <p className="mt-1 text-[11px] text-slate-500">
                Employee full name (used on borrow/return PDF forms)
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email <span className="text-rose-500">*</span>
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
              <p className="mt-1 text-[11px] text-slate-500">
                Unique work email · Used for login and expiry alerts
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department <span className="text-rose-500">*</span>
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
              <p className="mt-1 text-[11px] text-slate-500">
                Department or team name
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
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
              <p className="mt-1 text-[11px] text-slate-500">
                Optional · Job title
              </p>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
              <KeyRound className="h-3.5 w-3.5 text-slate-500" />
              {editingUser ? (
                "New Password (leave blank to keep current)"
              ) : (
                <>
                  Password <span className="text-rose-500">*</span>
                </>
              )}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required={!editingUser}
                minLength={6}
                autoComplete="new-password"
                value={userForm.password}
                onChange={(e) =>
                  setUserForm({ ...userForm, password: e.target.value })
                }
                className="input-dark pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {editingUser
                ? "Optional · Min 6 characters if setting a new password"
                : "Required · At least 6 characters"}
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={userForm.is_active}
              onChange={(e) =>
                setUserForm({ ...userForm, is_active: e.target.checked })
              }
            />
            Active account
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/60">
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
    </div>
  );
}
