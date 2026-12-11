export interface DepreciationInput {
  purchaseCost: number | string | null | undefined;
  purchaseDate: string | Date | null | undefined;
  usefulLifeYears?: number | null;
  salvageValue?: number | string | null;
  asOfDate?: Date;
}

export interface DepreciationResult {
  purchaseCost: number;
  salvageValue: number;
  usefulLifeYears: number;
  depreciableAmount: number;
  annualDepreciation: number;
  monthlyDepreciation: number;
  daysElapsed: number;
  accumulatedDepreciation: number;
  netBookValue: number;
  depreciatedPct: number;
  isFullyDepreciated: boolean;
  endOfLifeDate: string | null;
}

function getBangkokDateParts(date: Date): [number, number, number] {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Computes Straight-Line asset depreciation (Thai accounting standard).
 * Formula: Annual = (Purchase Cost - Salvage Value) / Useful Life (Years)
 */
export function calculateDepreciation(
  input: DepreciationInput
): DepreciationResult {
  const rawCost = Number(input.purchaseCost ?? 0);
  const purchaseCost = Number.isFinite(rawCost) && rawCost > 0 ? rawCost : 0;

  const rawLife = Number(input.usefulLifeYears ?? 3);
  const usefulLifeYears =
    Number.isFinite(rawLife) && rawLife >= 1 ? Math.floor(rawLife) : 3;

  const rawSalvage = Number(input.salvageValue ?? 1);
  const clampedSalvage =
    Number.isFinite(rawSalvage) && rawSalvage >= 0
      ? Math.min(rawSalvage, purchaseCost)
      : 0;
  const salvageValue = purchaseCost === 0 ? 0 : clampedSalvage;

  const depreciableAmount = Math.max(0, purchaseCost - salvageValue);
  const annualDepreciation = depreciableAmount / usefulLifeYears;
  const monthlyDepreciation = annualDepreciation / 12;

  let daysElapsed = 0;
  let endOfLifeDate: string | null = null;

  if (input.purchaseDate) {
    const dateStr =
      input.purchaseDate instanceof Date
        ? input.purchaseDate.toISOString().slice(0, 10)
        : String(input.purchaseDate).slice(0, 10);
    const [py, pm, pd] = dateStr.split("-").map(Number);
    if (py && pm && pd) {
      const [cy, cm, cd] = getBangkokDateParts(input.asOfDate ?? new Date());
      const purchaseUtc = Date.UTC(py, pm - 1, pd);
      const todayUtc = Date.UTC(cy, cm - 1, cd);
      daysElapsed = Math.max(0, Math.round((todayUtc - purchaseUtc) / 86_400_000));

      const eolUtc = new Date(Date.UTC(py + usefulLifeYears, pm - 1, pd));
      endOfLifeDate = eolUtc.toISOString().slice(0, 10);
    }
  }

  const totalLifeDays = usefulLifeYears * 365;
  const rawAccumulated =
    totalLifeDays > 0 ? (depreciableAmount * daysElapsed) / totalLifeDays : 0;
  const accumulatedDepreciation = Math.min(depreciableAmount, rawAccumulated);
  const netBookValue = Math.max(salvageValue, purchaseCost - accumulatedDepreciation);

  const depreciatedPct =
    depreciableAmount > 0
      ? Math.min(100, Math.max(0, (accumulatedDepreciation / depreciableAmount) * 100))
      : purchaseCost === 0
        ? 0
        : 100;

  return {
    purchaseCost: round2(purchaseCost),
    salvageValue: round2(salvageValue),
    usefulLifeYears,
    depreciableAmount: round2(depreciableAmount),
    annualDepreciation: round2(annualDepreciation),
    monthlyDepreciation: round2(monthlyDepreciation),
    daysElapsed,
    accumulatedDepreciation: round2(accumulatedDepreciation),
    netBookValue: round2(netBookValue),
    depreciatedPct: round2(depreciatedPct),
    isFullyDepreciated: depreciableAmount > 0 && accumulatedDepreciation >= depreciableAmount,
    endOfLifeDate,
  };
}
