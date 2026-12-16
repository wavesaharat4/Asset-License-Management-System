# BMSP ITAM — Comprehensive Full-System QA Test Report (128 Test Cases)

**Date:** 2026-12-16  
**Environment:** Next.js 15 App Router · Supabase PostgreSQL (Transaction Pooler SSL) · Supabase Storage (Private Bucket `itam-storage`) · Chromium (Playwright)  
**Overall Verdict:** **PASS — 128 / 128 Test Cases Passed (100%) · 0 TypeScript Errors · 0 HTTP 5xx · 0 Uncaught Browser Errors**

---

## 1. Executive Summary

| Test Layer | Runner / File | Total Cases | Passed | Failed |
|---|---|---:|---:|---:|
| **TypeScript Static Check** | `npm run typecheck` (`tsc --noEmit`) | 1 | 1 | 0 |
| **Unit Tests** | `tests/unit/*.test.ts` (4 files) | **34** | **34** | **0** |
| **API Integration Tests** | `tests/integration/full-system.test.ts` (8 suites, 23 API routes) | **70** | **70** | **0** |
| **Playwright E2E Browser Tests** | `tests/e2e/full-system.spec.ts` (Chromium) | **24** | **24** | **0** |
| **Total Automated Test Cases** | | **128** | **128** | **0** |

---

## 2. Bugs Discovered & Fixed

| # | Severity | Area | Root Cause | Fix Applied | Verified By |
|---|---|---|---|---|---|
| 1 | **High (Security)** | `POST /api/hardware/upload-image` & `saveUploadedDocument` (`src/lib/storage.ts`) | Uploaded `.png`/`.jpg`/`.webp` files were only validated by client-supplied MIME header without checking binary **Magic Bytes**, allowing spoofed plain-text/script payloads to upload to Supabase Storage with `201 Created`. | Added `assertValidImageMagicBytes()` verifying PNG (`89 50 4E 47 0D 0A 1A 0A`), JPEG (`FF D8 FF`), and WebP (`RIFF....WEBP`) signatures in both `saveUploadedAssetImage` and `saveUploadedDocument`. | `TC-INT-38`, `TC-INT-39` |
| 2 | **High (Data Integrity)** | `DELETE /api/licenses/[id]` & `PATCH /api/licenses/[id]` | Revoking or deleting a Software License did not check active `license_assignments`, allowing licenses with active users/seats to be deleted or revoked. | Added `409 Conflict` guard blocking both `PATCH` (`status: REVOKED`) and `DELETE` whenever `assigned_seats > 0`. Separated Revoke (via Edit Status) from Delete (Soft Delete) and removed Revoke button from cards. | `TC-INT-49`, `TC-INT-50`, `TC-INT-52`, `TC-E2E-12`, `TC-E2E-13` |
| 3 | **High (Data Integrity)** | `DELETE /api/hardware/[id]` | Soft-deleting a hardware or office asset did not block deletion when currently assigned to a user or bound to active software licenses. | Added `409 Conflict` guard checking both `assigned_to_user_id IS NOT NULL` and active `license_assignments` bound to `hardware_id`. | `TC-INT-40`, `TC-INT-45`, `TC-E2E-11` |
| 4 | **Medium (Business Logic)** | `HardwareFormModal.tsx`, `POST /api/hardware`, `PATCH /api/hardware/[id]` | Selecting an Assigned Holder left `Status` as `In Stock`, and setting `Status` to `In Stock`/`Retired` left the old holder attached. | Implemented two-way auto-sync in UI and backend API (`IN_STOCK` + holder → `IN_USE`, clearing holder on `IN_USE` → `IN_STOCK`, `IN_STOCK`/`RETIRED` clears holder, `MAINTENANCE` preserves holder). | `TC-INT-30`, `TC-INT-31`, `TC-INT-35`, `TC-INT-36`, `TC-E2E-08` |
| 5 | **Medium (DB/Auth)** | `PATCH /api/alerts/settings` | After migrating from local PostgreSQL to Supabase, a stale JWT session UUID violated the `system_settings.updated_by` foreign key (`500`). | Resolved `updated_by` safely via `(SELECT id FROM users WHERE id = $3 OR email = $4 ORDER BY (id = $3) DESC LIMIT 1)` and removed `.env` (`ALERT_RECIPIENT_EMAIL`) dependency. | `TC-INT-64`–`TC-INT-67`, `TC-E2E-21` |
| 6 | **Low (UI/UX)** | `swal.ts`, `globals.css`, `alerts/page.tsx`, Form Modals | SweetAlert2 popups were translucent (`0.92` alpha + blur); Alerts table merged `Recipients & Status`; Add Hardware showed raw `/api/hardware/image/...` text input and sample placeholders. | Made SweetAlert2 solid `#ffffff`, split `Recipients` & `Status` into separate columns, removed `/api/...` URL input and sample placeholders across forms. | `TC-E2E-03`, `TC-E2E-08`, `TC-E2E-12`, `TC-E2E-18`, `TC-E2E-19`, `TC-E2E-20` |

