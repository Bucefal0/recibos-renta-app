import React, { useMemo, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Eye,
  FileDown,
  Pencil,
  Search,
  Send,
} from 'lucide-react';
import { AccountTimelineSummary, LeaseSettings, Receipt } from '../types';
import { downloadElementsAsCombinedPdf } from '../utils/exportReceipt';
import {
  comparePeriods,
  computeDueDate,
  computeGraceDate,
  describePaymentTiming,
  formatCurrency,
  formatDateShort,
  formatMonthYear,
  formatTimestampShort,
} from '../utils/periods';
import { ReceiptDocument } from './ReceiptDocument';

type FilterKind = 'all' | 'active' | 'unsent' | 'cancelled';

interface HistoryViewProps {
  receipts: Receipt[];
  settings: LeaseSettings;
  timeline: AccountTimelineSummary;
  onViewReceipt: (receipt: Receipt) => void;
  onEditReceipt: (receipt: Receipt) => void;
  onMarkSentQuick: (receiptId: string) => void;
  onCancelReceipt: (receiptId: string, reason: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  receipts,
  settings,
  timeline,
  onViewReceipt,
  onEditReceipt,
  onMarkSentQuick,
  onCancelReceipt,
}) => {
  const [filter, setFilter] = useState<FilterKind>('all');
  const [query, setQuery] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [batchExporting, setBatchExporting] = useState(false);

  const batchRefs = useRef<Array<HTMLDivElement | null>>([]);

  const chronologicalActiveReceipts = useMemo(
    () =>
      receipts
        .filter((r) => r.status === 'active')
        .sort((a, b) => {
          const cmp = comparePeriods(a.period, b.period);
          return cmp !== 0 ? cmp : a.paymentDate.localeCompare(b.paymentDate);
        }),
    [receipts],
  );

  const filteredReceipts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...receipts]
      .sort((a, b) => {
        const periodCmp = comparePeriods(b.period, a.period);
        return periodCmp !== 0 ? periodCmp : b.createdAt.localeCompare(a.createdAt);
      })
      .filter((r) => {
        if (filter === 'active' && r.status !== 'active') return false;
        if (filter === 'unsent' && (r.status !== 'active' || r.delivery.sent)) return false;
        if (filter === 'cancelled' && r.status !== 'cancelled') return false;
        if (!q) return true;
        const haystack = [
          r.folio,
          formatMonthYear(r.period),
          r.paymentMethod,
          r.paymentReference,
          r.notes,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [receipts, filter, query]);

  const handleBatchPdfExport = async () => {
    const elements = batchRefs.current.filter((el): el is HTMLDivElement => el !== null);
    if (elements.length === 0) return;
    setBatchExporting(true);
    try {
      await downloadElementsAsCombinedPdf(
        elements,
        `Recibos-Renta-${settings.startMonth}_al_actual.pdf`,
      );
    } finally {
      setBatchExporting(false);
    }
  };

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingId) return;
    onCancelReceipt(cancellingId, cancelReason.trim() || 'Anulado por error de captura');
    setCancellingId(null);
    setCancelReason('');
  };

  return (
    <div className="space-y-4">
      {/* Off-screen batch render container for "Descargar todos en 1 PDF" */}
      {chronologicalActiveReceipts.length > 0 && (
        <div
          aria-hidden="true"
          style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none' }}
        >
          {chronologicalActiveReceipts.map((r, idx) => (
            <div
              key={r.id}
              ref={(el) => {
                batchRefs.current[idx] = el;
              }}
            >
              <ReceiptDocument receipt={r} settings={settings} timeline={timeline} />
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              Historial y bitácora de recibos
            </h2>
            <p className="text-xs text-stone-500">
              Consulta pagos, edita referencias o fechas sin perder folios y descarga comprobantes.
            </p>
          </div>

          {chronologicalActiveReceipts.length > 1 && (
            <button
              type="button"
              onClick={handleBatchPdfExport}
              disabled={batchExporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              {batchExporting
                ? 'Generando PDF...'
                : `Descargar los ${chronologicalActiveReceipts.length} recibos en 1 PDF`}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Todos'],
                ['active', 'Activos'],
                ['unsent', 'Sin enviar'],
                ['cancelled', 'Cancelados'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === key
                    ? 'bg-teal-700 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar folio, mes o referencia..."
              className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {filteredReceipts.length === 0 ? (
          <div className="py-10 text-center text-sm text-stone-500">
            No hay recibos que coincidan con este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-stone-600 font-semibold border-b border-stone-200">
                <tr>
                  <th className="py-2.5 px-3">Folio</th>
                  <th className="py-2.5 px-3">Periodo</th>
                  <th className="py-2.5 px-3">Fecha de pago</th>
                  <th className="py-2.5 px-3">Monto</th>
                  <th className="py-2.5 px-3">Entrega</th>
                  <th className="py-2.5 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filteredReceipts.map((r) => {
                  const dueDate = r.dueDate || computeDueDate(r.period, settings.dueDay);
                  const graceDate = computeGraceDate(r.period, settings);
                  const timing = describePaymentTiming(r.paymentDate, dueDate, graceDate);

                  return (
                    <tr
                      key={r.id}
                      className={
                        r.status === 'cancelled' ? 'bg-rose-50/40 text-stone-500' : 'bg-white'
                      }
                    >
                      <td className="py-3 px-3 font-bold text-stone-900 whitespace-nowrap">
                        {r.folio}
                        {r.paymentKind === 'partial' && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-semibold">
                            Abono
                          </span>
                        )}
                        {r.status === 'cancelled' && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-semibold">
                            Anulado
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-stone-800 whitespace-nowrap">
                        {formatMonthYear(r.period)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-stone-900">{formatDateShort(r.paymentDate)}</div>
                        <div
                          className={`text-[11px] ${
                            timing.isLate ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {timing.shortLabel}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-stone-900 whitespace-nowrap tabular-nums">
                        {formatCurrency(r.totalAmount, settings.currency)}
                        <div className="text-[11px] font-normal text-stone-500">
                          {r.paymentMethod}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {r.delivery.sent ? (
                          <div className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {r.delivery.channel || 'WhatsApp'} ·{' '}
                              {formatTimestampShort(r.delivery.sentAt)}
                            </span>
                          </div>
                        ) : r.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => onMarkSentQuick(r.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-100 text-amber-900 hover:bg-amber-200 font-semibold text-[11px]"
                          >
                            <Send className="w-3 h-3" />
                            Marcar enviado
                          </button>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => onViewReceipt(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Ver
                        </button>
                        {r.status === 'active' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditReceipt(r)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-stone-100"
                              title="Editar recibo"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancellingId(r.id)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-stone-500 hover:text-rose-700 hover:bg-rose-50"
                              title="Anular recibo"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cancel Receipt Modal */}
      {cancellingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="bg-white rounded-2xl border border-stone-200 shadow-xl w-full max-w-md p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-stone-900">Anular recibo</h3>
            <p className="text-xs text-stone-600">
              El recibo no se borra para conservar el consecutivo de folios, pero deja de contar
              como pago activo y mostrará el sello de <strong>CANCELADO</strong>.
            </p>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Motivo de cancelación
              </label>
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ej. Error en captura"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setCancellingId(null);
                  setCancelReason('');
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-stone-300 text-stone-700"
              >
                Volver
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800"
              >
                Confirmar cancelación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
