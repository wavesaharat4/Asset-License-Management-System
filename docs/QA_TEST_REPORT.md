# รายงานผลการทดสอบระบบแบบครบวงจร (Full-System QA Test Report) — BMSP ITAM

**วันที่ทดสอบ:** 2026-12-14 (15:08 น. ICT)  
**สภาพแวดล้อม:** Next.js 15 (`localhost:3000`, Turbopack), PostgreSQL 16+, Supabase Storage (`itam-storage`), Chromium v1255 (Playwright `1.65.2`), Node.js v22.22.3  
**ผู้รับผิดชอบการทดสอบ:** Automated Unit + API Integration + Playwright E2E Suite

---

## 1. สรุปภาพรวมผลการทดสอบ (Executive Summary)

| ชุดการทดสอบ (Test Suite) | คำสั่งรัน | จำนวนเทส | ผ่าน (PASS) | ไม่ผ่าน (FAIL) | เวลาที่ใช้ |
|---|---|---:|---:|---:|---:|
| **1. Unit Tests (`tests/unit/`)** | `npm run test:unit` | 14 | **14** | 0 | 1.22s |
| **2. API Integration & Security Tests (`tests/integration/`)** | `npm run test:integration` | 15 | **15** | 0 | 61.01s |
| **3. Playwright E2E Browser Tests (`tests/e2e/full-system.spec.ts`)** | `npx playwright test tests/e2e/full-system.spec.ts` | 10 | **10** | 0 | 95.99s |
| **TypeScript Typecheck (ทั้งโปรเจกต์)** | `npm run typecheck` | — | **0 Errors** | 0 | — |
| **รวมทั้งหมด (Total)** | — | **39** | **39 (100%)** | **0** | **158.22s** |

**ไฟล์รายงานผลเพิ่มเติมที่ระบบสร้างให้:**
- **Playwright HTML Report (ดูภาพรวม/Trace/Timeline):** [`playwright-report/index.html`](../playwright-report/index.html)
- **Playwright JSON Report (ข้อมูลดิบรายเทส):** [`test-results/playwright-results.json`](../test-results/playwright-results.json)

---

## 2. บัคที่ตรวจพบและแก้ไขเรียบร้อยระหว่างการทดสอบ (Bugs Found & Fixed)

การเขียนชุดเทสแบบครบระบบช่วยจับบัคจริงได้ **2 จุด** (ด้าน Security 1 จุด และด้าน UX/Frontend State 1 จุด) และได้แก้ไขพร้อมทดสอบซ้ำจนผ่านครบทั้งหมดแล้ว:

### Bug #1 `[HIGH — Security / Data Exposure]` ข้อมูลเอกสารและ License Key รั่วไหลเมื่อ `USER` สแกน QR เครื่องอื่น
- **ไฟล์ที่พบ:** [`src/app/api/hardware/[id]/route.ts`](../src/app/api/hardware/%5Bid%5D/route.ts)
- **สาเหตุ:** ระบบอนุญาตให้พนักงานทั่วไป (`USER`) เข้าหน้า `/hardware/[id]` เพื่อสแกน QR Code ดูข้อมูลอุปกรณ์ได้ แต่ API `GET /api/hardware/[id]` ใช้เพียง `requireAuth()` และส่งคืนฟิลด์ทั้งหมดกลับมาโดยไม่กรองสิทธิ์ ทำให้ `USER` ที่สแกน QR ของเครื่องคนอื่นมองเห็นรายชื่อเอกสารใบยืม-คืน (`documents`) และ `assigned_seat_key` (License Key) ของพนักงานคนอื่นได้
- **การแก้ไข:** คงสถานะ `200 OK` สำหรับการสแกน QR ของ `USER` แต่:
  - กรอง `documents` เฉพาะเอกสารที่เป็นของตัวเอง (`doc.user_id === auth.user.id`) เว้นแต่เป็นผู้ดูแล (`ADMIN`)
  - ปกปิด `assigned_seat_key: null` ใน `boundLicenses` หากผู้สแกนไม่ใช่ `ADMIN` และไม่ใช่เจ้าของเครื่อง (`assigned_to_user_id !== auth.user.id`)
