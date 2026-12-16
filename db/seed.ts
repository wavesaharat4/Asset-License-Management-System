import path from "node:path";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { Pool } from "pg";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

function bangkokDateOffset(days: number): string {
  const now = new Date();
  const bkkStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [y, m, d] = bkkStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Error: DATABASE_URL environment variable is not set.");
    process.exit(1);
  }

  const useSsl =
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("sslmode=require");
  const pool = new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const adminHash = await bcrypt.hash("Admin@1234", 10);
    const userHash = await bcrypt.hash("User@1234", 10);

    // 1. Seed 6 Users
    const usersSeed = [
      {
        employee_code: "BMSP-001",
        full_name: "กิตติพงศ์ วัฒนากูล (IT Director)",
        email: "admin@bmsp.co.th",
        password_hash: adminHash,
        department: "System Admin",
        position: "Head of IT Infrastructure",
        role: "ADMIN",
      },
      {
        employee_code: "BMSP-002",
        full_name: "ณัฐพล ศรีสวัสดิ์ (IT Admin)",
        email: "itadmin@bmsp.co.th",
        password_hash: adminHash,
        department: "System Admin",
        position: "Senior IT Asset Administrator",
        role: "ADMIN",
      },
      {
        employee_code: "BMSP-003",
        full_name: "สมชาย รักปลอดภัย (SOC Analyst)",
        email: "somchai@bmsp.co.th",
        password_hash: userHash,
        department: "SOC",
        position: "SOC Tier-2 Analyst",
        role: "USER",
      },
      {
        employee_code: "BMSP-004",
        full_name: "วิภาดา เครือข่ายดี (Network Eng)",
        email: "wipada@bmsp.co.th",
        password_hash: userHash,
        department: "Network Engineering",
        position: "Senior Network Engineer",
        role: "USER",
      },
      {
        employee_code: "BMSP-005",
        full_name: "ธนากร ระบบมั่นคง (SysAdmin)",
        email: "thanakorn@bmsp.co.th",
        password_hash: userHash,
        department: "System Admin",
        position: "Cloud & Virtualization Engineer",
        role: "USER",
      },
      {
        employee_code: "BMSP-006",
        full_name: "อรุณี บริหารกิจ (Management)",
        email: "arunee@bmsp.co.th",
        password_hash: userHash,
        department: "Management",
        position: "Operations Manager",
        role: "USER",
      },
    ];

    const userMap = new Map<string, string>();
    for (const u of usersSeed) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (employee_code, full_name, email, password_hash, department, position, role, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
         ON CONFLICT (email) DO UPDATE SET
           employee_code = EXCLUDED.employee_code,
           full_name = EXCLUDED.full_name,
           department = EXCLUDED.department,
           position = EXCLUDED.position,
           role = EXCLUDED.role,
           updated_at = NOW()
         RETURNING id`,
        [u.employee_code, u.full_name, u.email, u.password_hash, u.department, u.position, u.role]
      );
      userMap.set(u.email, res.rows[0].id);
    }

    const adminId = userMap.get("admin@bmsp.co.th")!;
    const itAdminId = userMap.get("itadmin@bmsp.co.th")!;
    const somchaiId = userMap.get("somchai@bmsp.co.th")!;
    const wipadaId = userMap.get("wipada@bmsp.co.th")!;
    const thanakornId = userMap.get("thanakorn@bmsp.co.th")!;
    const aruneeId = userMap.get("arunee@bmsp.co.th")!;

    // 2. Seed 6 Categories (3 HARDWARE + 3 SOFTWARE)
    const categoriesSeed = [
      {
        name: "Laptop",
        type: "HARDWARE",
        description: "Business & Engineering Laptops / Workstations",
        spec_template: ["CPU", "RAM", "Storage", "Display", "OS"],
      },
      {
        name: "Server",
        type: "HARDWARE",
        description: "Data Center Rack & Hypervisor Servers",
        spec_template: ["CPU", "RAM", "Storage", "RAID", "iDRAC_IP"],
      },
      {
        name: "Firewall & Network",
        type: "HARDWARE",
        description: "Next-Gen Firewalls, Core Switches & Access Points",
        spec_template: ["Throughput", "Ports", "Firmware", "Mgmt_IP", "HA_Mode"],
      },
      {
        name: "Cybersecurity (EDR/SIEM)",
        type: "SOFTWARE",
        description: "Endpoint Detection & Response, SIEM, Zero Trust Tools",
        spec_template: [],
      },
      {
        name: "Productivity & Cloud",
        type: "SOFTWARE",
        description: "Office Suites, Collaboration, Creative & Cloud SaaS",
        spec_template: [],
      },
      {
        name: "Operating System",
        type: "SOFTWARE",
        description: "Desktop & Server OS Licenses (OEM / Volume / Hypervisor)",
        spec_template: [],
      },
      {
        name: "Office Desk",
        type: "OFFICE_ASSET",
        description: "โต๊ะทำงานและโต๊ะประชุม",
        spec_template: ["Dimensions", "Material", "Color", "Brand"],
      },
      {
        name: "Storage Cabinet",
        type: "OFFICE_ASSET",
        description: "ตู้เก็บเอกสาร ตู้เหล็ก และล็อกเกอร์",
        spec_template: ["Dimensions", "Compartments", "Material", "Color"],
      },
      {
        name: "Office Chair",
        type: "OFFICE_ASSET",
        description: "เก้าอี้สำนักงานและเก้าอี้ประชุม",
        spec_template: ["Material", "Color", "Brand", "Ergonomic"],
      },
    ];

    const categoryMap = new Map<string, string>();
    for (const c of categoriesSeed) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO categories (name, type, description, spec_template)
         VALUES ($1, $2, $3, $4::jsonb)
         ON CONFLICT (name) DO UPDATE SET
           type = EXCLUDED.type,
           description = EXCLUDED.description,
           spec_template = EXCLUDED.spec_template
         RETURNING id`,
        [c.name, c.type, c.description, JSON.stringify(c.spec_template)]
      );
      categoryMap.set(c.name, res.rows[0].id);
    }

    // 3. Seed 10 Hardware Assets covering all 4 main statuses + exact 7, 15, 30 days warranty expiries
    const hardwareSeed = [
      {
        asset_tag: "BMSP-NB-001",
        name: "Lenovo ThinkPad T14 Gen 4 (SOC)",
        category: "Laptop",
        serial_number: "SN-LNV-T14-2024-001",
        specifications: { CPU: "Intel Core i7-1365U", RAM: "32GB DDR5", Storage: "1TB NVMe", Display: "14\" FHD IPS", OS: "Windows 11 Pro" },
        lifecycle_status: "IN_USE",
        location: "Bangkok HQ - Floor 12 (SOC Room)",
        assigned_to_user_id: somchaiId,
        purchase_date: bangkokDateOffset(-358),
        purchase_cost: 52900,
        warranty_expiry_date: bangkokDateOffset(7),
        image_url: "/api/hardware/image/laptop-thinkpad.jpg",
        notes: "เครื่องหลักสำหรับทีม SOC Monitoring — ประกันใกล้หมดใน 7 วัน",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-NB-002",
        name: "Dell Latitude 7440 Ultralight",
        category: "Laptop",
        serial_number: "SN-DLL-7440-2024-002",
        specifications: { CPU: "Intel Core i7-1365U", RAM: "16GB LPDDR5", Storage: "512GB NVMe", Display: "14\" Anti-Glare", OS: "Windows 11 Pro" },
        lifecycle_status: "IN_USE",
        location: "Bangkok HQ - Floor 10 (Network Zone)",
        assigned_to_user_id: wipadaId,
        purchase_date: bangkokDateOffset(-350),
        purchase_cost: 48500,
        warranty_expiry_date: bangkokDateOffset(15),
        image_url: "/api/hardware/image/laptop-thinkpad.jpg",
        notes: "ใช้ปฏิบัติงานวิศวกรเครือข่าย — ประกันเหลือ 15 วัน",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-SRV-001",
        name: "Dell PowerEdge R750 Hypervisor Node 01",
        category: "Server",
        serial_number: "SN-PE-R750-DC-001",
        specifications: { CPU: "Dual Xeon Gold 6330 (56C)", RAM: "256GB ECC", Storage: "8x 1.92TB NVMe", RAID: "PERC H755 RAID-10", iDRAC_IP: "10.10.99.11" },
        lifecycle_status: "IN_USE",
        location: "IDC Bangna - Rack B04",
        assigned_to_user_id: thanakornId,
        purchase_date: bangkokDateOffset(-700),
        purchase_cost: 420000,
        warranty_expiry_date: bangkokDateOffset(30),
        image_url: "/api/hardware/image/server-rack.jpg",
        notes: "Production VMware ESXi Host — ประกัน ProSupport Plus ครบกำหนดใน 30 วัน",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-FW-001",
        name: "Fortinet FortiGate 100F Primary",
        category: "Firewall & Network",
        serial_number: "FG100FTK23009811",
        specifications: { Throughput: "20 Gbps Firewall / 1.6 Gbps Threat", Ports: "18x GE RJ45, 4x 10G SFP+", Firmware: "FortiOS 7.4.4", Mgmt_IP: "10.10.0.1", HA_Mode: "Active-Passive" },
        lifecycle_status: "IN_USE",
        location: "IDC Bangna - Core Rack A01",
        assigned_to_user_id: wipadaId,
        purchase_date: bangkokDateOffset(-340),
        purchase_cost: 165000,
        warranty_expiry_date: bangkokDateOffset(180),
        image_url: "/api/hardware/image/firewall-appliance.jpg",
        notes: "Gateway Firewall หลักของบริษัท",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-NB-003",
        name: "Apple MacBook Pro 14 M3 Pro",
        category: "Laptop",
        serial_number: "SN-APL-MBP14-003",
        specifications: { CPU: "Apple M3 Pro 11-Core", RAM: "18GB Unified", Storage: "512GB SSD", Display: "14.2\" Liquid Retina XDR", OS: "macOS Sequoia" },
        lifecycle_status: "IN_USE",
        location: "Bangkok HQ - Floor 14 (Executive)",
        assigned_to_user_id: aruneeId,
        purchase_date: bangkokDateOffset(-200),
        purchase_cost: 79900,
        warranty_expiry_date: bangkokDateOffset(165),
        image_url: "/api/hardware/image/laptop-macbook.jpg",
        notes: "เครื่องผู้บริหารฝ่ายปฏิบัติการ",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-NB-004",
        name: "Lenovo ThinkPad X1 Carbon Gen 12 (Spare)",
        category: "Laptop",
        serial_number: "SN-LNV-X1C12-004",
        specifications: { CPU: "Intel Core Ultra 7 155U", RAM: "32GB LPDDR5x", Storage: "1TB NVMe", Display: "14\" 2.8K OLED", OS: "Windows 11 Pro" },
        lifecycle_status: "IN_STOCK",
        location: "Bangkok HQ - IT Asset Vault",
        assigned_to_user_id: null,
        purchase_date: bangkokDateOffset(-14),
        purchase_cost: 64500,
        warranty_expiry_date: bangkokDateOffset(1080),
        image_url: "/api/hardware/image/laptop-thinkpad.jpg",
        notes: "รับเข้าคลังพร้อมเบิกจ่ายให้พนักงานใหม่",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-SW-002",
        name: "Cisco Catalyst 9300-48P Switch",
        category: "Firewall & Network",
        serial_number: "FCW2714L099",
        specifications: { Throughput: "208 Gbps Stacking", Ports: "48x PoE+ 1G + 4x 10G Uplink", Firmware: "IOS-XE 17.9.4", Mgmt_IP: "10.10.1.254", HA_Mode: "StackWise-480" },
        lifecycle_status: "MAINTENANCE",
        location: "Vendor Service Center (Metro Systems)",
        assigned_to_user_id: wipadaId,
        purchase_date: bangkokDateOffset(-600),
        purchase_cost: 198000,
        warranty_expiry_date: bangkokDateOffset(495),
        image_url: "/api/hardware/image/network-switch.jpg",
        notes: "ส่งซ่อมโมดูล Power Supply PoE กับศูนย์บริการ",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-SRV-002",
        name: "HPE ProLiant DL380 Gen11 (Staging)",
        category: "Server",
        serial_number: "SN-HPE-STG-2026-008",
        specifications: { CPU: "2x Xeon Silver 4416+", RAM: "512GB DDR5", Storage: "12x 3.84TB SAS SSD", RAID: "MR416i-a", iDRAC_IP: "10.10.99.22" },
        lifecycle_status: "IN_STOCK",
        location: "Bangkok HQ - Server Staging Room",
        assigned_to_user_id: null,
        purchase_date: bangkokDateOffset(0),
        purchase_cost: 510000,
        warranty_expiry_date: bangkokDateOffset(1095),
        image_url: "/api/hardware/image/server-rack.jpg",
        notes: "เตรียมติดตั้งขยายคลัสเตอร์ SIEM",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-NB-005",
        name: "HP EliteBook 840 G6 (Legacy)",
        category: "Laptop",
        serial_number: "SN-HP-840G6-2019-009",
        specifications: { CPU: "Intel Core i5-8365U", RAM: "16GB DDR4", Storage: "256GB SSD", Display: "14\" FHD", OS: "Windows 10 Pro" },
        lifecycle_status: "RETIRED",
        location: "Bangkok HQ - Disposal Storage",
        assigned_to_user_id: null,
        purchase_date: bangkokDateOffset(-1825),
        purchase_cost: 36000,
        warranty_expiry_date: bangkokDateOffset(-730),
        image_url: "/api/hardware/image/laptop-thinkpad.jpg",
        notes: "ปลดระวางตามรอบอายุการใช้งาน 5 ปี",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-FW-999",
        name: "Juniper SRX300 (Decommissioned)",
        category: "Firewall & Network",
        serial_number: "SN-JNP-SRX300-OLD",
        specifications: { Throughput: "1 Gbps", Ports: "6x GE + 2x SFP", Firmware: "Junos 20.4", Mgmt_IP: "Decommissioned", HA_Mode: "Standalone" },
        lifecycle_status: "RETIRED",
        location: "Archived / Disposed",
        assigned_to_user_id: null,
        purchase_date: bangkokDateOffset(-2100),
        purchase_cost: 29000,
        warranty_expiry_date: bangkokDateOffset(-1000),
        image_url: "/api/hardware/image/firewall-appliance.jpg",
        notes: "จำหน่ายซากแล้ว (Soft Deleted record)",
        is_deleted: true,
      },
      // Office Assets & Furniture
      {
        asset_tag: "BMSP-DSK-001",
        name: "Nordic Oak Work Desk 140cm",
        category: "Office Desk",
        serial_number: null as string | null,
        specifications: { Dimensions: "140 × 70 × 75 cm", Material: "Oak Veneer / Steel", Color: "Natural Oak / White", Brand: "Modernform" },
        lifecycle_status: "IN_USE",
        location: "Bangkok HQ - Floor 12 (SOC Room)",
        assigned_to_user_id: somchaiId,
        purchase_date: bangkokDateOffset(-240),
        purchase_cost: 12900,
        warranty_expiry_date: bangkokDateOffset(490),
        image_url: "/api/hardware/image/office-desk.jpg",
        notes: "โต๊ะทำงานประจำตำแหน่ง SOC",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-DSK-002",
        name: "Electric Standing Desk 160cm",
        category: "Office Desk",
        serial_number: "SN-DSK-ELC-2025-02",
        specifications: { Dimensions: "160 × 80 × 72-120 cm", Material: "Oak / Powder-Coated Steel", Color: "Light Oak / White", Brand: "ErgoTrend" },
        lifecycle_status: "IN_USE",
        location: "Bangkok HQ - Floor 14 (Executive)",
        assigned_to_user_id: aruneeId,
        purchase_date: bangkokDateOffset(-120),
        purchase_cost: 21500,
        warranty_expiry_date: bangkokDateOffset(610),
        image_url: "/api/hardware/image/office-desk.jpg",
        notes: "โต๊ะปรับระดับไฟฟ้าพร้อมรางเก็บสาย",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-CHR-001",
        name: "Ergonomic Mesh Office Chair Pro",
        category: "Office Chair",
        serial_number: null as string | null,
        specifications: { Material: "Breathable Mesh / Aluminum", Color: "Light Gray / Charcoal", Brand: "Steelcase", Ergonomic: "Lumbar + 4D Armrest" },
        lifecycle_status: "IN_USE",
        location: "Bangkok HQ - Floor 10 (Network Zone)",
        assigned_to_user_id: wipadaId,
        purchase_date: bangkokDateOffset(-180),
        purchase_cost: 18500,
        warranty_expiry_date: bangkokDateOffset(915),
        image_url: "/api/hardware/image/office-chair.jpg",
        notes: "เก้าอี้เพื่อสุขภาพสำหรับวิศวกรเครือข่าย",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-CHR-002",
        name: "Ergonomic Mesh Office Chair (Spare)",
        category: "Office Chair",
        serial_number: null as string | null,
        specifications: { Material: "Breathable Mesh / Aluminum", Color: "Light Gray / Charcoal", Brand: "Steelcase", Ergonomic: "Lumbar Support" },
        lifecycle_status: "IN_STOCK",
        location: "Bangkok HQ - Floor 10 Storage",
        assigned_to_user_id: null,
        purchase_date: bangkokDateOffset(-30),
        purchase_cost: 16900,
        warranty_expiry_date: bangkokDateOffset(1065),
        image_url: "/api/hardware/image/office-chair.jpg",
        notes: "เก้าอี้สำรองพร้อมจัดสรรให้พนักงานใหม่",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-CAB-001",
        name: "2-Door Steel Storage Cabinet",
        category: "Storage Cabinet",
        serial_number: null as string | null,
        specifications: { Dimensions: "90 × 45 × 180 cm", Compartments: "4 Adjustable Shelves", Material: "Powder-Coated Steel", Color: "Matte White" },
        lifecycle_status: "IN_USE",
        location: "Bangkok HQ - Floor 12 (Server & Docs)",
        assigned_to_user_id: thanakornId,
        purchase_date: bangkokDateOffset(-300),
        purchase_cost: 9800,
        warranty_expiry_date: bangkokDateOffset(430),
        image_url: "/api/hardware/image/storage-cabinet.jpg",
        notes: "ตู้เก็บเอกสารสัญญาและอุปกรณ์ต่อพ่วง",
        is_deleted: false,
      },
      {
        asset_tag: "BMSP-CAB-002",
        name: "Lockable File Cabinet (3-Tier)",
        category: "Storage Cabinet",
        serial_number: null as string | null,
        specifications: { Dimensions: "90 × 45 × 120 cm", Compartments: "3 Lockable Drawers", Material: "Cold-Rolled Steel", Color: "Warm Gray" },
        lifecycle_status: "MAINTENANCE",
        location: "Bangkok HQ - Facility Workshop",
        assigned_to_user_id: null,
        purchase_date: bangkokDateOffset(-500),
        purchase_cost: 7500,
        warranty_expiry_date: bangkokDateOffset(20),
        image_url: "/api/hardware/image/storage-cabinet.jpg",
        notes: "รอเปลี่ยนชุดกุญแจล็อกลิ้นชักชั้นบน",
        is_deleted: false,
      },
    ];

    const hardwareMap = new Map<string, string>();
    for (const h of hardwareSeed) {
      const catId = categoryMap.get(h.category)!;
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM hardware_assets WHERE asset_tag = $1`,
        [h.asset_tag]
      );
      let hwId: string;
      const defaultLife =
        h.category === "Server" ||
        h.category === "Office Desk" ||
        h.category === "Storage Cabinet" ||
        h.category === "Office Chair"
          ? 5
          : 3;
      if (existing.rows.length > 0) {
        hwId = existing.rows[0].id;
        await client.query(
          `UPDATE hardware_assets SET
             name = $2,
             category_id = $3,
             serial_number = $4,
             specifications = $5::jsonb,
             lifecycle_status = $6,
             location = $7,
             assigned_to_user_id = $8,
             purchase_date = $9,
             purchase_cost = $10,
             useful_life_years = $11,
             salvage_value = $12,
             warranty_expiry_date = $13,
             image_url = $14,
             notes = $15,
             is_deleted = $16,
             deleted_at = CASE WHEN $16 THEN COALESCE(deleted_at, NOW()) ELSE NULL END,
             updated_at = NOW()
           WHERE id = $1`,
          [
            hwId,
            h.name,
            catId,
            h.serial_number,
            JSON.stringify(h.specifications),
            h.lifecycle_status,
            h.location,
            h.assigned_to_user_id,
            h.purchase_date,
            h.purchase_cost,
            defaultLife,
            1,
            h.warranty_expiry_date,
            h.image_url,
            h.notes,
            h.is_deleted,
          ]
        );
      } else {
        const ins = await client.query<{ id: string }>(
          `INSERT INTO hardware_assets (
             asset_tag, name, category_id, serial_number, specifications,
             lifecycle_status, location, assigned_to_user_id, purchase_date,
             purchase_cost, useful_life_years, salvage_value, warranty_expiry_date, image_url, notes, is_deleted, deleted_at
           ) VALUES (
             $1, $2, $3, $4, $5::jsonb,
             $6, $7, $8, $9,
             $10, $11, $12, $13, $14, $15, $16, $17
           ) RETURNING id`,
          [
            h.asset_tag,
            h.name,
            catId,
            h.serial_number,
            JSON.stringify(h.specifications),
            h.lifecycle_status,
            h.location,
            h.assigned_to_user_id,
            h.purchase_date,
            h.purchase_cost,
            defaultLife,
            1,
            h.warranty_expiry_date,
            h.image_url,
            h.notes,
            h.is_deleted,
            h.is_deleted ? new Date() : null,
          ]
        );
        hwId = ins.rows[0].id;

        await client.query(
          `INSERT INTO hardware_logs (hardware_id, action_type, previous_status, new_status, holder_user_id, actor_user_id, notes)
           VALUES ($1, 'CREATED', NULL, $2, $3, $4, $5)`,
          [hwId, h.lifecycle_status, h.assigned_to_user_id, adminId, `Initial seed registration (${h.asset_tag})`]
        );

        if (h.lifecycle_status === "MAINTENANCE") {
          await client.query(
            `INSERT INTO hardware_logs (hardware_id, action_type, previous_status, new_status, holder_user_id, actor_user_id, repair_vendor, repair_cost, notes)
             VALUES ($1, 'REPAIR_SENT', 'IN_USE', 'MAINTENANCE', $2, $3, 'Metro Systems Corporation', 14500, 'ส่งตรวจเช็ค PoE Power Module')`,
            [hwId, h.assigned_to_user_id, itAdminId]
          );
        }
        if (h.is_deleted) {
          await client.query(
            `INSERT INTO hardware_logs (hardware_id, action_type, previous_status, new_status, holder_user_id, actor_user_id, notes)
             VALUES ($1, 'SOFT_DELETED', 'RETIRED', 'RETIRED', NULL, $2, 'Archived after disposal certificate issued')`,
            [hwId, adminId]
          );
        }
      }
      hardwareMap.set(h.asset_tag, hwId);
    }

    const hwNb001 = hardwareMap.get("BMSP-NB-001")!;
    const hwNb002 = hardwareMap.get("BMSP-NB-002")!;
    const hwSrv001 = hardwareMap.get("BMSP-SRV-001")!;

    // 4. Seed 6 Software Licenses covering all 4 license types
    const licensesSeed = [
      {
        license_name: "Microsoft 365 Business Premium",
        category: "Productivity & Cloud",
        vendor: "Microsoft",
        license_type: "SUBSCRIPTION",
        expiry_mode: "CONTRACT_DATE",
        key_mode: "IDENTITY_BASED",
        license_key: null,
        total_seats: 25,
        assigned_seats: 3,
        validity_days: 365,
        purchase_cost: 195000,
        start_date: bangkokDateOffset(-335),
        expiry_date: bangkokDateOffset(30),
        status: "ACTIVE",
        notes: "Identity-based SaaS via Microsoft Entra ID — หมดอายุใน 30 วัน (มี Unused Seats สูง)",
      },
      {
        license_name: "CrowdStrike Falcon Enterprise EDR",
        category: "Cybersecurity (EDR/SIEM)",
        vendor: "CrowdStrike",
        license_type: "SUBSCRIPTION",
        expiry_mode: "CONTRACT_DATE",
        key_mode: "VOLUME_KEY",
        license_key: "CS-CID-BMSP-8892-PROD-KEY",
        total_seats: 30,
        assigned_seats: 2,
        validity_days: 365,
        purchase_cost: 360000,
        start_date: bangkokDateOffset(-358),
        expiry_date: bangkokDateOffset(7),
        status: "ACTIVE",
        notes: "Endpoint Security Agent สำหรับทีม SOC & Server — หมดอายุใน 7 วัน",
      },
      {
        license_name: "Adobe Creative Cloud All Apps",
        category: "Productivity & Cloud",
        vendor: "Adobe",
        license_type: "SUBSCRIPTION",
        expiry_mode: "FIRST_ACTIVATION",
        key_mode: "IDENTITY_BASED",
        license_key: null,
        total_seats: 5,
        assigned_seats: 1,
        validity_days: 365,
        purchase_cost: 125000,
        start_date: bangkokDateOffset(-350),
        expiry_date: bangkokDateOffset(15),
        status: "ACTIVE",
        notes: "First-Activation mode: สัญญาหลักหมดใน 15 วัน และนับ 365 วันรายสิทธิ์เมื่อ Activate",
      },
      {
        license_name: "Windows 11 Pro OEM (Pre-installed)",
        category: "Operating System",
        vendor: "Microsoft",
        license_type: "OEM",
        expiry_mode: "CONTRACT_DATE",
        key_mode: "INDIVIDUAL_KEYS",
        license_key: "OEM-BIOS-EMBEDDED-POOL",
        total_seats: 10,
        assigned_seats: 2,
        validity_days: null,
        purchase_cost: 49000,
        start_date: bangkokDateOffset(-365),
        expiry_date: null,
        status: "ACTIVE",
        notes: "ผูกติดถาวรกับเครื่องฮาร์ดแวร์ ห้ามโอนย้ายสิทธิ์ข้ามเครื่อง",
      },
      {
        license_name: "VMware vSphere Standard (Per-Core Perpetual)",
        category: "Operating System",
        vendor: "Broadcom / VMware",
        license_type: "PERPETUAL",
        expiry_mode: "CONTRACT_DATE",
        key_mode: "VOLUME_KEY",
        license_key: "VMW-VSP8-4410-BMSP-PERP",
        total_seats: 4,
        assigned_seats: 1,
        validity_days: null,
        purchase_cost: 280000,
        start_date: bangkokDateOffset(-700),
        expiry_date: null,
        status: "ACTIVE",
        notes: "สิทธิ์ถาวรสำหรับคลัสเตอร์ Production IDC Bangna",
      },
      {
        license_name: "Wazuh SIEM & XDR Agent",
        category: "Cybersecurity (EDR/SIEM)",
        vendor: "Wazuh Inc.",
        license_type: "OPEN_SOURCE",
        expiry_mode: "CONTRACT_DATE",
        key_mode: "IDENTITY_BASED",
        license_key: null,
        total_seats: 100,
        assigned_seats: 2,
        validity_days: null,
        purchase_cost: 0,
        start_date: bangkokDateOffset(-180),
        expiry_date: null,
        status: "ACTIVE",
        notes: "Open-source SIEM/XDR agent (GPLv2) สำหรับ Monitoring ภายใน",
      },
      {
        license_name: "Microsoft Office LTSC Professional Plus 2021",
        category: "Productivity & Cloud",
        vendor: "Microsoft",
        license_type: "PERPETUAL",
        expiry_mode: "CONTRACT_DATE",
        key_mode: "INDIVIDUAL_KEYS",
        license_key: [
          "MSOFF-2021P-8841A-K9210-BMSP1",
          "MSOFF-2021P-7732B-M1044-BMSP2",
          "MSOFF-2021P-6629C-N5581-BMSP3",
          "MSOFF-2021P-5518D-P3392-BMSP4",
          "MSOFF-2021P-4407E-Q7723-BMSP5",
        ].join("\n"),
        total_seats: 5,
        assigned_seats: 0,
        validity_days: null,
        purchase_cost: 42500,
        start_date: bangkokDateOffset(-90),
        expiry_date: null,
        status: "ACTIVE",
        notes: "ตัวอย่างชุด License Key แยกรายคน/รายเครื่อง (5 คีย์) สำหรับเบิกใช้งานแบบ Individual Keys",
      },
    ];

    const licenseMap = new Map<string, string>();
    for (const l of licensesSeed) {
      const catId = categoryMap.get(l.category)!;
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM software_licenses WHERE license_name = $1`,
        [l.license_name]
      );
      let licId: string;
      if (existing.rows.length > 0) {
        licId = existing.rows[0].id;
      } else {
        const ins = await client.query<{ id: string }>(
          `INSERT INTO software_licenses (
             license_name, category_id, vendor, license_type, expiry_mode, key_mode,
             license_key, total_seats, assigned_seats, validity_days, purchase_cost,
             start_date, expiry_date, status, notes
           ) VALUES (
             $1, $2, $3, $4, $5, $6,
             $7, $8, $9, $10, $11,
             $12, $13, $14, $15
           ) RETURNING id`,
          [
            l.license_name,
            catId,
            l.vendor,
            l.license_type,
            l.expiry_mode,
            l.key_mode,
            l.license_key,
            l.total_seats,
            l.assigned_seats,
            l.validity_days,
            l.purchase_cost,
            l.start_date,
            l.expiry_date,
            l.status,
            l.notes,
          ]
        );
        licId = ins.rows[0].id;
      }
      licenseMap.set(l.license_name, licId);
    }

    // 5. Seed license_assignments only if table is empty (keeps idempotency with assigned_seats)
    const assignCount = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM license_assignments`
    );
    if (Number(assignCount.rows[0].count) === 0) {
      const m365Id = licenseMap.get("Microsoft 365 Business Premium")!;
      const csId = licenseMap.get("CrowdStrike Falcon Enterprise EDR")!;
      const adobeId = licenseMap.get("Adobe Creative Cloud All Apps")!;
      const winOemId = licenseMap.get("Windows 11 Pro OEM (Pre-installed)")!;
      const vmwareId = licenseMap.get("VMware vSphere Standard (Per-Core Perpetual)")!;
      const wazuhId = licenseMap.get("Wazuh SIEM & XDR Agent")!;

      const assignments = [
        // Active M365 (3)
        { license_id: m365Id, user_id: somchaiId, hardware_id: hwNb001, key: null, activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Assigned to SOC Analyst" },
        { license_id: m365Id, user_id: wipadaId, hardware_id: hwNb002, key: null, activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Assigned to Network Engineer" },
        { license_id: m365Id, user_id: aruneeId, hardware_id: null, key: null, activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Assigned to Operations Manager" },
        // Returned historical M365
        { license_id: m365Id, user_id: thanakornId, hardware_id: null, key: null, activated_at: new Date(Date.now() - 60 * 86400000), seat_expiry_date: null, is_active: false, notes: "Returned and unassigned in Microsoft 365 Admin Center" },
        // Active CrowdStrike (2)
        { license_id: csId, user_id: somchaiId, hardware_id: hwNb001, key: "CS-CID-BMSP-8892-PROD-KEY", activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "SOC Endpoint Sensor" },
        { license_id: csId, user_id: thanakornId, hardware_id: hwSrv001, key: "CS-CID-BMSP-8892-PROD-KEY", activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Hypervisor Sensor" },
        // Active Adobe CC (1 - FIRST_ACTIVATION)
        { license_id: adobeId, user_id: aruneeId, hardware_id: null, key: null, activated_at: new Date(), seat_expiry_date: bangkokDateOffset(365), is_active: true, notes: "First activation computed +365 days" },
        // Active Windows 11 OEM (2 - hardware bound)
        { license_id: winOemId, user_id: somchaiId, hardware_id: hwNb001, key: "W11P-OEM-T14-9912A", activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Hardware-bound OEM on BMSP-NB-001" },
        { license_id: winOemId, user_id: wipadaId, hardware_id: hwNb002, key: "W11P-OEM-7440-8841B", activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Hardware-bound OEM on BMSP-NB-002" },
        // Active VMware (1)
        { license_id: vmwareId, user_id: thanakornId, hardware_id: hwSrv001, key: "VMW-VSP8-4410-BMSP-PERP", activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Allocated to IDC Hypervisor Node 01" },
        // Active Wazuh (2)
        { license_id: wazuhId, user_id: somchaiId, hardware_id: hwNb001, key: null, activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "SOC Workstation Telemetry" },
        { license_id: wazuhId, user_id: thanakornId, hardware_id: hwSrv001, key: null, activated_at: new Date(), seat_expiry_date: null, is_active: true, notes: "Server Telemetry" },
      ];

      for (const a of assignments) {
        await client.query(
          `INSERT INTO license_assignments (
             license_id, user_id, hardware_id, assigned_seat_key,
             activated_at, seat_expiry_date, returned_at, is_active, notes
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            a.license_id,
            a.user_id,
            a.hardware_id,
            a.key,
            a.activated_at,
            a.seat_expiry_date,
            a.is_active ? null : new Date(Date.now() - 10 * 86400000),
            a.is_active,
            a.notes,
          ]
        );
      }
    }

    // 6. Seed 1 historical sample alert_log (using threshold 30 on past date so today's 7/15/30 check still works cleanly)
    const sampleHtml = `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f8fafc;padding:24px;"><div style="max-width:600px;margin:auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;"><h2 style="color:#0f172a;margin-top:0;">[BMSP ITAM] แจ้งเตือนล่วงหน้า 30 วัน — การรับประกันฮาร์ดแวร์</h2><p>อุปกรณ์: <strong>Fortinet FortiGate 100F Primary (BMSP-FW-001)</strong></p><p>สถานะ: ตัวอย่างประวัติการแจ้งเตือนอัตโนมัติ (Mock Preview)</p></div></body></html>`;
    const fwId = hardwareMap.get("BMSP-FW-001")!;
    await client.query(
      `INSERT INTO alert_logs (
         target_type, target_id, target_name, threshold_days,
         expiry_date, recipient_email, status, is_mock, email_html
       ) VALUES (
         'HARDWARE_WARRANTY', $1, 'BMSP-FW-001 - Fortinet FortiGate 100F Primary', 30,
         $2, 'it-admin@bmsp.co.th', 'SENT', TRUE, $3
       )
       ON CONFLICT (target_type, target_id, threshold_days, expiry_date) DO NOTHING`,
      [fwId, bangkokDateOffset(-5), sampleHtml]
    );

    await client.query("COMMIT");
    console.log("Database seed completed successfully (6 users, 6 categories, 10 hardware, 6 licenses).");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Failed to seed database:", err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
