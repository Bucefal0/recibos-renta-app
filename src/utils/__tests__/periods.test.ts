import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../services/storage';
import { Receipt } from '../../types';
import {
  buildAccountTimeline,
  computeDueDate,
  diffDaysISO,
  enumerateMonths,
  formatFolio,
} from '../periods';

function makeReceipt(period: string, paymentDate: string, seq: number): Receipt {
  return {
    id: `id-${seq}`,
    folio: formatFolio('REC', period, seq),
    period,
    dueDate: computeDueDate(period, 1),
    paymentDate,
    issuedDate: '2026-12-07',
    baseRent: 10000,
    extraConcepts: [],
    totalAmount: 10000,
    paymentMethod: 'Transferencia / SPEI',
    paymentReference: '',
    notes: '',
    status: 'active',
    delivery: { sent: false },
    createdAt: `2026-12-07T00:00:0${seq}Z`,
    updatedAt: `2026-12-07T00:00:0${seq}Z`,
  };
}

describe('periods and timeline', () => {
  it('enumerates months from May 2026 to December 2026', () => {
    expect(enumerateMonths('2026-05', '2026-12')).toEqual([
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
  });

  it('computes exact calendar days across months without timezone drift', () => {
    expect(diffDaysISO('2026-12-07', '2026-11-01')).toBe(36);
    expect(diffDaysISO('2026-05-01', '2026-05-01')).toBe(0);
  });

  it('tracks May-Nov paid and December pending when due day is 1 on Dec 7', () => {
    const receipts: Receipt[] = [
      makeReceipt('2026-05', '2026-05-02', 1),
      makeReceipt('2026-06', '2026-06-05', 2),
      makeReceipt('2026-07', '2026-07-08', 3),
      makeReceipt('2026-08', '2026-08-10', 4),
      makeReceipt('2026-09', '2026-09-14', 5),
      makeReceipt('2026-10', '2026-10-20', 6),
      makeReceipt('2026-11', '2026-12-07', 7),
    ];

    const timeline = buildAccountTimeline(
      receipts,
      { ...DEFAULT_SETTINGS, startMonth: '2026-05', dueDay: 1, monthlyRent: 10000 },
      '2026-12-07',
    );

    expect(timeline.paidCount).toBe(7);
    expect(timeline.pendingOverdueCount).toBe(1);
    expect(timeline.pendingPeriods).toEqual(['2026-12']);
    expect(timeline.latestPaidPeriod).toBe('2026-11');
    expect(timeline.nextSuggestedPeriod).toBe('2026-12');
    expect(timeline.totalCollected).toBe(70000);

    const novItem = timeline.items.find((i) => i.period === '2026-11');
    expect(novItem?.status).toBe('paid');
    expect(novItem?.daysAfterDue).toBe(36);

    const decItem = timeline.items.find((i) => i.period === '2026-12');
    expect(decItem?.status).toBe('pending_overdue');
    expect(decItem?.daysSinceDue).toBe(6);
  });

  it('ignores cancelled receipts when computing paid periods', () => {
    const cancelled: Receipt = {
      ...makeReceipt('2026-12', '2026-12-07', 8),
      status: 'cancelled',
    };
    const timeline = buildAccountTimeline(
      [makeReceipt('2026-11', '2026-12-01', 7), cancelled],
      { ...DEFAULT_SETTINGS, startMonth: '2026-11', dueDay: 1 },
      '2026-12-07',
    );
    expect(timeline.paidCount).toBe(1);
    expect(timeline.pendingPeriods).toEqual(['2026-12']);
  });
});