---

## 3. Detailed Test Case Matrix

### 3.1 Unit Tests (34 / 34 PASS)

- **`tests/unit/depreciation.test.ts` (10/10 PASS):**
  1. Standard 3-year hardware mid-life depreciation calculation
  2. 5-year office asset past end-of-life clamped to salvage value
  3. Future purchase date gives 0 elapsed days and 0 depreciation
  4. Handles `0`, negative, `null`, `undefined`, and non-numeric cost safely
  5. Clamps `salvageValue > purchaseCost` and negative `salvageValue`
  6. `usefulLifeYears <= 0` defaults safely to 3 years
  7. Exact purchase date (day 0) gives 0 depreciation and full NBV
  8. Exact end-of-life date reaches `salvageValue` and `100%`
  9. Numeric string inputs for `purchaseCost` and `salvageValue`
  10. Invalid `purchaseDate` string does not produce `NaN`
- **`tests/unit/license-keys.test.ts` (8/8 PASS):**
  11. `parseLicenseKeys` handles `null`, empty, CRLF/LF, blank lines, and duplicates
  12. `formatLicenseKeys` trims, deduplicates, joins with LF, or returns `null`
  13. `computeAvailableKeys` filters used keys only for `INDIVIDUAL_KEYS` mode
  14. `enrichLicenseWithKeys` defaults arrays and computes `available_keys`
  15. `parseLicenseKeys` preserves first-seen order across large key pools
  16. `computeAvailableKeys` returns `[]` when all keys are already assigned
  17. `computeAvailableKeys` returns all keys when `usedKeys` is empty or pool is `null`
  18. `enrichLicenseWithKeys` preserves existing `active_user_ids` and `active_hardware_ids`
- **`tests/unit/settings-and-mail.test.ts` (8/8 PASS):**
  19. `parseEmailList` handles single email and trims whitespace
  20. `parseEmailList` splits comma, semicolon, and newline delimiters
  21. `parseEmailList` deduplicates case-insensitively while preserving first casing
  22. `parseEmailList` returns `[]` for `null`, `undefined`, empty, and delimiter-only input
  23. `buildExpiryAlertHtml` renders `Hardware Warranty` and escapes HTML/XSS payloads
  24. `buildExpiryAlertHtml` renders `Office Asset Warranty` label and intro text
  25. `buildExpiryAlertHtml` renders `Software License` with 7-day urgent styling (`#b91c1c`)
  26. `buildExpiryAlertHtml` includes clickable `appLink` in CTA button
- **`tests/unit/utils-and-jwt.test.ts` (8/8 PASS):**
  27. `isValidUuid` validates standard UUIDs and rejects SQL injection/garbage
  28. `formatTHB` formats numbers, numeric strings, nullish, and invalid values
  29. `formatThaiDate`, `formatThaiDateTime`, `toInputDate` handle `null` and ISO inputs
  30. JWT `signSessionToken` & `verifySessionToken` roundtrip and tamper rejection
  31. JWT `verifySessionToken` rejects empty string and privilege-escalated payload
  32. `isValidUuid` rejects whitespace-padded UUIDs, non-hex chars, and path traversal
  33. `formatTHB` handles negative numbers and large currency values
  34. `toInputDate` handles plain `YYYY-MM-DD` and empty strings safely

### 3.2 API Integration Tests (70 / 70 PASS)

