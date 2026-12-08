import React, { useMemo, useState } from 'react';
import { CalendarCheck2, X } from 'lucide-react';
import { LeaseSettings, PaymentMethod, Receipt } from '../types';
import {
  comparePeriods,
  computeDueDate,
  enumerateMonths,
  formatCurrency,
  formatFolio,
  formatMonthYear,
  getCurrentMonthISO,
  getTodayLocalISO,
} from '../utils/periods';

interface BackfillRow {
  period: string;
  selected: boolean;
  paymentDate: string;
  amount: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
}

interface BackfillModalProps {
  settings: LeaseSettings;
  existingActivePeriods: Set<string>;
  onClose: () => void;
  onSaveBatch: (receipts: Receipt[]) => void;
}

export const BackfillModal: React.FC<BackfillModalProps> = ({
  settings,
  existingActivePeriods,
  onClose,
  onSaveBatch,
}) => {
  const currentMonth = getCurrentMonthISO();
  const todayISO = getTodayLocalISO();

  const unpaidMonths = useMemo(() => {
    const all = enumerateMonths(settings.startMonth, currentMonth);
    return all.filter((p) => !existingActivePeriods.has(p));
  }, [settings.startMonth, currentMonth, existingActivePeriods]);

  const [rows, setRows] = useState<BackfillRow[]>(() =>
    unpaidMonths.map((period) => ({
      period,
      // Pre-select all past months before the current month so e.g. May–Nov are checked and Dec stays pending
      selected: comparePeriods(period, currentMonth) < 0,
      paymentDate: computeDueDate(period, settings.dueDay),
      amount: settings.monthlyRent > 0 ? String(settings.monthlyRent) : '',
      paymentMethod: 'Transferencia / SPEI',
      paymentReference: '',
    })),
  );

  const [markAsSent, setMarkAsSent] = useState(false);

  const selectedCount = rows.filter((r) => r.selected).length;

  const updateRow = (period: string, patch: Partial<BackfillRow>) => {
    setRows((prev) =>
      prev.map((row) => (row.period === period ? { ...row, ...patch } : row)),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedRows = rows
      .filter((r) => r.selected)
      .sort((a, b) => comparePeriods(a.period, b.period));

    if (selectedRows.length === 0) return;

    const nowIso = new Date().toISOString();
    let seq = settings.nextFolioNumber;

    const created: Receipt[] = selectedRows.map((row) => {
      const amount = Math.max(0, Number(row.amount) || 0);
      const dueDate = computeDueDate(row.period, settings.dueDay);
      const folio = formatFolio(settings.receiptPrefix, row.period, seq);
      seq += 1;

      return {
        id: crypto.randomUUID(),
        folio,
        period: row.period,
        dueDate,
        paymentDate: row.paymentDate || dueDate,
        issuedDate: todayISO,
        baseRent: amount,
        extraConcepts: [],
        totalAmount: amount,
        paymentMethod: row.paymentMethod,
        paymentReference: row.paymentReference.trim(),
        notes: '',
        status: 'active',
        delivery: markAsSent
          ? { sent: true, channel: 'WhatsApp', sentAt: nowIso }
          : { sent: false },
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    });

    onSaveBatch(created);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-3xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 bg-stone-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-100 text-teal-800">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Cargar meses anteriores pagados
              </h2>
              <p className="text-xs text-stone-500">
                Genera de una sola vez los recibos desde{' '}
                <strong>{formatMonthYear(settings.startMonth)}</strong> con sus fechas reales de
                pago y folios consecutivos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-stone-700 font-medium">
              Todos los meses desde {formatMonthYear(settings.startMonth)} hasta{' '}
              {formatMonthYear(currentMonth)} ya cuentan con recibo activo.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-stone-900 text-white"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="p-5 max-h-[62vh] overflow-y-auto space-y-3">
              <div className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg p-3">
                Deja sin palomear los meses que todavía te deben (por ejemplo,{' '}
                <strong>{formatMonthYear(currentMonth)}</strong>) para que aparezcan como{' '}
                <strong>Pendiente</strong> dentro del estado de cuenta de cada recibo.
              </div>

              <div className="overflow-x-auto border border-stone-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-100 text-stone-700 font-semibold border-b border-stone-200">
                    <tr>
                      <th className="py-2.5 px-3 w-10">Usar</th>
                      <th className="py-2.5 px-3">Periodo</th>
                      <th className="py-2.5 px-3">Fecha en que pagaron</th>
                      <th className="py-2.5 px-3">Monto ({settings.currency})</th>
                      <th className="py-2.5 px-3">Método</th>
                      <th className="py-2.5 px-3">Referencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {rows.map((row) => (
                      <tr
                        key={row.period}
                        className={row.selected ? 'bg-white' : 'bg-stone-50/70 opacity-60'}
                      >
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) =>
                              updateRow(row.period, { selected: e.target.checked })
                            }
                            className="rounded border-stone-300 text-teal-700"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-stone-900 whitespace-nowrap">
                          {formatMonthYear(row.period)}
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="date"
                            disabled={!row.selected}
                            required={row.selected}
                            value={row.paymentDate}
                            onChange={(e) =>
                              updateRow(row.period, { paymentDate: e.target.value })
                            }
                            className="rounded-md border border-stone-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            disabled={!row.selected}
                            required={row.selected}
                            value={row.amount}
                            onChange={(e) =>
                              updateRow(row.period, { amount: e.target.value })
                            }
                            placeholder="0.00"
                            className="w-28 rounded-md border border-stone-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <select
                            disabled={!row.selected}
                            value={row.paymentMethod}
                            onChange={(e) =>
                              updateRow(row.period, {
                                paymentMethod: e.target.value as PaymentMethod,
                              })
                            }
                            className="rounded-md border border-stone-300 px-2 py-1 text-xs bg-white"
                          >
                            <option value="Transferencia / SPEI">Transferencia / SPEI</option>
                            <option value="Efectivo">Efectivo</option>
                            <option value="Depósito bancario">Depósito bancario</option>
                            <option value="Otro">Otro</option>
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            disabled={!row.selected}
                            value={row.paymentReference}
                            onChange={(e) =>
                              updateRow(row.period, { paymentReference: e.target.value })
                            }
                            placeholder="Opcional"
                            className="w-28 rounded-md border border-stone-300 px-2 py-1 text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={markAsSent}
                  onChange={(e) => setMarkAsSent(e.target.checked)}
                  className="rounded border-stone-300 text-teal-700"
                />
                Marcar todos estos recibos históricos como ya enviados (déjalo sin marcar si vas a
                enviarlos ahora)
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-stone-600">
                Se generarán <strong>{selectedCount}</strong>{' '}
                {selectedCount === 1 ? 'recibo' : 'recibos'} (
                {formatCurrency(
                  rows
                    .filter((r) => r.selected)
                    .reduce((s, r) => s + (Number(r.amount) || 0), 0),
                  settings.currency,
                )}
                )
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={selectedCount === 0}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  Generar {selectedCount} {selectedCount === 1 ? 'recibo' : 'recibos'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