- **สถานะ:** แก้ไขแล้ว & ยืนยันผลผ่านใน `Integration Suite 1 > QR scan check`

### Bug #2 `[MEDIUM — Frontend Race Condition]` กดบันทึกฟอร์ม Add Office Asset / Hardware ไม่ทำงานเมื่อเปิด Modal ก่อนโหลดหมวดหมู่เสร็จ
- **ไฟล์ที่พบ:** [`src/components/hardware/HardwareFormModal.tsx`](../src/components/hardware/HardwareFormModal.tsx)
- **สาเหตุ:** เมื่อเปิดหน้า `/office-assets` หรือ `/hardware` ครั้งแรก ปุ่ม `Add Office Asset` / `Add Hardware` สามารถกดเปิด Modal ได้ทันทีก่อน `/api/categories` ตอบกลับ ส่งผลให้ `useEffect([open, asset])` ตั้งค่า `categoryId = ""` แม้หมวดหมู่จะโหลดตามมาใน 100ms ภายหลัง `<select required value={categoryId}>` ก็ยังค้างค่า `""` เพราะไม่มี dependency อัปเดตซ้ำ ทำให้ HTML5 Validation บล็อกการกดปุ่ม `Save` แบบเงียบๆ และเลื่อนโฟกัสไปที่ช่อง Category
- **การแก้ไข:**
  - เพิ่ม `useEffect` สำรองใน `HardwareFormModal.tsx` เพื่อตั้งค่า `categoryId` เป็นหมวดหมู่แรกและโหลด `spec_template` ทันทีเมื่อ `categories` โหลดเสร็จ
  - แสดง `<option value="">Loading categories...</option>` ขณะกำลังโหลดข้อมูลหมวดหมู่
- **สถานะ:** แก้ไขแล้ว & ยืนยันผลผ่านใน `TC-E2E-05`

---

## 3. รายละเอียดเทสเคส Playwright E2E (10/10 PASS)

ไฟล์ทดสอบ: [`tests/e2e/full-system.spec.ts`](../tests/e2e/full-system.spec.ts) (ทุกเทสตรวจสอบ `pageerror === []` และ `HTTP >= 500 === []` อัตโนมัติ)

