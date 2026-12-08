import React from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  FileText,
  Github,
  Plus,
  Send,
  Settings,
} from 'lucide-react';
import { AccountTimelineSummary, LeaseSettings, Receipt } from '../types';
import {
  formatCurrency,
  formatDateShort,
  formatMonthShortYear,
  formatMonthYear,
} from '../utils/periods';

interface DashboardViewProps {
  settings: LeaseSettings;
  receipts: Receipt[];
  timeline: AccountTimelineSummary;
  needsSetup: boolean;
  onOpenNewReceipt: (period: string) => void;
  onOpenBackfill: () => void;
  onViewReceipt: (receipt: Receipt) => void;
  onOpenSettings: () => void;
  onOpenGitHubSync: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  settings,
  receipts,
  timeline,
  needsSetup,
  onOpenNewReceipt,
  onOpenBackfill,
  onViewReceipt,
  onOpenSettings,
  onOpenGitHubSync,
}) => {
  const activeReceipts = receipts.filter((r) => r.status === 'active');
  const unsentCount = activeReceipts.filter((r) => !r.delivery.sent).length;

  return (
    <div className="space-y-6">
      {needsSetup && (
        <div className="rounded-2xl bg-teal-900 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-teal-200">
              Primer paso
            </div>
            <h2 className="text-base font-bold">
              Configura los datos de tu casa en renta (o conecta tu GitHub)
            </h2>
            <p className="text-xs text-teal-100 max-w-2xl">
              Llena tu nombre, el de tus inquilinos, la dirección y la renta mensual una sola vez.
              Si ya los guardaste desde otra computadora, conecta tu repositorio privado de GitHub.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white text-teal-950 hover:bg-teal-50"
            >
              <Settings className="w-4 h-4" />
              Configurar datos
            </button>
            <button
              type="button"
              onClick={onOpenGitHubSync}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-teal-800 text-white border border-teal-700 hover:bg-teal-700"
            >
              <Github className="w-4 h-4" />
              Cargar de GitHub
            </button>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-500">Estado actual</span>
            {timeline.pendingPeriods.length > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 whitespace-nowrap shrink-0">
                <Clock className="w-3 h-3" />
                {timeline.pendingPeriods.length}{' '}
                {timeline.pendingPeriods.length === 1 ? 'mes pendiente' : 'meses pendientes'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 whitespace-nowrap shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                Al corriente
              </span>
            )}
          </div>
          <div className="text-lg font-bold text-stone-900">
            {timeline.pendingPeriods.length > 0
              ? `Pendiente: ${timeline.pendingPeriods.map(formatMonthShortYear).join(', ')}`
              : 'Sin meses pendientes'}
          </div>
          <div className="text-xs text-stone-500">
            Último mes liquidado:{' '}
            <strong className="text-stone-800">
              {timeline.latestPaidPeriod
                ? formatMonthYear(timeline.latestPaidPeriod)
                : 'Ninguno aún'}
            </strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">
              Total cobrado (desde {formatMonthShortYear(settings.startMonth)})
            </span>
            <FileText className="w-4 h-4 text-teal-700" />
          </div>
          <div className="text-lg font-bold text-stone-900 tabular-nums">
            {formatCurrency(timeline.totalCollected, settings.currency)}
          </div>
          <div className="text-xs text-stone-500">
            {activeReceipts.length}{' '}
            {activeReceipts.length === 1 ? 'recibo emitido' : 'recibos emitidos'} · Cobro los
            días {settings.dueDay}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Bitácora de entrega</span>
            <Send className="w-4 h-4 text-stone-400" />
          </div>
          <div className="text-lg font-bold text-stone-900">
            {activeReceipts.length === 0
              ? 'Sin recibos aún'
              : unsentCount === 0
                ? 'Todos enviados'
                : `${unsentCount} ${unsentCount === 1 ? 'recibo por enviar' : 'recibos por enviar'}`}
          </div>
          <div className="text-xs text-stone-500">
            Cada recibo registra fecha y canal de envío para aclaraciones.
          </div>
        </div>
      </div>

      {/* Actions Header + Timeline Grid */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              Calendario de mensualidades (desde {formatMonthYear(settings.startMonth)})
            </h2>
            <p className="text-xs text-stone-500">
              Haz clic en un mes pagado para descargar su PDF/imagen o en un mes pendiente para
              registrar el pago.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {timeline.pendingOverdueCount > 0 && (
              <button
                type="button"
                onClick={onOpenBackfill}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
              >
                <CalendarCheck2 className="w-4 h-4 text-teal-700" />
                Cargar meses anteriores
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenNewReceipt(timeline.nextSuggestedPeriod)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Nuevo recibo ({formatMonthShortYear(timeline.nextSuggestedPeriod)})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {timeline.items.map((item) => {
            if (item.status === 'paid' && item.receipt) {
              const receipt = item.receipt;
              const daysAfter = item.daysAfterDue ?? 0;
              return (
                <button
                  key={item.period}
                  type="button"
                  onClick={() => onViewReceipt(receipt)}
                  className="text-left rounded-xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 p-3.5 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-stone-900">
                      {formatMonthYear(item.period)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      Pagado
                    </span>
                  </div>
                  <div className="text-xs text-stone-600 space-y-0.5">
                    <div className="font-semibold text-stone-800">
                      {receipt.folio} · {formatCurrency(receipt.totalAmount, settings.currency)}
                    </div>
                    <div>Pagado el {formatDateShort(receipt.paymentDate)}</div>
                    <div className={daysAfter > 0 ? 'text-amber-700 font-medium' : 'text-emerald-700'}>
                      {daysAfter <= 0
                        ? 'En fecha límite'
                        : `${daysAfter} ${daysAfter === 1 ? 'día' : 'días'} después del día ${settings.dueDay}`}
                    </div>
                  </div>
                  <div className="pt-1 flex items-center justify-between border-t border-emerald-200/70 text-[11px]">
                    <span
                      className={
                        receipt.delivery.sent
                          ? 'text-emerald-800 font-medium'
                          : 'text-amber-800 font-semibold'
                      }
                    >
                      {receipt.delivery.sent
                        ? `Enviado (${receipt.delivery.channel || 'WhatsApp'})`
                        : 'Pendiente de enviar'}
                    </span>
                    <span className="text-teal-800 font-semibold">Ver / PNG / PDF →</span>
                  </div>
                </button>
              );
            }

            if (item.status === 'pending_overdue') {
              const daysSince = item.daysSinceDue ?? 0;
              return (
                <button
                  key={item.period}
                  type="button"
                  onClick={() => onOpenNewReceipt(item.period)}
                  className="text-left rounded-xl border border-amber-300 bg-amber-50/60 hover:bg-amber-50 p-3.5 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-stone-900">
                      {formatMonthYear(item.period)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-200 text-amber-950">
                      <AlertCircle className="w-3 h-3" />
                      Pendiente
                    </span>
                  </div>
                  <div className="text-xs text-amber-950 space-y-0.5">
                    <div>Cobro: {formatDateShort(item.dueDate)}</div>
                    <div className="font-medium">
                      {daysSince === 0
                        ? 'Vence el día de hoy'
                        : `${daysSince} ${daysSince === 1 ? 'día' : 'días'} transcurridos`}
                    </div>
                  </div>
                  <div className="pt-1 border-t border-amber-200 text-[11px] font-semibold text-amber-900">
                    + Registrar pago →
                  </div>
                </button>
              );
            }

            return (
              <button
                key={item.period}
                type="button"
                onClick={() => onOpenNewReceipt(item.period)}
                className="text-left rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 p-3.5 transition-colors space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-stone-800">
                    {formatMonthYear(item.period)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-stone-200 text-stone-700">
                    Próximo
                  </span>
                </div>
                <div className="text-xs text-stone-500">
                  Cobro: {formatDateShort(item.dueDate)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
