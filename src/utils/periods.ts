import {
  AccountTimelineSummary,
  CurrencyCode,
  LeaseSettings,
  MonthTimelineItem,
  Receipt,
} from '../types';

const MONTHS_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayLocalISO(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getCurrentMonthISO(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

export function parsePeriod(period: string): { year: number; month: number } {
  const [yStr, mStr] = period.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  return {
    year: Number.isFinite(year) ? year : 2026,
    month: Number.isFinite(month) && month >= 1 && month <= 12 ? month : 1,
  };
}

export function parseDateISO(iso: string): { year: number; month: number; day: number } {
  const [yStr, mStr, dStr] = iso.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  return {
    year: Number.isFinite(year) ? year : 2026,
    month: Number.isFinite(month) && month >= 1 && month <= 12 ? month : 1,
    day: Number.isFinite(day) && day >= 1 && day <= 31 ? day : 1,
  };
}

export function addMonths(period: string, delta: number): string {
  const { year, month } = parsePeriod(period);
  const total = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(total / 12);
  const newMonth = ((total % 12) + 12) % 12 + 1;
  return `${newYear}-${pad2(newMonth)}`;
}

export function comparePeriods(a: string, b: string): number {
  return a.localeCompare(b);
}

export function enumerateMonths(startMonth: string, endMonth: string): string[] {
  if (comparePeriods(startMonth, endMonth) > 0) return [startMonth];
  const result: string[] = [];
  let cursor = startMonth;
  let guard = 0;
  while (comparePeriods(cursor, endMonth) <= 0 && guard < 240) {
    result.push(cursor);
    cursor = addMonths(cursor, 1);
    guard += 1;
  }
  return result;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function computeDueDate(period: string, dayOfMonth: number): string {
  const { year, month } = parsePeriod(period);
  const maxDay = daysInMonth(year, month);
  const clampedDay = Math.min(Math.max(1, Math.round(dayOfMonth || 1)), maxDay);
  return `${year}-${pad2(month)}-${pad2(clampedDay)}`;
}

export function getEffectiveGraceDay(settings: LeaseSettings): number {
  const due = Math.min(31, Math.max(1, Math.round(settings.dueDay || 1)));
  const rawGrace = settings.graceDay ?? due;
  return Math.min(31, Math.max(due, Math.round(rawGrace)));
}

export function computeGraceDate(period: string, settings: LeaseSettings): string {
  return computeDueDate(period, getEffectiveGraceDay(settings));
}

export function endOfPeriodISO(period: string): string {
  const { year, month } = parsePeriod(period);
  return `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`;
}

export function diffDaysISO(laterISO: string, earlierISO: string): number {
  const a = parseDateISO(laterISO);
  const b = parseDateISO(earlierISO);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcA - utcB) / 86_400_000);
}

export function formatMonthYear(period: string): string {
  const { year, month } = parsePeriod(period);
  return `${MONTHS_FULL[month - 1]} ${year}`;
}

export function formatMonthShortYear(period: string): string {
  const { year, month } = parsePeriod(period);
  const short = MONTHS_SHORT[month - 1];
  return `${short.charAt(0).toUpperCase()}${short.slice(1)} ${year}`;
}

export function formatDateLong(isoDate: string): string {
  if (!isoDate) return '—';
  const { year, month, day } = parseDateISO(isoDate);
  return `${day} de ${MONTHS_FULL[month - 1].toLowerCase()} de ${year}`;
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const { year, month, day } = parseDateISO(isoDate);
  return `${pad2(day)} ${MONTHS_SHORT[month - 1]} ${year}`;
}

export function formatTimestampShort(isoTimestamp?: string): string {
  if (!isoTimestamp) return '—';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = `${pad2(d.getDate())} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
  const timePart = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${datePart}, ${timePart}`;
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'MXN'): string {
  const formatted = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
  return `$${formatted} ${currency}`;
}

export function formatFolio(prefix: string, periodOrYear: string | number, seq: number): string {
  const cleanPrefix = (prefix || 'REC').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'REC';
  const year =
    typeof periodOrYear === 'number'
      ? periodOrYear
      : parsePeriod(periodOrYear).year;
  return `${cleanPrefix}-${year}-${String(Math.max(1, seq)).padStart(3, '0')}`;
}

export function describePaymentTiming(
  paymentDate: string,
  dueDate: string,
  graceDate: string,
): {
  isLate: boolean;
  daysAfterDue: number;
  daysAfterGrace: number;
  shortLabel: string;
  longLabel: string;
} {
  const daysAfterDue = diffDaysISO(paymentDate, dueDate);
  const daysAfterGrace = diffDaysISO(paymentDate, graceDate);
  const hasGraceWindow = graceDate > dueDate;

  if (daysAfterDue <= 0) {
    return {
      isLate: false,
      daysAfterDue,
      daysAfterGrace,
      shortLabel: 'Puntual',
      longLabel: 'Pagado puntualmente en fecha de cobro',
    };
  }

  if (hasGraceWindow && daysAfterGrace <= 0) {
    const graceDayNum = parseDateISO(graceDate).day;
    return {
      isLate: false,
      daysAfterDue,
      daysAfterGrace,
      shortLabel: `En plazo (1–${graceDayNum})`,
      longLabel: `Pagado dentro del plazo contractual (primeros ${graceDayNum} días)`,
    };
  }

  const effectiveLateDays = hasGraceWindow ? daysAfterGrace : daysAfterDue;
  const refLabel = hasGraceWindow
    ? `del límite contractual (${formatDateShort(graceDate)})`
    : `de la fecha límite (${formatDateShort(dueDate)})`;

  return {
    isLate: true,
    daysAfterDue,
    daysAfterGrace,
    shortLabel: `${effectiveLateDays} ${effectiveLateDays === 1 ? 'día' : 'días'} después del plazo`,
    longLabel: `Pagado ${effectiveLateDays} ${effectiveLateDays === 1 ? 'día' : 'días'} después ${refLabel}`,
  };
}

/**
 * Builds the monthly account timeline up to referenceDateISO.
 * If historicalCutoffReceipt is provided, only receipts paid/issued up to that cutoff are included.
 */
export function buildAccountTimeline(
  receipts: Receipt[],
  settings: LeaseSettings,
  referenceDateISO = getTodayLocalISO(),
  historicalCutoffISO?: string,
): AccountTimelineSummary {
  const effectiveRefISO = historicalCutoffISO || referenceDateISO;

  const activeReceipts = receipts.filter((r) => {
    if (r.status !== 'active') return false;
    if (!historicalCutoffISO) return true;
    return r.paymentDate <= historicalCutoffISO || r.period <= historicalCutoffISO.slice(0, 7);
  });

  const byPeriod = new Map<string, Receipt[]>();
  for (const r of activeReceipts) {
    const list = byPeriod.get(r.period) || [];
    list.push(r);
    byPeriod.set(r.period, list);
  }

  for (const list of byPeriod.values()) {
    list.sort((a, b) => {
      const dateCmp = a.paymentDate.localeCompare(b.paymentDate);
      return dateCmp !== 0 ? dateCmp : a.createdAt.localeCompare(b.createdAt);
    });
  }

  const refMonth = effectiveRefISO.slice(0, 7);
  let maxMonth =
    comparePeriods(refMonth, settings.startMonth) >= 0 ? refMonth : settings.startMonth;
  for (const period of byPeriod.keys()) {
    if (comparePeriods(period, maxMonth) > 0) {
      maxMonth = period;
    }
  }

  const periods = enumerateMonths(settings.startMonth, maxMonth);
  const items: MonthTimelineItem[] = [];

  let paidCount = 0;
  let partialCount = 0;
  let inGraceCount = 0;
  let pendingOverdueCount = 0;
  let upcomingCount = 0;
  const pendingPeriods: string[] = [];
  const overduePeriods: string[] = [];
  let latestPaidPeriod: string | undefined;
  let totalPendingBalance = 0;

  for (const period of periods) {
    const periodReceipts = byPeriod.get(period) || [];
    const dueDate = computeDueDate(period, settings.dueDay);
    const graceDate = computeGraceDate(period, settings);

    const latestReceipt =
      periodReceipts.length > 0 ? periodReceipts[periodReceipts.length - 1] : undefined;

    const paidRentAmount = periodReceipts.reduce((sum, r) => sum + (r.baseRent || 0), 0);
    const totalCollectedForPeriod = periodReceipts.reduce(
      (sum, r) => sum + (r.totalAmount || 0),
      0,
    );

    const expectedRent =
      periodReceipts.find((r) => (r.expectedMonthlyRent ?? 0) > 0)?.expectedMonthlyRent ||
      settings.monthlyRent ||
      paidRentAmount;

    const hasFullReceipt = periodReceipts.some((r) => (r.paymentKind || 'full') === 'full');
    const isFullyPaid =
      periodReceipts.length > 0 &&
      (hasFullReceipt || (expectedRent > 0 && paidRentAmount >= expectedRent - 0.01));

    if (isFullyPaid && latestReceipt) {
      paidCount += 1;
      latestPaidPeriod = period;
      const effectiveDue = latestReceipt.dueDate || dueDate;
      items.push({
        period,
        dueDate: effectiveDue,
        graceDate,
        status: 'paid',
        receipt: latestReceipt,
        receipts: periodReceipts,
        expectedRent,
        paidRentAmount,
        totalCollectedForPeriod,
        remainingBalance: 0,
        daysAfterDue: diffDaysISO(latestReceipt.paymentDate, effectiveDue),
        daysAfterGrace: diffDaysISO(latestReceipt.paymentDate, graceDate),
      });
    } else if (periodReceipts.length > 0 && latestReceipt) {
      // Partial payment(s) recorded, balance still open
      partialCount += 1;
      const remaining = Math.max(0, expectedRent - paidRentAmount);
      totalPendingBalance += remaining;
      pendingPeriods.push(period);
      if (effectiveRefISO > graceDate) {
        overduePeriods.push(period);
      }
      items.push({
        period,
        dueDate,
        graceDate,
        status: 'partial',
        receipt: latestReceipt,
        receipts: periodReceipts,
        expectedRent,
        paidRentAmount,
        totalCollectedForPeriod,
        remainingBalance: remaining,
        daysAfterDue: diffDaysISO(latestReceipt.paymentDate, dueDate),
        daysAfterGrace: diffDaysISO(latestReceipt.paymentDate, graceDate),
        daysSinceGrace:
          effectiveRefISO > graceDate ? diffDaysISO(effectiveRefISO, graceDate) : 0,
      });
    } else if (effectiveRefISO > graceDate) {
      pendingOverdueCount += 1;
      pendingPeriods.push(period);
      overduePeriods.push(period);
      totalPendingBalance += Math.max(0, settings.monthlyRent);
      items.push({
        period,
        dueDate,
        graceDate,
        status: 'pending_overdue',
        receipts: [],
        expectedRent: settings.monthlyRent,
        paidRentAmount: 0,
        totalCollectedForPeriod: 0,
        remainingBalance: Math.max(0, settings.monthlyRent),
        daysSinceGrace: diffDaysISO(effectiveRefISO, graceDate),
      });
    } else if (effectiveRefISO >= dueDate) {
      // Inside days 1..graceDay of the month
      inGraceCount += 1;
      pendingPeriods.push(period);
      totalPendingBalance += Math.max(0, settings.monthlyRent);
      items.push({
        period,
        dueDate,
        graceDate,
        status: 'in_grace',
        receipts: [],
        expectedRent: settings.monthlyRent,
        paidRentAmount: 0,
        totalCollectedForPeriod: 0,
        remainingBalance: Math.max(0, settings.monthlyRent),
        daysSinceGrace: 0,
      });
    } else {
      upcomingCount += 1;
      items.push({
        period,
        dueDate,
        graceDate,
        status: 'upcoming',
        receipts: [],
        expectedRent: settings.monthlyRent,
        paidRentAmount: 0,
        totalCollectedForPeriod: 0,
        remainingBalance: Math.max(0, settings.monthlyRent),
      });
    }
  }

  const totalCollected = activeReceipts.reduce((sum, r) => sum + (r.totalAmount || 0), 0);

  const firstUnpaid = items.find((i) => i.status !== 'paid');
  const nextSuggestedPeriod = firstUnpaid ? firstUnpaid.period : addMonths(maxMonth, 1);

  return {
    items,
    paidCount,
    partialCount,
    inGraceCount,
    pendingOverdueCount,
    upcomingCount,
    pendingPeriods,
    overduePeriods,
    latestPaidPeriod,
    totalCollected,
    totalPendingBalance,
    nextSuggestedPeriod,
  };
}