| ID | โมดูล / เส้นทาง | ขั้นตอนและสิ่งที่ทดสอบ | ผลที่คาดหวัง | ผลลัพธ์จริง | สถานะ | เวลา |
|---|---|---|---|---|---|---:|
| **TC-E2E-01** | Auth & Login (`/login`) | 1) เข้า `/dashboard` โดยไม่ล็อกอิน → ตรวจ redirect พร้อม `callbackUrl`<br>2) ตรวจ UI ภาษาอังกฤษ, ปุ่ม Show/Hide Password, ปุ่ม Demo Account<br>3) ทดลองรหัสผ่านผิด → ตรวจข้อความแจ้งเตือน<br>4) ล็อกอิน Admin → เข้า `/dashboard` → กด Sign Out + ยืนยัน SweetAlert2 | Redirect ถูกต้อง, toggle password สลับ `password`/`text` ได้, แสดง error เมื่อรหัสผิด, Sign In/Out สมบูรณ์ | ทำงานครบตามคาดหวัง ไม่พบ console error / 5xx | ✅ **PASS** | 9.04s |
| **TC-E2E-02** | User Portal & RBAC (`/my-assets`, `/hardware/[id]`) | 1) ล็อกอินด้วยบัญชี `USER` (`somchai@bmsp.co.th`)<br>2) ทดลองเข้า URL ฝั่ง Admin ทั้ง 8 หน้า (`/dashboard`, `/hardware`, `/office-assets`, `/licenses`, `/users`, `/categories`, `/alerts`, `/master-data`)<br>3) เปิดหน้า `/hardware/[id]` (จำลองสแกน QR) | หน้า Admin ทั้ง 8 หน้าต้อง redirect กลับ `/my-assets`; หน้าสแกน QR เปิดได้แบบ `Read-Only` และต้องไม่เห็นปุ่ม Edit/Delete | Redirect ครบทั้ง 8 เส้นทาง, QR Read-Only ถูกต้อง | ✅ **PASS** | 17.12s |
| **TC-E2E-03** | Dashboard (`/dashboard`) | เปิดหน้า Dashboard ของ Admin ตรวจสอบหัวข้อ, KPI Cards, Recharts SVG Charts, และ Expiring Table | การ์ดและกราฟ SVG แสดงผลครบ ไม่มีข้อความ `NaN` หรือ `undefined` | กราฟ Recharts และ KPI แสดงผลถูกต้องครบถ้วน | ✅ **PASS** | 4.50s |
| **TC-E2E-04** | Hardware Inventory (`/hardware`) | 1) ตรวจการโหลดรูปอุปกรณ์ทุกการ์ด (`complete && naturalWidth > 0`) ผ่าน Supabase Storage<br>2) ทดสอบช่องค้นหา `#hwSearchInput` (debounce)<br>3) เปิด-ปิด Modal QR Sticker และ Add Hardware | รูปโหลดขึ้นครบทุกรูป, ค้นหากรองรายการได้, เปิด/ปิด Modal ราบรื่น | รูปจาก Supabase โหลดครบ, Search & Modals ผ่าน | ✅ **PASS** | 10.47s |
| **TC-E2E-05** | Office Assets CRUD (`/office-assets` → `/hardware/[id]`) | 1) เปิด Modal `Add Office Asset` ทันที (ทดสอบ race condition หมวดหมู่)<br>2) กรอกข้อมูลโดยเว้น Serial Number ว่าง (Optional)<br>3) บันทึก + ยืนยัน SweetAlert2<br>4) ค้นหาและเปิดหน้ารายละเอียด ตรวจค่าเสื่อมราคา + Signed Documents<br>5) กด Soft Delete + Cleanup | สร้างครุภัณฑ์สำนักงานแบบไม่มี S/N ได้, เปิดหน้ารายละเอียดเห็น Depreciation & Signed Documents (0), ลบได้สมบูรณ์ | ทำงานครบทุกขั้นตอน (หลังแก้ Bug #2) | ✅ **PASS** | 15.76s |
| **TC-E2E-06** | Software Licenses (`/licenses`, `/licenses/[id]`) | เปิดหน้า Software Licenses, เปิด-ปิด Modal `Add License`, คลิกดูหน้ารายละเอียด License ตัวแรก | แสดงรายการและโควตาครบ เปิดหน้า `/licenses/[id]` ไม่มี error | แสดงผลและนำทางได้สมบูรณ์ | ✅ **PASS** | 7.07s |
| **TC-E2E-07** | Borrow/Return PDF & Upload Modal (`/users/[id]`) | 1) เปิดฟอร์ม `Print Borrow/Return Form`<br>2) ตรวจโลโก้ BMSP (`bmsp-logo.png`), ปุ่ม `Borrow Form` / `Return Form` (ไม่มี `General`), ที่อยู่บริษัท SSP Tower (ไม่มี footer เดิม)<br>3) ตรวจ `<input type="date">`, คอลัมน์ `Purchase Cost`, `Net Book Value`, แถว `Total`<br>4) สลับไป `Return Form`, แก้ชื่อเอกสารตรงๆ แล้วกด `Reset`<br>5) กด `Upload Signed Copy` ตรวจว่ามี `Linked Assets` และไม่มี `Related Assets Summary` | โลโก้โหลดขึ้น, มีเฉพาะ 2 โหมด, คอลัมน์ค่าเสื่อม + Total ครบ, แก้ไขแล้ว Reset ได้, Modal อัปโหลดใช้โมเดลใหม่ | ผ่านครบทุกข้อตรวจสอบของฟอร์ม PDF และ Modal อัปโหลด | ✅ **PASS** | 11.94s |
| **TC-E2E-08** | Categories & Master Data (`/categories`, `/master-data`) | เปิดหน้า `/categories` รอโหลดเสร็จแล้วเปิด/ปิด `Add Category` → เปิดหน้า `/master-data` รอโหลดเสร็จแล้วเปิด/ปิด `Add Employee` | แสดงข้อมูลและเปิด/ปิด Modal ทั้ง 2 หน้าได้ไม่มี error | แสดงรายการและเปิด/ปิด Modal ถูกต้อง | ✅ **PASS** | 8.56s |
| **TC-E2E-09** | Expiry Alerts & Settings Modal (`/alerts`) | ตรวจหน้า `/alerts` ว่าไม่มีการ์ดฟอร์มใหญ่ด้านบน แล้วกดปุ่ม `Alert Settings` เปิด Modal | Modal `Alert Recipient Settings` และช่อง `#alertRecipientEmail` เปิด-ปิดได้ถูกต้อง | Modal ตั้งค่าอีเมลทำงานถูกต้อง หน้า Alerts สะอาดตา | ✅ **PASS** | 4.30s |
| **TC-E2E-10** | Mobile Responsive (`390x844`) | ตั้งหน้าจอมือถือ `390x844`, ล็อกอิน Admin, กดปุ่ม `Open menu` เปิด Mobile Navigation Drawer | เมนูมือถือเปิดได้และเห็นลิงก์ `Office Assets` ไม่มีหน้าพัง/error | เปิด Mobile Drawer และนำทางได้สมบูรณ์ | ✅ **PASS** | 3.45s |

