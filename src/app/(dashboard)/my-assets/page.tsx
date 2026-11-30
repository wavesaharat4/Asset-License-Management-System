import Link from "next/link";
import { redirect } from "next/navigation";
import { HardDrive, KeyRound, ExternalLink } from "lucide-react";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatThaiDate } from "@/lib/utils";
import { StatusPill } from "@/components/ui/StatusPill";
import { Badge } from "@/components/ui/Badge";
import type { HardwareAssetRecord, LicenseAssignmentRecord } from "@/types/itam";

export default async function MyAssetsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const [hwRes, licRes] = await Promise.all([
    query<HardwareAssetRecord>(
      `SELECT
         h.*,
         c.name AS category_name,
         CASE
           WHEN h.warranty_expiry_date IS NULL THEN NULL
           ELSE (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int
         END AS days_until_warranty_expiry
       FROM hardware_assets h
       JOIN categories c ON c.id = h.category_id
       WHERE h.assigned_to_user_id = $1 AND h.is_deleted = FALSE
       ORDER BY h.asset_tag ASC`,
      [session.id]
    ),
    query<LicenseAssignmentRecord & { license_expiry_date: string | null }>(
      `SELECT
         la.*,
         sl.license_name,
         sl.vendor,
         sl.license_type,
         sl.expiry_date AS license_expiry_date,
         ha.asset_tag AS hardware_asset_tag
       FROM license_assignments la
       JOIN software_licenses sl ON sl.id = la.license_id
       LEFT JOIN hardware_assets ha ON ha.id = la.hardware_id
       WHERE la.user_id = $1 AND la.is_active = TRUE
       ORDER BY sl.license_name ASC`,
      [session.id]
    ),
  ]);

  const myHardware = hwRes.rows;
  const myLicenses = licRes.rows;

  return (
    <div className="space-y-6">
      <div className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">My Assets</h1>
          <p className="text-sm text-slate-200 mt-0.5">
            {session.full_name} · {session.employee_code} ·{" "}
            {session.department}
          </p>
        </div>
        <Badge variant="emerald">Read-Only (อ่านอย่างเดียว)</Badge>
      </div>

      {/* Hardware */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <HardDrive className="h-4 w-4 text-blue-300" />
          Assigned Hardware ({myHardware.length})
        </h2>

        {myHardware.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm text-slate-200">
            No hardware assigned to you
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myHardware.map((h) => (
              <Link
                key={h.id}
                href={`/hardware/${h.id}`}
                className="group surface-card p-5 hover:border-indigo-400/50 transition-colors space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-indigo-300">
                      {h.asset_tag}
                    </span>
                    <h3 className="text-base font-semibold text-white group-hover:text-indigo-200">
                      {h.name}
                    </h3>
                    <div className="text-xs text-slate-200">
                      {h.category_name} · {h.serial_number}
                    </div>
                  </div>
                  <StatusPill status={h.lifecycle_status} showThai={true} />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-200 pt-2 border-t border-slate-800">
                  <span>Warranty: {formatThaiDate(h.warranty_expiry_date)}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-indigo-300">
                    Details <ExternalLink className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Software */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <KeyRound className="h-4 w-4 text-violet-300" />
          Assigned Software Licenses ({myLicenses.length})
        </h2>

        {myLicenses.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm text-slate-200">
            No software licenses assigned to you
          </div>
        ) : (
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0d1322] border-b border-slate-800 text-xs font-medium text-slate-200">
                  <tr>
                    <th className="px-4 py-3">Software</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Bound Hardware</th>
                    <th className="px-4 py-3">Expiry Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {myLicenses.map((lic) => (
                    <tr key={lic.id} className="hover:bg-slate-800/35">
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">
                          {lic.license_name}
                        </div>
                        <div className="text-xs text-slate-200">
                          {lic.vendor}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="sky">{lic.license_type}</Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-100">
                        {lic.hardware_asset_tag || "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-100">
                        {formatThaiDate(
                          lic.seat_expiry_date || lic.license_expiry_date
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
