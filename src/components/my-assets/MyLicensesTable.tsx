"use client";

import { formatThaiDate } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";

export interface MyLicenseRow {
  id: string;
  license_name?: string;
  vendor?: string;
  license_type?: string;
  hardware_asset_tag?: string | null;
  seat_expiry_date?: string | null;
  license_expiry_date: string | null;
}

interface MyLicensesTableProps {
  licenses: MyLicenseRow[];
}

export function MyLicensesTable({ licenses }: MyLicensesTableProps) {
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems,
  } = usePagination(licenses, 10);

  return (
    <div className="surface-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/50 border-b border-white/80 text-xs font-medium text-slate-700">
            <tr>
              <th className="px-4 py-3">Software</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Bound Hardware</th>
              <th className="px-4 py-3">Expiry Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/55">
            {paginatedItems.map((lic) => (
              <tr key={lic.id} className="hover:bg-white/70 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">
                    {lic.license_name}
                  </div>
                  <div className="text-xs text-slate-600">{lic.vendor}</div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant="sky">{lic.license_type}</Badge>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">
                  {lic.hardware_asset_tag || "-"}
                </td>
                <td className="px-4 py-3 text-xs text-slate-700">
                  {formatThaiDate(
                    lic.seat_expiry_date || lic.license_expiry_date
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalItems={totalItems}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