---

## 4. รายละเอียด API Integration & Security Tests (15/15 PASS)

ไฟล์ทดสอบ: [`tests/integration/full-system.test.ts`](../tests/integration/full-system.test.ts) (ลบข้อมูลทดสอบใน DB และ Supabase Storage หลังจบอัตโนมัติ)

| กลุ่มทดสอบ | เทสเคส | สถานะ | เวลา |
|---|---|---|---:|
| **1. Auth, Session & RBAC** | 1.1 ปฏิเสธคำขอที่ยังไม่ล็อกอิน (`401`) บน protected APIs และ `/api/hardware/image/*` | ✅ **PASS** | 5.43s |
| | 1.2 ปฏิเสธรหัสผ่านผิด (`401`), อีเมลไม่มีในระบบ (`401`), รูปแบบอีเมลผิด (`400`) | ✅ **PASS** | 2.04s |
| | 1.3 บัญชี `USER` ถูกบล็อก (`403`) บน endpoint ฝั่ง Admin และเอกสารพนักงานคนอื่น | ✅ **PASS** | 1.64s |
| | 1.4 บัญชี `USER` เข้า `/api/auth/me` และเอกสารของตนเองได้ (`200`) | ✅ **PASS** | 1.70s |
| | 1.5 สแกน QR ผ่าน `GET /api/hardware/[id]` คืน `200` โดยปกปิด `documents` และ `assigned_seat_key` ของผู้อื่น | ✅ **PASS** | 0.73s |
| | 1.6 `POST /api/auth/logout` ล้าง session cookie และทำให้ `/api/auth/me` คืน `401` | ✅ **PASS** | 1.94s |
| **2. Dashboard & Categories** | 2.1 `GET /api/dashboard` คืนค่า KPI ถูกต้องตามสมการบัญชี (seats / cost / NBV / depreciation >= 0) | ✅ **PASS** | 1.12s |
| | 2.2 Categories CRUD, กันชื่อซ้ำ (`409`), และกันลบหมวดที่มีทรัพย์สินอ้างอิงอยู่ (`409` ไม่ใช่ `500`) | ✅ **PASS** | 5.01s |
| **3. Hardware, Office & Storage** | 3.1 สร้าง `HARDWARE` (บังคับ S/N) และ `OFFICE_ASSET` หลายชิ้นด้วย `serial_number: null` + กัน tag/SN ซ้ำ | ✅ **PASS** | 4.02s |
| | 3.2 ตรวจ Invalid UUID (`400`), `PATCH`, บันทึกซ่อมบำรุง (`REPAIR_SENT`/`COMPLETED`) และ Soft Delete | ✅ **PASS** | 3.36s |
| | 3.3 อัปโหลด PNG ขึ้น Supabase Storage + ดาวน์โหลดไบต์ตรงกัน + กันไฟล์ HTML (`400`) + กัน Path Traversal | ✅ **PASS** | 7.00s |
| **4. Licenses & Quota** | 4.1 บังคับโควตา (`total_seats`), กันผูกเครื่องซ้ำ, จัดการ `INDIVIDUAL_KEYS` และคืนคีย์ตอน Check-in | ✅ **PASS** | 5.98s |
| **5. Users & Signed PDFs** | 5.1 สร้างพนักงาน, Batch Assign/Return, กัน PDF ปลอม, ผูก PDF กับเครื่องผ่าน `asset_document_items`, ดาวน์โหลด & ลบออกจาก Supabase Storage | ✅ **PASS** | 12.78s |
| **6. Alerts & Cron Security** | 6.1 `GET /api/alerts`, ตรวจอีเมลผิดรูปแบบบน `/api/alerts/settings` (`400`), บันทึกและคืนค่าเดิม | ✅ **PASS** | 2.54s |
| | 6.2 `POST /api/cron/check-expiry` ปฏิเสธคำขอที่ไม่มีหรือใช้ `CRON_SECRET` ผิด (`401`) | ✅ **PASS** | 1.01s |

