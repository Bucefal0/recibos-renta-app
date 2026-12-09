import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../services/storage';
import { Receipt } from '../../types';
import {
  buildAccountTimeline,
  computeDueDate,
  describePaymentTiming,
  diffDaysISO,
  enumerateMonths,
  formatFolio,
} from '../periods';

function makeReceipt(
  period: string,
  paymentDate: string,
  seq: number,
  overrides: Partial<Receipt> = {},
): Receipt {
  const baseRent = overrides.baseRent ?? 3500;
  return {
    id: `id-${seq}`,
    folio: formatFolio('REC', period, seq),
    period,
    dueDate: computeDueDate(period, 1),
    paymentDate,
    issuedDate: '2026-12-09',
    paymentKind: 'full',
    expectedMonthlyRent: 3500,
    baseRent,
    extraConcepts: [],
    totalAmount: baseRent,
    paymentMethod: 'Transferencia / SPEI',
    paymentReference: '',
    notes: '',
    status: 'active',
    delivery: { sent: false },
    createdAt: `2026-12-09T00:00:${String(seq).padStart(2, '0')}Z`,
    updatedAt: `2026-12-09T00:00:${String(seq).padStart(2, '0')}Z`,
    ...overrides,
  };
}

describe('periods, grace window, and partial payments', () => {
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
    expect(diffDaysISO('2026-12-07', '2026-11-05')).toBe(32);
    expect(diffDaysISO('2026-05-01', '2026-05-01')).toBe(0);
  });

  it('respects contractual grace window (days 1-5) before marking a payment late', () => {
    const onDay1 = describePaymentTiming('2026-06-01', '2026-06-01', '2026-06-05');
    expect(onDay1.isLate).toBe(false);

    const onDay4 = describePaymentTiming('2026-06-04', '2026-06-01', '2026-06-05');
    expect(onDay4.isLate).toBe(false);
    expect(onDay4.shortLabel).toBe('En plazo (1–5)');

    const onDec7ForNov = describePaymentTiming('2026-12-07', '2026-11-01', '2026-11-05');
    expect(onDec7ForNov.isLate).toBe(true);
    expect(onDec7ForNov.daysAfterGrace).toBe(32);
  });

  it('distinguishes in_grace (Dec 3) from pending_overdue (Dec 9) when graceDay is 5', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      startMonth: '2026-11',
      dueDay: 1,
      graceDay: 5,
      monthlyRent: 3500,
    };
    const receipts = [makeReceipt('2026-11', '2026-11-03', 1)];

    const onDec3 = buildAccountTimeline(receipts, settings, '2026-12-03');
    const decItemGrace = onDec3.items.find((i) => i.period === '2026-12');
    expect(decItemGrace?.status).toBe('in_grace');
    expect(onDec3.overduePeriods).toEqual([]);

    const onDec9 = buildAccountTimeline(receipts, settings, '2026-12-09');
    const decItemOverdue = onDec9.items.find((i) => i.period === '2026-12');
    expect(decItemOverdue?.status).toBe('pending_overdue');
    expect(decItemOverdue?.daysSinceGrace).toBe(4);
    expect(onDec9.overduePeriods).toEqual(['2026-12']);
  });

  it('tracks partial payments (abonos) until the monthly rent is fully covered', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      startMonth: '2026-11',
      dueDay: 1,
      graceDay: 5,
      monthlyRent: 3500,
    };

    const abono1 = makeReceipt('2026-11', '2026-11-04', 1, {
      paymentKind: 'partial',
      baseRent: 2000,
      totalAmount: 2000,
    });

    const partialTimeline = buildAccountTimeline([abono1], settings, '2026-11-10');
    const novPartial = partialTimeline.items.find((i) => i.period === '2026-11');
    expect(novPartial?.status).toBe('partial');
    expect(novPartial?.paidRentAmount).toBe(2000);
    expect(novPartial?.remainingBalance).toBe(1500);
    expect(partialTimeline.nextSuggestedPeriod).toBe('2026-11');

    const abono2 = makeReceipt('2026-11', '2026-11-15', 2, {
      paymentKind: 'partial',
      baseRent: 1500,
      totalAmount: 1500,
    });

    const completedTimeline = buildAccountTimeline([abono1, abono2], settings, '2026-11-16');
    const novPaid = completedTimeline.items.find((i) => i.period === '2026-11');
    expect(novPaid?.status).toBe('paid');
    expect(novPaid?.remainingBalance).toBe(0);
    expect(novPaid?.receipts).toHaveLength(2);
    expect(completedTimeline.nextSuggestedPeriod).toBe('2026-12');
  });

  it('supports historical cutoff freezing timeline at an earlier date', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      startMonth: '2026-06',
      dueDay: 1,
      graceDay: 5,
      monthlyRent: 3500,
    };
    const receipts = [
      makeReceipt('2026-06', '2026-06-03', 1),
      makeReceipt('2026-07', '2026-07-04', 2),
    ];

    const frozenInJune = buildAccountTimeline(receipts, settings, '2026-06-03', '2026-06-03');
    expect(frozenInJune.items.map((i) => i.period)).toEqual(['2026-06']);
    expect(frozenInJune.paidCount).toBe(1);
    expect(frozenInJune.pendingPeriods).toEqual([]);
  });

  it('handles an interest-only deposit on Oct 2 followed by rent settlement on Oct 31', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      startMonth: '2026-10',
      dueDay: 1,
      graceDay: 5,
      monthlyRent: 3500,
    };

    const interestOnly = makeReceipt('2026-10', '2026-10-02', 5, {
      paymentKind: 'partial',
      baseRent: 0,
      extraConcepts: [{ id: 'e1', label: 'Interés 10%', amount: 350 }],
      totalAmount: 350,
    });

    // As of Oct 10, rent is still $3,500 pending even though $350 interest was paid
    const midOct = buildAccountTimeline([interestOnly], settings, '2026-10-10');
    const octMidItem = midOct.items.find((i) => i.period === '2026-10');
    expect(octMidItem?.status).toBe('partial');
    expect(octMidItem?.paidRentAmount).toBe(0);
    expect(octMidItem?.remainingBalance).toBe(3500);
    expect(octMidItem?.totalCollectedForPeriod).toBe(350);

    const rentSettlement = makeReceipt('2026-10', '2026-10-31', 6, {
      paymentKind: 'full',
      baseRent: 3500,
      totalAmount: 3500,
    });

    const afterSettlement = buildAccountTimeline(
      [interestOnly, rentSettlement],
      settings,
      '2026-11-02',
    );
    const octFinalItem = afterSettlement.items.find((i) => i.period === '2026-10');
    expect(octFinalItem?.status).toBe('paid');
    expect(octFinalItem?.remainingBalance).toBe(0);
    expect(octFinalItem?.totalCollectedForPeriod).toBe(3850);
    expect(octFinalItem?.daysAfterGrace).toBe(26);

    // Historical cutoff on Oct 2 still shows Oct rent unpaid at that date
    const cutoffOct2 = buildAccountTimeline(
      [interestOnly, rentSettlement],
      settings,
      '2026-10-02',
      '2026-10-02',
    );
    expect(cutoffOct2.items[0].status).toBe('partial');
    expect(cutoffOct2.items[0].remainingBalance).toBe(3500);
  });

  it('ignores cancelled receipts when computing paid periods', () => {
    const cancelled = makeReceipt('2026-12', '2026-12-07', 8, { status: 'cancelled' });
    const timeline = buildAccountTimeline(
      [makeReceipt('2026-11', '2026-12-01', 7), cancelled],
      { ...DEFAULT_SETTINGS, startMonth: '2026-11', dueDay: 1, graceDay: 5, monthlyRent: 3500 },
      '2026-12-09',
    );
    expect(timeline.paidCount).toBe(1);
    expect(timeline.pendingPeriods).toEqual(['2026-12']);
  });
});
