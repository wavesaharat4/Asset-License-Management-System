export function formatThaiDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "-";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function formatThaiDateTime(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "-";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatTHB(amount: number | string | null | undefined): string {
  const num = typeof amount === "string" ? Number(amount) : (amount ?? 0);
  if (Number.isNaN(num)) return "฿0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "THB",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function toInputDate(dateInput: string | null | undefined): string {
  if (!dateInput) return "";
  return String(dateInput).slice(0, 10);
}

export function getBangkokTodayString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getDaysRemainingBangkok(dateInput: string | null | undefined): number | null {
  if (!dateInput) return null;
  const targetStr = String(dateInput).slice(0, 10);
  const todayStr = getBangkokTodayString();
  const [ty, tm, td] = targetStr.split("-").map(Number);
  const [cy, cm, cd] = todayStr.split("-").map(Number);
  if (!ty || !tm || !td || !cy || !cm || !cd) return null;
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const todayUtc = Date.UTC(cy, cm - 1, cd);
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

export function getErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (err instanceof Error) return err.message;
  return fallback;
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export const HARDWARE_STATUS_LABELS: Record<
  string,
  { th: string; en: string; color: string }
> = {
  IN_STOCK: {
    th: "พร้อมใช้",
    en: "In Stock",
    color: "bg-emerald-100/80 text-emerald-800 border-emerald-200/80",
  },
  IN_USE: {
    th: "ใช้งานอยู่",
    en: "In Use",
    color: "bg-sky-100/80 text-sky-800 border-sky-200/80",
  },
  MAINTENANCE: {
    th: "ส่งซ่อม",
    en: "Maintenance",
    color: "bg-amber-100/80 text-amber-800 border-amber-200/80",
  },
  RETIRED: {
    th: "ปลดระวาง",
    en: "Retired",
    color: "bg-slate-100/80 text-slate-700 border-slate-200/80",
  },
};

export const LICENSE_TYPE_LABELS: Record<string, string> = {
  SUBSCRIPTION: "Subscription",
  PERPETUAL: "Perpetual",
  OEM: "OEM (ผูกติดเครื่อง)",
  OPEN_SOURCE: "Open Source",
};
