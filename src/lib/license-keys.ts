import type { KeyMode, SoftwareLicenseRecord } from "@/types/itam";

export function parseLicenseKeys(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    keys.push(trimmed);
  }
  return keys;
}

export function formatLicenseKeys(keys: string[]): string | null {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const key of keys) {
    const trimmed = key.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
  }
  return clean.length > 0 ? clean.join("\n") : null;
}

export function computeAvailableKeys(
  keyMode: KeyMode,
  rawLicenseKey: string | null | undefined,
  usedKeys: string[] = []
): string[] {
  if (keyMode !== "INDIVIDUAL_KEYS") return [];
  const usedSet = new Set(usedKeys);
  return parseLicenseKeys(rawLicenseKey).filter((key) => !usedSet.has(key));
}

export function enrichLicenseWithKeys<T extends SoftwareLicenseRecord>(
  row: T
): T {
  const active_user_ids = row.active_user_ids ?? [];
  const active_hardware_ids = row.active_hardware_ids ?? [];
  const used_keys = row.used_keys ?? [];
  const available_keys = computeAvailableKeys(
    row.key_mode,
    row.license_key,
    used_keys
  );
  return {
    ...row,
    active_user_ids,
    active_hardware_ids,
    used_keys,
    available_keys,
  };
}
