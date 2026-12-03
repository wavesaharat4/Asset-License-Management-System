"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  HardDrive,
  KeyRound,
  ArrowRight,
  Users as UsersIcon,
} from "lucide-react";
import type { UserRecord } from "@/types/itam";
import { getCached, setCached } from "@/lib/client-cache";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";

export default function UsersDirectoryPage() {
  const cachedUsers = getCached<UserRecord[]>("/api/users");
  const [users, setUsers] = useState<UserRecord[]>(() => cachedUsers ?? []);
  const [loading, setLoading] = useState(() => !cachedUsers);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [department, setDepartment] = useState("");

  const loadUsers = useCallback(async () => {
    if (!getCached<UserRecord[]>("/api/users")) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load users");
      const list = data.users || [];
      setUsers(list);
      setCached("/api/users", list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const departments = Array.from(
    new Set(users.map((u) => u.department).filter(Boolean))
  );

  const filtered = users.filter((u) => {
    const matchDept = !department || u.department === department;
    const term = q.trim().toLowerCase();
    const matchQ =
      !term ||
      u.employee_code.toLowerCase().includes(term) ||
      u.full_name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      u.department.toLowerCase().includes(term);
    return matchDept && matchQ;
  });

  const usersPagination = usePagination(filtered, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Users &amp; Holdings
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Assigned hardware &amp; software per user (เบิก-คืนแบบกลุ่มได้)
          </p>
        </div>
        <Link href="/master-data" className="btn-secondary text-xs">
          <UsersIcon className="h-4 w-4" />
          Manage Accounts
        </Link>
      </div>

      {/* Filters */}
      <div className="surface-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-8">
          <label
            htmlFor="userSearchInput"
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Search
          </label>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="userSearchInput"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search employee code, name, email, department..."
              className="input-dark pl-9"
            />
          </div>
        </div>
        <div className="md:col-span-4">
          <label
            htmlFor="userFilterDept"
            className="mb-1.5 block text-xs font-medium text-slate-600"
          >
            Department
          </label>
          <select
            id="userFilterDept"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="input-dark"
          >
            <option value="">All Departments ({users.length})</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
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
          title="No users found"
          description="Try adjusting the search term or department filter."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/50 border-b border-white/80 text-xs font-medium text-slate-700">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Hardware</th>
                  <th className="px-4 py-3">Licenses</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/55">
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
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100/80 border border-sky-200/80 backdrop-blur-sm px-2.5 py-0.5 text-xs font-medium text-sky-800">
                        <HardDrive className="h-3.5 w-3.5" />
                        {u.hardware_count ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100/80 border border-teal-200/80 backdrop-blur-sm px-2.5 py-0.5 text-xs font-medium text-teal-800">
                        <KeyRound className="h-3.5 w-3.5" />
                        {u.license_count ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={u.role === "ADMIN" ? "indigo" : "slate"}>
                          {u.role}
                        </Badge>
                        <Badge variant={u.is_active ? "emerald" : "rose"}>
                          {u.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/users/${u.id}`}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        Manage Assets
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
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
    </div>
  );
}
