export type UserRole = "ADMIN" | "USER";
export type CategoryType = "HARDWARE" | "SOFTWARE" | "OFFICE_ASSET";
export type HardwareLifecycleStatus =
  | "IN_STOCK"
  | "IN_USE"
  | "MAINTENANCE"
  | "RETIRED";
export type HardwareActionType =
  | "CREATED"
  | "STATUS_CHANGE"
  | "ASSIGNED"
  | "RETURNED"
  | "REPAIR_SENT"
  | "REPAIR_COMPLETED"
  | "RETIRED"
  | "SOFT_DELETED";
export type LicenseType = "SUBSCRIPTION" | "PERPETUAL" | "OEM" | "OPEN_SOURCE";
export type ExpiryMode = "CONTRACT_DATE" | "FIRST_ACTIVATION";
export type KeyMode = "IDENTITY_BASED" | "VOLUME_KEY" | "INDIVIDUAL_KEYS";
export type LicenseStatus = "ACTIVE" | "EXPIRED" | "REVOKED";
export type AlertTargetType =
  | "HARDWARE_WARRANTY"
  | "OFFICE_ASSET_WARRANTY"
  | "SOFTWARE_LICENSE";
export type AlertStatus = "SENT" | "FAILED";

export interface SessionUser {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  department: string;
  position: string | null;
  role: UserRole;
}

export interface UserRecord {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  department: string;
  position: string | null;
  role: UserRole;
  is_active: boolean;
  hardware_count?: number;
  license_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  type: CategoryType;
  description: string | null;
  spec_template: string[];
  created_at: string;
}

export interface HardwareAssetRecord {
  id: string;
  asset_tag: string;
  name: string;
  category_id: string;
  category_name?: string;
  category_type?: CategoryType;
  serial_number: string | null;
  specifications: Record<string, string>;
  lifecycle_status: HardwareLifecycleStatus;
  location: string;
  assigned_to_user_id: string | null;
  holder_name?: string | null;
  holder_email?: string | null;
  holder_department?: string | null;
  purchase_date: string;
  purchase_cost: string | number;
  useful_life_years?: number;
  salvage_value?: string | number;
  warranty_expiry_date: string | null;
  days_until_warranty_expiry?: number | null;
  image_url?: string | null;
  notes: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface HardwareLogRecord {
  id: string;
  hardware_id: string;
  action_type: HardwareActionType;
  previous_status: string | null;
  new_status: string | null;
  holder_user_id: string | null;
  holder_name?: string | null;
  actor_user_id: string;
  actor_name?: string | null;
  repair_vendor: string | null;
  repair_cost: string | number | null;
  notes: string | null;
  created_at: string;
}

export interface SoftwareLicenseRecord {
  id: string;
  license_name: string;
  category_id: string;
  category_name?: string;
  vendor: string;
  license_type: LicenseType;
  expiry_mode: ExpiryMode;
  key_mode: KeyMode;
  license_key: string | null;
  total_seats: number;
  assigned_seats: number;
  available_seats?: number;
  validity_days: number | null;
  purchase_cost: string | number;
  start_date: string | null;
  expiry_date: string | null;
  days_until_expiry?: number | null;
  status: LicenseStatus;
  notes: string | null;
  active_user_ids?: string[];
  active_hardware_ids?: string[];
  used_keys?: string[];
  available_keys?: string[];
  created_at: string;
  updated_at: string;
}

export interface LicenseAssignmentRecord {
  id: string;
  license_id: string;
  license_name?: string;
  vendor?: string;
  license_type?: LicenseType;
  license_key_mode?: KeyMode;
  license_expiry_date?: string | null;
  user_id: string | null;
  user_name?: string | null;
  user_email?: string | null;
  user_department?: string | null;
  hardware_id: string | null;
  hardware_asset_tag?: string | null;
  hardware_name?: string | null;
  assigned_seat_key: string | null;
  activated_at: string | null;
  seat_expiry_date: string | null;
  assigned_at: string;
  returned_at: string | null;
  is_active: boolean;
  notes: string | null;
}

export interface AlertLogRecord {
  id: string;
  target_type: AlertTargetType;
  target_id: string;
  target_name: string;
  threshold_days: 30 | 15 | 7;
  expiry_date: string;
  recipient_email: string;
  status: AlertStatus;
  is_mock: boolean;
  email_html: string | null;
  error_message: string | null;
  sent_at: string;
}

export interface DashboardSummary {
  kpis: {
    totalActiveHardware: number;
    hardwareInUse?: number;
    hardwareInStock?: number;
    hardwareInMaintain: number;
    hardwareRetired?: number;
    totalLicenseSeats: number;
    assignedLicenseSeats: number;
    availableLicenseSeats?: number;
    licenseUtilizationPct: number;
    expiringWithin30Days: number;
    expiringHardwareCount?: number;
    expiringLicenseCount?: number;
    unusedSeatsExpiringSoon: number;
    sunkCostLicenseCount: number;
    estimatedUnusedValue: number;
    totalPurchaseCost?: number;
    totalNetBookValue?: number;
    totalAccumulatedDepreciation?: number;
    hardwareNetBookValue?: number;
    officeNetBookValue?: number;
    activeLicenseContracts?: number;
    totalLicenseCost?: number;
    criticalExpiringCount?: number;
    nearestExpiryDays?: number | null;
    totalOfficeAssets?: number;
    officeAssetsInUse?: number;
    officeAssetsInStock?: number;
    officeAssetsMaintenance?: number;
  };
  licenseQuotaBreakdown: Array<{
    id: string;
    license_name: string;
    vendor: string;
    license_type: LicenseType;
    assigned_seats: number;
    available_seats: number;
    total_seats: number;
    utilization_pct: number;
  }>;
  sunkCostAlerts: Array<{
    id: string;
    license_name: string;
    vendor: string;
    total_seats: number;
    assigned_seats: number;
    unused_seats: number;
    expiry_date: string;
    days_remaining: number;
    purchase_cost: number;
    estimated_waste: number;
  }>;
  upcomingExpirations: Array<{
    id: string;
    target_type: AlertTargetType;
    name: string;
    subtitle: string;
    expiry_date: string;
    days_remaining: number;
    threshold_bucket: "7d" | "15d" | "30d";
  }>;
  hardwareStatusBreakdown: Array<{
    status: HardwareLifecycleStatus;
    count: number;
  }>;
  assetsByDepartment: Array<{
    department: string;
    hardware_count: number;
    license_count: number;
  }>;
  assetsByCategory: Array<{
    category_name: string;
    category_type: CategoryType;
    count: number;
  }>;
}

export type AssetDocumentType =
  | "BORROW_RETURN_FORM"
  | "BORROW_FORM"
  | "RETURN_FORM"
  | "OTHER";

export interface AssetDocumentLinkedAsset {
  id: string;
  asset_tag: string;
  name: string;
}

export interface AssetDocumentRecord {
  id: string;
  user_id: string;
  user_name?: string | null;
  doc_type: AssetDocumentType;
  title: string;
  file_name: string;
  storage_key: string;
  mime_type: string;
  file_size: number;
  notes: string | null;
  uploaded_by: string | null;
  uploaded_by_name?: string | null;
  linked_assets?: AssetDocumentLinkedAsset[];
  created_at: string;
}
