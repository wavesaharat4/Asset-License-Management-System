import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { calculateDepreciation } from "@/lib/depreciation";
import type {
  CategoryType,
  DashboardSummary,
  HardwareLifecycleStatus,
  LicenseType,
} from "@/types/itam";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
  const [
    hwStatsRes,
    licSummaryRes,
    licListRes,
    sunkCostRes,
    expiringHwRes,
    expiringLicRes,
    hwStatusBreakdownRes,
    hwByDeptRes,
    licByDeptRes,
    assetsByCatRes,
    depAssetsRes,
    officeStatsRes,
  ] = await Promise.all([
    query<{
      total_active: number;
      in_use: number;
      in_stock: number;
      in_maintain: number;
      in_retired: number;
      expiring_hw: number;
    }>(`
      SELECT
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE)::int AS total_active,
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE AND h.lifecycle_status = 'IN_USE')::int AS in_use,
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE AND h.lifecycle_status = 'IN_STOCK')::int AS in_stock,
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE AND h.lifecycle_status = 'MAINTENANCE')::int AS in_maintain,
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE AND h.lifecycle_status = 'RETIRED')::int AS in_retired,
        COUNT(*) FILTER (
          WHERE h.is_deleted = FALSE
            AND h.warranty_expiry_date IS NOT NULL
            AND (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) BETWEEN 0 AND 30
        )::int AS expiring_hw
      FROM hardware_assets h
      JOIN categories c ON c.id = h.category_id
      WHERE c.type = 'HARDWARE'
    `),
    query<{
      total_seats: number;
      assigned_seats: number;
      expiring_lic: number;
      active_contracts: number;
      total_license_cost: string;
    }>(`
      SELECT
        COALESCE(SUM(total_seats), 0)::int AS total_seats,
        COALESCE(SUM(assigned_seats), 0)::int AS assigned_seats,
        COUNT(*) FILTER (
          WHERE status = 'ACTIVE'
            AND expiry_date IS NOT NULL
            AND (expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) BETWEEN 0 AND 30
        )::int AS expiring_lic,
        COUNT(*)::int AS active_contracts,
        COALESCE(SUM(purchase_cost), 0)::text AS total_license_cost
      FROM software_licenses
      WHERE status = 'ACTIVE' AND is_deleted = FALSE
    `),
    query<{
      id: string;
      license_name: string;
      vendor: string;
      license_type: LicenseType;
      assigned_seats: number;
      total_seats: number;
    }>(`
      SELECT id, license_name, vendor, license_type, assigned_seats, total_seats
      FROM software_licenses
      WHERE status = 'ACTIVE' AND is_deleted = FALSE
      ORDER BY total_seats DESC, license_name ASC
    `),
    query<{
      id: string;
      license_name: string;
      vendor: string;
      total_seats: number;
      assigned_seats: number;
      unused_seats: number;
      expiry_date: string;
      days_remaining: number;
      purchase_cost: string;
    }>(`
      SELECT
        id,
        license_name,
        vendor,
        total_seats,
        assigned_seats,
        (total_seats - assigned_seats)::int AS unused_seats,
        expiry_date::text,
        (expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int AS days_remaining,
        purchase_cost
      FROM software_licenses
      WHERE status = 'ACTIVE'
        AND is_deleted = FALSE
        AND license_type = 'SUBSCRIPTION'
        AND expiry_date IS NOT NULL
        AND (expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) BETWEEN 0 AND 45
        AND (total_seats - assigned_seats) > 0
      ORDER BY (total_seats - assigned_seats) DESC
    `),
    query<{
      id: string;
      asset_tag: string;
      name: string;
      category_name: string;
      category_type: CategoryType;
      warranty_expiry_date: string;
      days_remaining: number;
    }>(`
      SELECT
        h.id,
        h.asset_tag,
        h.name,
        c.name AS category_name,
        c.type AS category_type,
        h.warranty_expiry_date::text,
        (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int AS days_remaining
      FROM hardware_assets h
      JOIN categories c ON c.id = h.category_id
      WHERE h.is_deleted = FALSE
        AND h.warranty_expiry_date IS NOT NULL
        AND (h.warranty_expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) BETWEEN 0 AND 30
      ORDER BY days_remaining ASC
    `),
    query<{
      id: string;
      license_name: string;
      vendor: string;
      expiry_date: string;
      days_remaining: number;
    }>(`
      SELECT
        id,
        license_name,
        vendor,
        expiry_date::text,
        (expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date)::int AS days_remaining
      FROM software_licenses
      WHERE status = 'ACTIVE'
        AND is_deleted = FALSE
        AND expiry_date IS NOT NULL
        AND (expiry_date - (NOW() AT TIME ZONE 'Asia/Bangkok')::date) BETWEEN 0 AND 30
      ORDER BY days_remaining ASC
    `),
    query<{ status: HardwareLifecycleStatus; count: number }>(`
      SELECT h.lifecycle_status AS status, COUNT(*)::int AS count
      FROM hardware_assets h
      JOIN categories c ON c.id = h.category_id
      WHERE c.type = 'HARDWARE' AND h.is_deleted = FALSE
      GROUP BY h.lifecycle_status
    `),
    query<{ department: string; count: number }>(`
      SELECT
        COALESCE(u.department, 'Unassigned / Stock') AS department,
        COUNT(*)::int AS count
      FROM hardware_assets h
      JOIN categories c ON c.id = h.category_id
      LEFT JOIN users u ON u.id = h.assigned_to_user_id
      WHERE h.is_deleted = FALSE AND c.type = 'HARDWARE'
      GROUP BY COALESCE(u.department, 'Unassigned / Stock')
    `),
    query<{ department: string; count: number }>(`
      SELECT
        COALESCE(u.department, 'Unassigned / Stock') AS department,
        COUNT(*)::int AS count
      FROM license_assignments la
      LEFT JOIN users u ON u.id = la.user_id
      WHERE la.is_active = TRUE
      GROUP BY COALESCE(u.department, 'Unassigned / Stock')
    `),
    query<{
      category_name: string;
      category_type: CategoryType;
      count: number;
    }>(`
      SELECT
        c.name AS category_name,
        c.type AS category_type,
        CASE
          WHEN c.type IN ('HARDWARE', 'OFFICE_ASSET') THEN (
            SELECT COUNT(*)::int FROM hardware_assets h
            WHERE h.category_id = c.id AND h.is_deleted = FALSE
          )
          ELSE (
            SELECT COUNT(*)::int FROM software_licenses sl
            WHERE sl.category_id = c.id AND sl.status = 'ACTIVE' AND sl.is_deleted = FALSE
          )
        END AS count
      FROM categories c
      WHERE c.is_deleted = FALSE
      ORDER BY count DESC, c.name ASC
    `),
    query<{
      category_type: CategoryType;
      purchase_cost: string;
      purchase_date: string;
      useful_life_years: number | null;
      salvage_value: string | null;
    }>(`
      SELECT c.type AS category_type, h.purchase_cost, h.purchase_date::text, h.useful_life_years, h.salvage_value
      FROM hardware_assets h
      JOIN categories c ON c.id = h.category_id
      WHERE h.is_deleted = FALSE
    `),
    query<{
      total_office: number;
      office_in_use: number;
      office_in_stock: number;
      office_maintain: number;
    }>(`
      SELECT
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE)::int AS total_office,
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE AND h.lifecycle_status = 'IN_USE')::int AS office_in_use,
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE AND h.lifecycle_status = 'IN_STOCK')::int AS office_in_stock,
        COUNT(*) FILTER (WHERE h.is_deleted = FALSE AND h.lifecycle_status = 'MAINTENANCE')::int AS office_maintain
      FROM hardware_assets h
      JOIN categories c ON c.id = h.category_id
      WHERE c.type = 'OFFICE_ASSET'
    `),
  ]);

  let totalPurchaseCost = 0;
  let totalNetBookValue = 0;
  let totalAccumulatedDepreciation = 0;
  let hardwareNetBookValue = 0;
  let officeNetBookValue = 0;
  for (const row of depAssetsRes.rows) {
    const dep = calculateDepreciation({
      purchaseCost: row.purchase_cost,
      purchaseDate: row.purchase_date,
      usefulLifeYears: row.useful_life_years ?? (row.category_type === "OFFICE_ASSET" ? 5 : 3),
      salvageValue: row.salvage_value ?? 1,
    });
    totalPurchaseCost += dep.purchaseCost;
    totalNetBookValue += dep.netBookValue;
    totalAccumulatedDepreciation += dep.accumulatedDepreciation;
    if (row.category_type === "OFFICE_ASSET") {
      officeNetBookValue += dep.netBookValue;
    } else {
      hardwareNetBookValue += dep.netBookValue;
    }
  }
  totalPurchaseCost = Math.round(totalPurchaseCost);
  totalNetBookValue = Math.round(totalNetBookValue);
  totalAccumulatedDepreciation = Math.round(totalAccumulatedDepreciation);
  hardwareNetBookValue = Math.round(hardwareNetBookValue);
  officeNetBookValue = Math.round(officeNetBookValue);

  const hwStats = hwStatsRes.rows[0] ?? {
    total_active: 0,
    in_use: 0,
    in_stock: 0,
    in_maintain: 0,
    in_retired: 0,
    expiring_hw: 0,
  };
  const licSum = licSummaryRes.rows[0] ?? {
    total_seats: 0,
    assigned_seats: 0,
    expiring_lic: 0,
    active_contracts: 0,
    total_license_cost: "0",
  };

  const utilizationPct =
    licSum.total_seats > 0
      ? Math.round((licSum.assigned_seats / licSum.total_seats) * 100)
      : 0;

  const licenseQuotaBreakdown = licListRes.rows.map((l) => ({
    id: l.id,
    license_name: l.license_name,
    vendor: l.vendor,
    license_type: l.license_type,
    assigned_seats: l.assigned_seats,
    available_seats: Math.max(l.total_seats - l.assigned_seats, 0),
    total_seats: l.total_seats,
    utilization_pct:
      l.total_seats > 0
        ? Math.round((l.assigned_seats / l.total_seats) * 100)
        : 0,
  }));

  const sunkCostAlerts = sunkCostRes.rows.map((s) => {
    const cost = Number(s.purchase_cost) || 0;
    const waste =
      s.total_seats > 0 ? Math.round((cost / s.total_seats) * s.unused_seats) : 0;
    return {
      id: s.id,
      license_name: s.license_name,
      vendor: s.vendor,
      total_seats: s.total_seats,
      assigned_seats: s.assigned_seats,
      unused_seats: s.unused_seats,
      expiry_date: s.expiry_date,
      days_remaining: s.days_remaining,
      purchase_cost: cost,
      estimated_waste: waste,
    };
  });

  const unusedSeatsExpiringSoon = sunkCostAlerts.reduce(
    (acc, cur) => acc + cur.unused_seats,
    0
  );
  const estimatedUnusedValue = sunkCostAlerts.reduce(
    (acc, cur) => acc + cur.estimated_waste,
    0
  );

  const upcomingExpirations = [
    ...expiringHwRes.rows.map((h) => {
      const isOffice = h.category_type === "OFFICE_ASSET";
      return {
        id: h.id,
        target_type: (isOffice
          ? "OFFICE_ASSET_WARRANTY"
          : "HARDWARE_WARRANTY") as
          | "HARDWARE_WARRANTY"
          | "OFFICE_ASSET_WARRANTY",
        name: `${h.asset_tag} - ${h.name}`,
        subtitle: `${isOffice ? "Office Asset Warranty" : "Hardware Warranty"} · ${h.category_name}`,
        expiry_date: h.warranty_expiry_date,
        days_remaining: h.days_remaining,
        threshold_bucket: (h.days_remaining <= 7
          ? "7d"
          : h.days_remaining <= 15
            ? "15d"
            : "30d") as "7d" | "15d" | "30d",
      };
    }),
    ...expiringLicRes.rows.map((l) => ({
      id: l.id,
      target_type: "SOFTWARE_LICENSE" as const,
      name: l.license_name,
      subtitle: `Software License · ${l.vendor}`,
      expiry_date: l.expiry_date,
      days_remaining: l.days_remaining,
      threshold_bucket: (l.days_remaining <= 7
        ? "7d"
        : l.days_remaining <= 15
          ? "15d"
          : "30d") as "7d" | "15d" | "30d",
    })),
  ].sort((a, b) => a.days_remaining - b.days_remaining);

  const statusOrder: HardwareLifecycleStatus[] = [
    "IN_USE",
    "IN_STOCK",
    "MAINTENANCE",
    "RETIRED",
  ];
  const statusCountMap = new Map<HardwareLifecycleStatus, number>(
    hwStatusBreakdownRes.rows.map((r) => [r.status, r.count])
  );
  const hardwareStatusBreakdown = statusOrder.map((status) => ({
    status,
    count: statusCountMap.get(status) ?? 0,
  }));

  const deptMap = new Map<
    string,
    { hardware_count: number; license_count: number }
  >();
  for (const row of hwByDeptRes.rows) {
    const cur = deptMap.get(row.department) ?? {
      hardware_count: 0,
      license_count: 0,
    };
    cur.hardware_count += row.count;
    deptMap.set(row.department, cur);
  }
  for (const row of licByDeptRes.rows) {
    const cur = deptMap.get(row.department) ?? {
      hardware_count: 0,
      license_count: 0,
    };
    cur.license_count += row.count;
    deptMap.set(row.department, cur);
  }
  const assetsByDepartment = Array.from(deptMap.entries())
    .map(([department, counts]) => ({
      department,
      hardware_count: counts.hardware_count,
      license_count: counts.license_count,
    }))
    .sort(
      (a, b) =>
        b.hardware_count +
        b.license_count -
        (a.hardware_count + a.license_count)
    );

  const officeStats = officeStatsRes.rows[0] ?? {
    total_office: 0,
    office_in_use: 0,
    office_in_stock: 0,
    office_maintain: 0,
  };

  const criticalExpiringCount = upcomingExpirations.filter(
    (item) => item.days_remaining <= 7
  ).length;
  const nearestExpiryDays =
    upcomingExpirations.length > 0
      ? upcomingExpirations[0].days_remaining
      : null;

  const summary: DashboardSummary = {
    kpis: {
      totalActiveHardware: hwStats.total_active,
      hardwareInUse: hwStats.in_use,
      hardwareInStock: hwStats.in_stock,
      hardwareInMaintain: hwStats.in_maintain,
      hardwareRetired: hwStats.in_retired,
      totalLicenseSeats: licSum.total_seats,
      assignedLicenseSeats: licSum.assigned_seats,
      availableLicenseSeats: Math.max(licSum.total_seats - licSum.assigned_seats, 0),
      licenseUtilizationPct: utilizationPct,
      expiringWithin30Days: upcomingExpirations.length,
      expiringHardwareCount: hwStats.expiring_hw,
      expiringLicenseCount: licSum.expiring_lic,
      criticalExpiringCount,
      nearestExpiryDays,
      unusedSeatsExpiringSoon,
      sunkCostLicenseCount: sunkCostAlerts.length,
      estimatedUnusedValue,
      totalPurchaseCost,
      totalNetBookValue,
      totalAccumulatedDepreciation,
      hardwareNetBookValue,
      officeNetBookValue,
      activeLicenseContracts: licSum.active_contracts,
      totalLicenseCost: Math.round(Number(licSum.total_license_cost) || 0),
      totalOfficeAssets: officeStats.total_office,
      officeAssetsInUse: officeStats.office_in_use,
      officeAssetsInStock: officeStats.office_in_stock,
      officeAssetsMaintenance: officeStats.office_maintain,
    },
    licenseQuotaBreakdown,
    sunkCostAlerts,
    upcomingExpirations,
    hardwareStatusBreakdown,
    assetsByDepartment,
    assetsByCategory: assetsByCatRes.rows,
  };

  return NextResponse.json(summary);
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลแดชบอร์ดได้ กรุณาตรวจสอบการเชื่อมต่อฐานข้อมูล" },
      { status: 500 }
    );
  }
}