---

## 5. รายละเอียด Unit Tests (14/14 PASS)

ไฟล์ทดสอบ: [`tests/unit/`](../tests/unit/)

| ไฟล์ | ขอบเขตที่ทดสอบ | จำนวน | สถานะ |
|---|---|---:|---|
| [`depreciation.test.ts`](../tests/unit/depreciation.test.ts) | ค่าเสื่อมราคาเส้นตรง 3 ปี / 5 ปี, หมดอายุตัดเหลือค่าซาก, วันซื้ออนาคต, ข้อมูลผิดพลาด/`null`/ติดลบ, clamping | 6 | ✅ **6/6 PASS** |
| [`license-keys.test.ts`](../tests/unit/license-keys.test.ts) | `parseLicenseKeys` (CRLF/LF/ซ้ำ), `formatLicenseKeys`, `computeAvailableKeys`, `enrichLicenseWithKeys` | 4 | ✅ **4/4 PASS** |
| [`utils-and-jwt.test.ts`](../tests/unit/utils-and-jwt.test.ts) | `isValidUuid` (กัน SQLi), `formatTHB`, แปลงวันที่โซน `Asia/Bangkok`, `signSessionToken` / `verifySessionToken` + กันปลอม Token | 4 | ✅ **4/4 PASS** |

---

## 6. คำสั่งสำหรับรันทดสอบซ้ำ

```bash
# รัน Unit + API Integration Tests
npm run test

# รันเฉพาะ Playwright E2E บนเบราว์เซอร์จริง
npx playwright test tests/e2e/full-system.spec.ts

# เปิดดูรายงานภาพและ Trace ของ Playwright แบบโต้ตอบ
npx playwright show-report

# ตรวจสอบ TypeScript ทั้งโปรเจกต์
npm run typecheck
```
