import Link from "next/link";
import { redirect } from "next/navigation";
import { HardDrive, KeyRound, ExternalLink } from "lucide-react";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatThaiDate } from "@/lib/utils";
import { StatusPill } from "@/components/ui/StatusPill";
import { Badge } from "@/components/ui/Badge";
import {
  MyLicensesTable,
  type MyLicenseRow,
} from "@/components/my-assets/MyLicensesTable";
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
  const myLicenses: MyLicenseRow[] = licRes.rows.map((lic) => ({
    id: lic.id,
    license_name: lic.license_name,
    vendor: lic.vendor,
    license_type: lic.license_type,
    hardware_asset_tag: lic.hardware_asset_tag ?? null,
    seat_expiry_date: lic.seat_expiry_date ? String(lic.seat_expiry_date) : null,
    license_expiry_date: lic.license_expiry_date
      ? String(lic.license_expiry_date)
      : null,
  }));

  return (
    <div className="space-y-6">
      <div className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">My Assets</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {session.full_name} · {session.employee_code} ·{" "}
            {session.department}
          </p>
        </div>
        <Badge variant="emerald">Read-Only (อ่านอย่างเดียว)</Badge>
      </div>

      {/* Hardware */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <HardDrive className="h-4 w-4 text-sky-600" />
          Assigned Hardware ({myHardware.length})
        </h2>

        {myHardware.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm text-slate-600">
            No hardware assigned to you
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myHardware.map((h) => (
              <Link
                key={h.id}
                href={`/hardware/${h.id}`}
                className="group surface-card p-5 hover:bg-white/80 hover:border-white transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-sky-700">
                      {h.asset_tag}
                    </span>
                    <h3 className="text-base font-semibold text-slate-900 group-hover:underline transition-colors">
                      {h.name}
                    </h3>
                    <div className="text-xs text-slate-600">
                      {h.category_name} · {h.serial_number}
                    </div>
                  </div>
                  <StatusPill status={h.lifecycle_status} showThai={true} />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-white/75">
                  <span>Warranty: {formatThaiDate(h.warranty_expiry_date)}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-900">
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
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <KeyRound className="h-4 w-4 text-teal-600" />
          Assigned Software Licenses ({myLicenses.length})
        </h2>

        {myLicenses.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm text-slate-600">
            No software licenses assigned to you
          </div>
        ) : (
          <MyLicensesTable licenses={myLicenses} />
        )}
      </section>
    </div>
  );
}
