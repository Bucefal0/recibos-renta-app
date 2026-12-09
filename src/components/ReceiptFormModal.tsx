import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Info, Plus, Trash2, X } from 'lucide-react';
import {
  AccountTimelineSummary,
  ExtraConcept,
  LeaseSettings,
  PaymentKind,
  PaymentMethod,
  Receipt,
} from '../types';
import {
  computeDueDate,
  computeGraceDate,
  describePaymentTiming,
  formatCurrency,
  formatFolio,
  formatMonthYear,
  getEffectiveGraceDay,
  getTodayLocalISO,
} from '../utils/periods';

interface ReceiptFormModalProps {
  initialPeriod: string;
  editingReceipt?: Receipt | null;
  settings: LeaseSettings;
  timeline: AccountTimelineSummary;
  onClose: () => void;
  onSave: (receipt: Receipt, isEdit: boolean) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Transferencia / SPEI',
  'Efectivo',
  'Depósito bancario',
  'Otro',
];

export const ReceiptFormModal: React.FC<ReceiptFormModalProps> = ({
  initialPeriod,
  editingReceipt = null,
  settings,
  timeline,
  onClose,
  onSave,
}) => {
  const isEdit = Boolean(editingReceipt);
  const todayISO = getTodayLocalISO();

  const [period, setPeriod] = useState(editingReceipt?.period || initialPeriod);
  const [paymentDate, setPaymentDate] = useState(editingReceipt?.paymentDate || todayISO);
  const [issuedDate, setIssuedDate] = useState(editingReceipt?.issuedDate || todayISO);
  const [paymentKind, setPaymentKind] = useState<PaymentKind>(
    editingReceipt?.paymentKind || 'full',
  );
  const [baseRent, setBaseRent] = useState<string>(() => {
    if (editingReceipt) return String(editingReceipt.baseRent);
    const item = timeline.items.find((i) => i.period === initialPeriod);
    if (item?.status === 'partial' && item.remainingBalance > 0) {
      return String(item.remainingBalance);
    }
    return settings.monthlyRent > 0 ? String(settings.monthlyRent) : '';
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingReceipt?.paymentMethod || 'Transferencia / SPEI',
  );
  const [paymentReference, setPaymentReference] = useState(
    editingReceipt?.paymentReference || '',
  );
  const [notes, setNotes] = useState(editingReceipt?.notes || '');
  const [extraConcepts, setExtraConcepts] = useState<ExtraConcept[]>(
    editingReceipt?.extraConcepts ? editingReceipt.extraConcepts.map((c) => ({ ...c })) : [],
  );
  const [markAsSentNow, setMarkAsSentNow] = useState(
    editingReceipt ? editingReceipt.delivery.sent : false,
  );

  // When changing period while creating a new receipt, auto-adapt if target period has a partial balance
  useEffect(() => {
    if (isEdit) return;
    const item = timeline.items.find((i) => i.period === period);
    if (item?.status === 'partial' && item.remainingBalance > 0) {
      setPaymentKind('partial');
      setBaseRent(String(item.remainingBalance));
    } else {
      setPaymentKind('full');
      setBaseRent(settings.monthlyRent > 0 ? String(settings.monthlyRent) : '');
    }
  }, [period, isEdit, timeline.items, settings.monthlyRent]);

  const dueDate = useMemo(
    () => computeDueDate(period, settings.dueDay),
    [period, settings.dueDay],
  );
  const graceDate = useMemo(
    () => computeGraceDate(period, settings),
    [period, settings],
  );
  const graceDay = getEffectiveGraceDay(settings);

  const timing = useMemo(
    () =>
      paymentDate
        ? describePaymentTiming(paymentDate, dueDate, graceDate)
        : { isLate: false, longLabel: '' },
    [paymentDate, dueDate, graceDate],
  );

  const periodStatusInfo = useMemo(() => {
    const item = timeline.items.find((i) => i.period === period);
    if (!item) return { alreadyFullyPaid: false, partialRemaining: 0, otherReceiptsCount: 0 };

    const otherReceipts = item.receipts.filter((r) => r.id !== editingReceipt?.id);
    if (otherReceipts.length === 0) {
      return { alreadyFullyPaid: false, partialRemaining: 0, otherReceiptsCount: 0 };
    }

    const otherHasFull = otherReceipts.some((r) => (r.paymentKind || 'full') === 'full');
    const otherPaidSum = otherReceipts.reduce((s, r) => s + (r.baseRent || 0), 0);
    const expected = item.expectedRent || settings.monthlyRent;
    const alreadyFullyPaid =
      otherHasFull || (expected > 0 && otherPaidSum >= expected - 0.01);
    const partialRemaining = Math.max(0, expected - otherPaidSum);

    return {
      alreadyFullyPaid,
      partialRemaining,
      otherReceiptsCount: otherReceipts.length,
      otherPaidSum,
    };
  }, [timeline.items, period, editingReceipt?.id, settings.monthlyRent]);

  const parsedBaseRent = Number(baseRent) || 0;
  const totalAmount = useMemo(() => {
    const extrasSum = extraConcepts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    return Math.max(0, parsedBaseRent + extrasSum);
  }, [parsedBaseRent, extraConcepts]);

  const previewFolio = editingReceipt
    ? editingReceipt.folio
    : formatFolio(settings.receiptPrefix, period, settings.nextFolioNumber);

  const handleAddExtra = (presetLabel = '', presetAmount = 0) => {
    setExtraConcepts((prev) => [
      ...prev,
      { id: crypto.randomUUID(), label: presetLabel, amount: presetAmount },
    ]);
  };

  const handleUpdateExtra = (id: string, patch: Partial<ExtraConcept>) => {
    setExtraConcepts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const handleRemoveExtra = (id: string) => {
    setExtraConcepts((prev) => prev.filter((item) => item.id !== id));
  };

  const tenPercentFee = Math.round((settings.monthlyRent || parsedBaseRent) * 0.1 * 100) / 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (periodStatusInfo.alreadyFullyPaid) return;
    if (totalAmount <= 0) return;

    const nowIso = new Date().toISOString();
    const cleanExtras = extraConcepts
      .filter((c) => c.label.trim() && Number.isFinite(c.amount) && c.amount !== 0)
      .map((c) => ({ ...c, label: c.label.trim() }));

    const delivery = editingReceipt
      ? markAsSentNow
        ? editingReceipt.delivery.sent
          ? editingReceipt.delivery
          : { sent: true, channel: 'WhatsApp' as const, sentAt: nowIso }
        : { sent: false }
      : markAsSentNow
        ? { sent: true, channel: 'WhatsApp' as const, sentAt: nowIso }
        : { sent: false };

    const receipt: Receipt = {
      id: editingReceipt?.id || crypto.randomUUID(),
      folio: previewFolio,
      period,
      dueDate,
      paymentDate,
      issuedDate,
      paymentKind,
      expectedMonthlyRent:
        editingReceipt?.expectedMonthlyRent || settings.monthlyRent || parsedBaseRent,
      baseRent: parsedBaseRent,
      extraConcepts: cleanExtras,
      totalAmount,
      paymentMethod,
      paymentReference: paymentReference.trim(),
      notes: notes.trim(),
      status: editingReceipt?.status || 'active',
      delivery,
      createdAt: editingReceipt?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    onSave(receipt, isEdit);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 bg-stone-50">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              {isEdit ? `Editar recibo ${previewFolio}` : 'Registrar pago y generar recibo'}
            </h2>
            <p className="text-xs text-stone-500">
              Folio: <span className="font-semibold text-stone-800">{previewFolio}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {periodStatusInfo.alreadyFullyPaid && (
            <div className="flex items-start gap-2.5 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong>{formatMonthYear(period)} ya está liquidado.</strong> Para corregir fecha,
                monto o referencia sin duplicar el cobro, abre ese recibo y haz clic en{' '}
                <strong>Editar</strong> (o selecciona otro mes arriba).
              </div>
            </div>
          )}

          {!periodStatusInfo.alreadyFullyPaid && periodStatusInfo.otherReceiptsCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                Este mes ya tiene abono(s) por{' '}
                <strong>
                  {formatCurrency(periodStatusInfo.otherPaidSum || 0, settings.currency)}
                </strong>
                . Saldo restante para liquidar {formatMonthYear(period)}:{' '}
                <strong>
                  {formatCurrency(periodStatusInfo.partialRemaining, settings.currency)}
                </strong>
                .
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Mes que cubre el pago
              </label>
              <input
                type="month"
                required
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <span className="text-[11px] text-stone-500 mt-1 block">
                {formatMonthYear(period)} (cobro día {settings.dueDay}
                {graceDay > settings.dueDay ? `, plazo al día ${graceDay}` : ''})
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Fecha real en que pagaron
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
              <span
                className={`text-[11px] mt-1 block font-medium ${
                  timing.isLate ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {timing.longLabel}
              </span>
            </div>
          </div>

          {/* Payment Kind: Full vs Partial */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Modalidad del pago
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentKind('full');
                  if (!isEdit && settings.monthlyRent > 0 && periodStatusInfo.otherReceiptsCount === 0) {
                    setBaseRent(String(settings.monthlyRent));
                  }
                }}
                disabled={periodStatusInfo.otherReceiptsCount > 0}
                className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                  paymentKind === 'full'
                    ? 'bg-teal-50 border-teal-600 text-teal-900'
                    : 'bg-white border-stone-300 text-stone-600 hover:bg-stone-50'
                } disabled:opacity-40`}
              >
                Mensualidad completa
              </button>
              <button
                type="button"
                onClick={() => setPaymentKind('partial')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                  paymentKind === 'partial'
                    ? 'bg-blue-50 border-blue-600 text-blue-900'
                    : 'bg-white border-stone-300 text-stone-600 hover:bg-stone-50'
                }`}
              >
                Abono parcial
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {paymentKind === 'partial'
                  ? `Monto abonado a renta (${settings.currency})`
                  : `Renta base (${settings.currency})`}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={baseRent}
                onChange={(e) => setBaseRent(e.target.value)}
                placeholder="Ej. 3500"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Fecha de emisión del recibo
              </label>
              <input
                type="date"
                required
                value={issuedDate}
                onChange={(e) => setIssuedDate(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Extra concepts + quick contractual buttons */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-stone-700">
                Conceptos adicionales o descuentos (opcional)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {tenPercentFee > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleAddExtra('Interés moratorio 10% (Cláusula 3ª)', tenPercentFee)
                      }
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-stone-100 text-stone-700 hover:bg-stone-200"
                    >
                      +10% mora (${tenPercentFee})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleAddExtra('Cargo 10% pago en abonos (Cláusula 14ª)', tenPercentFee)
                      }
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-stone-100 text-stone-700 hover:bg-stone-200"
                    >
                      +10% abonos (${tenPercentFee})
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleAddExtra()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Concepto libre
                </button>
              </div>
            </div>
            {extraConcepts.map((extra) => (
              <div key={extra.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={extra.label}
                  onChange={(e) => handleUpdateExtra(extra.id, { label: e.target.value })}
                  placeholder="Ej. Agua / Mantenimiento / Descuento (-)"
                  className="flex-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  value={extra.amount || ''}
                  onChange={(e) =>
                    handleUpdateExtra(extra.id, { amount: parseFloat(e.target.value) || 0 })
                  }
                  placeholder="0.00"
                  className="w-28 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-right"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveExtra(extra.id)}
                  className="p-1.5 text-stone-400 hover:text-rose-600"
                  aria-label="Eliminar concepto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Método de pago
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm bg-white"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Referencia / Folio bancario (opcional)
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Ej. SPEI 849201"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Notas en el recibo (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Abono 1 de 2 acordado"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={markAsSentNow}
              onChange={(e) => setMarkAsSentNow(e.target.checked)}
              className="rounded border-stone-300 text-teal-700 focus:ring-teal-600"
            />
            Marcar como enviado por WhatsApp al guardar
          </label>

          <div className="flex items-center justify-between rounded-xl bg-stone-900 text-white px-4 py-3">
            <div>
              <div className="text-[11px] text-stone-300">Total del comprobante</div>
              <div className="text-lg font-bold">
                {formatCurrency(totalAmount, settings.currency)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-stone-300 hover:bg-stone-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={periodStatusInfo.alreadyFullyPaid}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-40"
              >
                {isEdit ? 'Guardar cambios' : 'Guardar y ver recibo'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
