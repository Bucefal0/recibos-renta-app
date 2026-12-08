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
  const newMonth = (total % 12 + 12) % 12 + 1;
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

export function computeDueDate(period: string, dueDay: number): string {
  const { year, month } = parsePeriod(period);
  const maxDay = daysInMonth(year, month);
  const clampedDay = Math.min(Math.max(1, Math.round(dueDay || 1)), maxDay);
  return `${year}-${pad2(month)}-${pad2(clampedDay)}`;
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

export function buildAccountTimeline(
  receipts: Receipt[],
  settings: LeaseSettings,
  referenceDateISO = getTodayLocalISO(),
): AccountTimelineSummary {
  const activeReceipts = receipts.filter((r) => r.status === 'active');
  const byPeriod = new Map<string, Receipt>();

  for (const r of activeReceipts) {
    const existing = byPeriod.get(r.period);
    if (!existing || r.createdAt > existing.createdAt) {
      byPeriod.set(r.period, r);
    }
  }

  const refMonth = referenceDateISO.slice(0, 7);
  let maxMonth = comparePeriods(refMonth, settings.startMonth) >= 0 ? refMonth : settings.startMonth;
  for (const period of byPeriod.keys()) {
    if (comparePeriods(period, maxMonth) > 0) {
      maxMonth = period;
    }
  }

  const periods = enumerateMonths(settings.startMonth, maxMonth);
  const items: MonthTimelineItem[] = [];

  let paidCount = 0;
  let pendingOverdueCount = 0;
  let upcomingCount = 0;
  const pendingPeriods: string[] = [];
  let latestPaidPeriod: string | undefined;

  for (const period of periods) {
    const receipt = byPeriod.get(period);
    const dueDate = computeDueDate(period, settings.dueDay);

    if (receipt) {
      paidCount += 1;
      latestPaidPeriod = period;
      items.push({
        period,
        dueDate: receipt.dueDate || dueDate,
        status: 'paid',
        receipt,
        daysAfterDue: diffDaysISO(receipt.paymentDate, receipt.dueDate || dueDate),
      });
    } else if (referenceDateISO >= dueDate) {
      pendingOverdueCount += 1;
      pendingPeriods.push(period);
      items.push({
        period,
        dueDate,
        status: 'pending_overdue',
        daysSinceDue: diffDaysISO(referenceDateISO, dueDate),
      });
    } else {
      upcomingCount += 1;
      items.push({
        period,
        dueDate,
        status: 'upcoming',
      });
    }
  }

  const totalCollected = activeReceipts.reduce((sum, r) => sum + (r.totalAmount || 0), 0);

  const firstUnpaid = items.find((i) => i.status !== 'paid');
  const nextSuggestedPeriod = firstUnpaid ? firstUnpaid.period : addMonths(maxMonth, 1);

  return {
    items,
    paidCount,
    pendingOverdueCount,
    upcomingCount,
    pendingPeriods,
    latestPaidPeriod,
    totalCollected,
    nextSuggestedPeriod,
  };
}
