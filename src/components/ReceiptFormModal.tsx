import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import { ExtraConcept, LeaseSettings, PaymentMethod, Receipt } from '../types';
import {
  computeDueDate,
  diffDaysISO,
  formatCurrency,
  formatDateLong,
  formatFolio,
  formatMonthYear,
  getTodayLocalISO,
} from '../utils/periods';

interface ReceiptFormModalProps {
  initialPeriod: string;
  settings: LeaseSettings;
  existingActivePeriods: Set<string>;
  onClose: () => void;
  onSave: (receipt: Receipt) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Transferencia / SPEI',
  'Efectivo',
  'Depósito bancario',
  'Otro',
];

export const ReceiptFormModal: React.FC<ReceiptFormModalProps> = ({
  initialPeriod,
  settings,
  existingActivePeriods,
  onClose,
  onSave,
}) => {
  const todayISO = getTodayLocalISO();
  const [period, setPeriod] = useState(initialPeriod);
  const [paymentDate, setPaymentDate] = useState(todayISO);
  const [issuedDate, setIssuedDate] = useState(todayISO);
  const [baseRent, setBaseRent] = useState<string>(
    settings.monthlyRent > 0 ? String(settings.monthlyRent) : '',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Transferencia / SPEI');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');
  const [extraConcepts, setExtraConcepts] = useState<ExtraConcept[]>([]);
  const [markAsSentNow, setMarkAsSentNow] = useState(false);

  const dueDate = useMemo(
    () => computeDueDate(period, settings.dueDay),
    [period, settings.dueDay],
  );
  const daysAfterDue = useMemo(
    () => (paymentDate ? diffDaysISO(paymentDate, dueDate) : 0),
    [paymentDate, dueDate],
  );

  const parsedBaseRent = Number(baseRent) || 0;
  const totalAmount = useMemo(() => {
    const extrasSum = extraConcepts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    return Math.max(0, parsedBaseRent + extrasSum);
  }, [parsedBaseRent, extraConcepts]);

  const previewFolio = formatFolio(settings.receiptPrefix, period, settings.nextFolioNumber);
  const alreadyHasReceipt = existingActivePeriods.has(period);

  const handleAddExtra = () => {
    setExtraConcepts((prev) => [
      ...prev,
      { id: crypto.randomUUID(), label: '', amount: 0 },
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const cleanExtras = extraConcepts
      .filter((c) => c.label.trim() && Number.isFinite(c.amount) && c.amount !== 0)
      .map((c) => ({ ...c, label: c.label.trim() }));

    const receipt: Receipt = {
      id: crypto.randomUUID(),
      folio: previewFolio,
      period,
      dueDate,
      paymentDate,
      issuedDate,
      baseRent: parsedBaseRent,
      extraConcepts: cleanExtras,
      totalAmount,
      paymentMethod,
      paymentReference: paymentReference.trim(),
      notes: notes.trim(),
      status: 'active',
      delivery: markAsSentNow
        ? {
            sent: true,
            channel: 'WhatsApp',
            sentAt: nowIso,
          }
        : { sent: false },
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onSave(receipt);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 bg-stone-50">
          <div>
            <h2 className="text-base font-bold text-stone-900">Registrar pago y generar recibo</h2>
            <p className="text-xs text-stone-500">
              Folio asignado: <span className="font-semibold text-stone-800">{previewFolio}</span>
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {alreadyHasReceipt && (
            <div className="flex items-start gap-2.5 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                Ya existe un recibo activo para <strong>{formatMonthYear(period)}</strong>. Si
                deseas reemplazarlo, cancela primero el anterior en Historial o cambia de mes.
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
                {formatMonthYear(period)} (cobro día {settings.dueDay})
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
                  daysAfterDue > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {daysAfterDue <= 0
                  ? `En fecha límite (${formatDateLong(dueDate)})`
                  : `${daysAfterDue} ${daysAfterDue === 1 ? 'día' : 'días'} después del ${formatDateLong(dueDate)}`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Renta base ({settings.currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={baseRent}
                onChange={(e) => setBaseRent(e.target.value)}
                placeholder="Ej. 10000"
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

          {/* Extra concepts */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700">
                Conceptos adicionales o descuentos (opcional)
              </label>
              <button
                type="button"
                onClick={handleAddExtra}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar concepto
              </button>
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
              placeholder="Ej. Pago recibido completo por transferencia"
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
              <div className="text-[11px] text-stone-300">Total del recibo</div>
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
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-teal-600 text-white hover:bg-teal-500"
              >
                Guardar y ver recibo
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