- **Suite 1 — Auth & Session Security (`TC-INT-01` – `TC-INT-09`):** Empty/malformed login (`400`), wrong password (`401`), nonexistent email (`401`), unauthenticated `/api/auth/me` (`401`), ADMIN & USER `/api/auth/me` (`200`), logout clears cookie (`401`), all 7 protected API routes reject anonymous access (`401`).
- **Suite 2 — RBAC & Authorization Matrix (`TC-INT-10` – `TC-INT-18`):** USER forbidden (`403`) on dashboard, users, categories, hardware write/delete, licenses write, alerts/settings, image upload; USER `GET /api/hardware` scoped strictly to own assets; USER QR scan `GET /api/hardware/[otherId]` returns `200` while redacting `assigned_seat_key`.
- **Suite 3 — Dashboard Analytics (`TC-INT-19` – `TC-INT-21`):** Complete KPI structure, zero `NaN`, hardware/office/license metrics, excludes soft-deleted rows.
- **Suite 4 — Categories CRUD & Soft-Delete Protection (`TC-INT-22` – `TC-INT-27`):** List active, create `HARDWARE`/`OFFICE_ASSET`/`SOFTWARE`, duplicate (`409`) & invalid type (`400`), `PATCH` + invalid UUID (`400`), soft-delete unused category & hidden from `GET`, invalid UUID on `DELETE` (`400`).
- **Suite 5 — Hardware & Office Assets, Auto-Sync, Images & Delete Guards (`TC-INT-28` – `TC-INT-41`):** Required serial for `HARDWARE` (`400`), optional serial + 5-year life for `OFFICE_ASSET` (`201`), `POST` auto-sync (`IN_STOCK`+holder→`IN_USE`, `RETIRED` clears holder), duplicate tag/SN (`409`), category FK delete guard (`409`), `assetGroup` + `q` filtering, `PATCH` auto-sync both ways, `MAINTENANCE` preserves holder, maintenance log `REPAIR_SENT` (`201`), fake PNG magic-byte & bad MIME rejection (`400`), real PNG upload + Supabase Storage stream + path traversal block, assigned-asset delete guard (`409`), soft-delete unassigned asset (`200`).
- **Suite 6 — Software Licenses, Quotas, Keys, Revoke & Delete Guards (`TC-INT-42` – `TC-INT-52`):** Create `INDIVIDUAL_KEYS`/`VOLUME_KEY`, filter by `q` & `status`, checkout removes key from `available_keys`, bound-license blocks hardware delete (`409`), duplicate key rejected, seat quota over-allocation rejected, reducing `total_seats < assigned_seats` (`400`), `PATCH` `REVOKED` blocked while seats assigned (`409`), `DELETE` blocked while seats assigned (`409`), check-in restores key + rejects double check-in, post-check-in `REVOKED` stays visible under `status=REVOKED` + blocks checkout + soft-delete hides from list.
- **Suite 7 — Users, Batch Assets, Documents & Delete Guards (`TC-INT-53` – `TC-INT-62`):** Create user + duplicate (`409`) + short password (`400`), deactivate blocks login + reactivate with new password works, batch `ASSIGN_HARDWARE`, batch `CHECKOUT_LICENSES`, self-delete (`400`) & active-holder delete guard (`409`), batch `RETURN_HARDWARE` & `CHECKIN_LICENSES`, reject fake PDF & old `GENERAL` doc_type (`400`), upload real PDF linked to `user_id` + stream `%PDF-` from Supabase Storage, soft-delete document (`404` on re-fetch), soft-delete user once all items returned.
- **Suite 8 — Expiry Alerts, DB-Only Settings & Cron Auth (`TC-INT-63` – `TC-INT-70`):** `GET /api/alerts`, DB-only `GET /api/alerts/settings` (no `envDefault`), reject empty/invalid emails (`400`), save & deduplicate multiple emails, `DELETE /api/alerts/settings` clears setting (`configured: false`), `POST` & `GET /api/cron/check-expiry` reject missing/wrong Bearer (`401`) and accept valid `Bearer ${CRON_SECRET}` (`200`).

### 3.3 Playwright E2E Browser Tests (24 / 24 PASS)

- `TC-E2E-01` – `TC-E2E-03`: Unauthenticated redirect with `callbackUrl`, password toggle, wrong password error, Admin login, solid-white SweetAlert2 (`rgb(255, 255, 255)`), Sign Out.
- `TC-E2E-04` – `TC-E2E-05`: General User `/my-assets`, all 8 admin routes redirect guard, QR scan `/hardware/[id]` Read-Only without admin buttons.
- `TC-E2E-06`: Dashboard KPIs, Recharts SVGs, zero `NaN`/`undefined`.
- `TC-E2E-07` – `TC-E2E-11`: Hardware cards & Supabase images (`naturalWidth > 0`), search debounce, Add Hardware modal (no `/api/...` input, no sample placeholders, live Status ↔ Holder auto-sync), QR Sticker modal, Office Asset full CRUD + depreciation preview + soft delete, Hardware Detail maintenance modal + assigned-asset delete guard UI.
- `TC-E2E-12` – `TC-E2E-14`: Software License cards (Edit & Delete only, no Revoke button), Add License modal without sample placeholders, assigned-seat Delete Guard SweetAlert2 error, License Detail page.
- `TC-E2E-15` – `TC-E2E-17`: Users directory, Editable Borrow/Return PDF modal (BMSP logo, SSP Tower address, no `BMSP_FM_016`, Borrow/Return toggle without General, date picker, depreciation columns & Total row, inline edit + Reset), Upload Signed Document modal (no `Related Assets Summary`).
- `TC-E2E-18` – `TC-E2E-21`: Categories modal, Master Data employee list + soft-delete button + Add Employee modal, Expiry Alerts separate `Recipients` & `Status` columns + Email Preview modal, DB-only Alert Settings modal (no `.env Default`, no `Reset to Default`).
- `TC-E2E-22` – `TC-E2E-24`: Hardware Detail depreciation & activity log, Mobile responsive drawer (`390x844`), graceful invalid UUID handling without 5xx or crash.

---

## 4. Commands to Re-run Full Suite

```powershell
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:integration
npx.cmd playwright test tests/e2e/full-system.spec.ts --reporter=list
```
