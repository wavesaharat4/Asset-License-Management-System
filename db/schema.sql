-- ============================================================================
-- BMSP ITAM — Initial Database Schema (PostgreSQL / Supabase)
-- Clean create-only schema with all 9 tables, indexes, and default categories.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users (ผู้ใช้งานและพนักงาน)
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code   VARCHAR(30) NOT NULL,
  full_name       VARCHAR(150) NOT NULL,
  email           VARCHAR(150) NOT NULL,
  password_hash   TEXT NOT NULL,
  department      VARCHAR(100) NOT NULL,
  position        VARCHAR(100),
  role            VARCHAR(20) NOT NULL DEFAULT 'USER' CHECK (role IN ('ADMIN', 'USER')),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  is_deleted      BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_employee_code_active
  ON users(employee_code) WHERE is_deleted = FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_active
  ON users(email) WHERE is_deleted = FALSE;

-- 2. categories (หมวดหมู่ทรัพย์สิน พร้อมเทมเพลต JSONB)
CREATE TABLE IF NOT EXISTS categories (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(100) NOT NULL,
  type            VARCHAR(20) NOT NULL CHECK (type IN ('HARDWARE', 'SOFTWARE', 'OFFICE_ASSET')),
  description     TEXT,
  spec_template   JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_deleted      BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_name_active
  ON categories(name) WHERE is_deleted = FALSE;

-- 3. hardware_assets (ทะเบียนทรัพย์สินฮาร์ดแวร์และครุภัณฑ์สำนักงาน - ใช้ UUID ใน QR URL และ JSONB เก็บสเปก)
CREATE TABLE IF NOT EXISTS hardware_assets (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag             VARCHAR(50) NOT NULL UNIQUE,
  name                  VARCHAR(150) NOT NULL,
  category_id           UUID NOT NULL REFERENCES categories(id),
  serial_number         VARCHAR(100),
  specifications        JSONB NOT NULL DEFAULT '{}'::jsonb,
  lifecycle_status      VARCHAR(20) NOT NULL DEFAULT 'IN_STOCK'
                        CHECK (lifecycle_status IN ('IN_STOCK', 'IN_USE', 'MAINTENANCE', 'RETIRED')),
  location              VARCHAR(150) NOT NULL,
  assigned_to_user_id   UUID REFERENCES users(id) ON DELETE SET NULL,
  purchase_date         DATE NOT NULL,
  purchase_cost         NUMERIC(12, 2) NOT NULL DEFAULT 0,
  useful_life_years     INTEGER NOT NULL DEFAULT 3 CHECK (useful_life_years >= 1),
  salvage_value         NUMERIC(12, 2) NOT NULL DEFAULT 1 CHECK (salvage_value >= 0),
  warranty_expiry_date  DATE,
  image_url             TEXT,
  notes                 TEXT,
  is_deleted            BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at            TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hardware_status_deleted ON hardware_assets(lifecycle_status, is_deleted);
CREATE INDEX IF NOT EXISTS idx_hardware_warranty ON hardware_assets(warranty_expiry_date);
CREATE INDEX IF NOT EXISTS idx_hardware_holder ON hardware_assets(assigned_to_user_id);
CREATE INDEX IF NOT EXISTS idx_hardware_specs_gin ON hardware_assets USING GIN (specifications);
CREATE UNIQUE INDEX IF NOT EXISTS uq_hardware_serial_number_not_null
  ON hardware_assets(serial_number)
  WHERE serial_number IS NOT NULL AND serial_number <> '';

-- 4. hardware_logs (ประวัติการถือครอง การเปลี่ยนสถานะ และการส่งซ่อมบำรุง)
CREATE TABLE IF NOT EXISTS hardware_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hardware_id     UUID NOT NULL REFERENCES hardware_assets(id) ON DELETE CASCADE,
  action_type     VARCHAR(30) NOT NULL
                  CHECK (action_type IN ('CREATED', 'STATUS_CHANGE', 'ASSIGNED', 'RETURNED', 'REPAIR_SENT', 'REPAIR_COMPLETED', 'RETIRED', 'SOFT_DELETED')),
  previous_status VARCHAR(20),
  new_status      VARCHAR(20),
  holder_user_id  UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_user_id   UUID NOT NULL REFERENCES users(id),
  repair_vendor   VARCHAR(150),
  repair_cost     NUMERIC(12, 2),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hardware_logs_hw ON hardware_logs(hardware_id, created_at DESC);

-- 5. software_licenses (ทะเบียนสิทธิ์การใช้งานซอฟต์แวร์ 4 ประเภท)
CREATE TABLE IF NOT EXISTS software_licenses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  license_name    VARCHAR(150) NOT NULL,
  category_id     UUID NOT NULL REFERENCES categories(id),
  vendor          VARCHAR(100) NOT NULL,
  license_type    VARCHAR(20) NOT NULL CHECK (license_type IN ('SUBSCRIPTION', 'PERPETUAL', 'OEM', 'OPEN_SOURCE')),
  expiry_mode     VARCHAR(25) NOT NULL DEFAULT 'CONTRACT_DATE' CHECK (expiry_mode IN ('CONTRACT_DATE', 'FIRST_ACTIVATION')),
  key_mode        VARCHAR(25) NOT NULL DEFAULT 'IDENTITY_BASED' CHECK (key_mode IN ('IDENTITY_BASED', 'VOLUME_KEY', 'INDIVIDUAL_KEYS')),
  license_key     TEXT,
  total_seats     INTEGER NOT NULL CHECK (total_seats >= 0),
  assigned_seats  INTEGER NOT NULL DEFAULT 0 CHECK (assigned_seats >= 0 AND assigned_seats <= total_seats),
  validity_days   INTEGER,
  purchase_cost   NUMERIC(12, 2) NOT NULL DEFAULT 0,
  start_date      DATE,
  expiry_date     DATE,
  status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
  notes           TEXT,
  is_deleted      BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_licenses_expiry_status ON software_licenses(expiry_date, status);
CREATE INDEX IF NOT EXISTS idx_licenses_type ON software_licenses(license_type);

-- 6. license_assignments (ประวัติการเบิก-คืนสิทธิ์ Check-out / Check-in)
CREATE TABLE IF NOT EXISTS license_assignments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  license_id        UUID NOT NULL REFERENCES software_licenses(id) ON DELETE CASCADE,
  user_id           UUID REFERENCES users(id) ON DELETE SET NULL,
  hardware_id       UUID REFERENCES hardware_assets(id) ON DELETE SET NULL,
  assigned_seat_key TEXT,
  activated_at      TIMESTAMPTZ,
  seat_expiry_date  DATE,
  assigned_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  returned_at       TIMESTAMPTZ,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  notes             TEXT
);

CREATE INDEX IF NOT EXISTS idx_license_assign_active ON license_assignments(license_id, is_active);
CREATE INDEX IF NOT EXISTS idx_license_assign_user ON license_assignments(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_license_assign_hw ON license_assignments(hardware_id, is_active);
CREATE UNIQUE INDEX IF NOT EXISTS uq_license_assign_active_hw
  ON license_assignments(license_id, hardware_id)
  WHERE is_active = TRUE AND hardware_id IS NOT NULL;

-- 7. alert_logs (ประวัติการส่งอีเมลแจ้งเตือนวันหมดอายุอัตโนมัติ ป้องกันส่งซ้ำ)
CREATE TABLE IF NOT EXISTS alert_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type     VARCHAR(30) NOT NULL CHECK (target_type IN ('HARDWARE_WARRANTY', 'OFFICE_ASSET_WARRANTY', 'SOFTWARE_LICENSE')),
  target_id       UUID NOT NULL,
  target_name     VARCHAR(150) NOT NULL,
  threshold_days  INTEGER NOT NULL CHECK (threshold_days IN (30, 15, 7)),
  expiry_date     DATE NOT NULL,
  recipient_email TEXT NOT NULL,
  status          VARCHAR(20) NOT NULL CHECK (status IN ('SENT', 'FAILED')),
  is_mock         BOOLEAN NOT NULL DEFAULT FALSE,
  email_html      TEXT,
  error_message   TEXT,
  sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (target_type, target_id, threshold_days, expiry_date)
);

CREATE INDEX IF NOT EXISTS idx_alert_logs_sent ON alert_logs(sent_at DESC);

-- 8. asset_documents (เอกสารใบยืม-คืนที่เซ็นแล้ว และไฟล์แนบ PDF/รูปภาพประจำพนักงาน)
CREATE TABLE IF NOT EXISTS asset_documents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_type        VARCHAR(30) NOT NULL DEFAULT 'BORROW_FORM'
                  CHECK (doc_type IN ('BORROW_RETURN_FORM', 'BORROW_FORM', 'RETURN_FORM', 'OTHER')),
  title           VARCHAR(200) NOT NULL,
  file_name       VARCHAR(255) NOT NULL,
  storage_key     VARCHAR(255) NOT NULL,
  mime_type       VARCHAR(100) NOT NULL,
  file_size       INTEGER NOT NULL,
  notes           TEXT,
  uploaded_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  is_deleted      BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_asset_documents_user ON asset_documents(user_id, created_at DESC);

-- 9. system_settings (การตั้งค่าระบบ เช่น อีเมลผู้รับแจ้งเตือนหลัก)
CREATE TABLE IF NOT EXISTS system_settings (
  key             VARCHAR(100) PRIMARY KEY,
  value           TEXT NOT NULL,
  updated_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Default Office Asset categories
INSERT INTO categories (name, type, description, spec_template)
SELECT v.name, v.type, v.description, v.spec_template
FROM (
  VALUES
    ('Office Desk', 'OFFICE_ASSET', 'โต๊ะทำงานและโต๊ะประชุม', '["Dimensions","Material","Color","Brand"]'::jsonb),
    ('Storage Cabinet', 'OFFICE_ASSET', 'ตู้เก็บเอกสาร ตู้เหล็ก และล็อกเกอร์', '["Dimensions","Compartments","Material","Color"]'::jsonb),
    ('Office Chair', 'OFFICE_ASSET', 'เก้าอี้สำนักงานและเก้าอี้ประชุม', '["Material","Color","Brand","Ergonomic"]'::jsonb)
) AS v(name, type, description, spec_template)
WHERE NOT EXISTS (
  SELECT 1 FROM categories c WHERE c.name = v.name AND c.is_deleted = FALSE
);
