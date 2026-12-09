import React from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Github,
  Lock,
  Plus,
  Send,
  Settings,
} from 'lucide-react';
import { AccountTimelineSummary, LeaseSettings, Receipt } from '../types';
import {
  describePaymentTiming,
  formatCurrency,
  formatDateShort,
  formatMonthShortYear,
  formatMonthYear,
  getEffectiveGraceDay,
} from '../utils/periods';

interface DashboardViewProps {
  settings: LeaseSettings;
  receipts: Receipt[];
  timeline: AccountTimelineSummary;
  needsSetup: boolean;
  onOpenNewReceipt: (period: string) => void;
  onOpenBackfill: () => void;
  onOpenStatement: () => void;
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
  onOpenStatement,
  onViewReceipt,
  onOpenSettings,
  onOpenGitHubSync,
}) => {
  const activeReceipts = receipts.filter((r) => r.status === 'active');
  const unsentCount = activeReceipts.filter((r) => !r.delivery.sent).length;
  const graceDay = getEffectiveGraceDay(settings);
  const hasUnpaidPastOrCurrent =
    timeline.pendingOverdueCount > 0 || timeline.inGraceCount > 0;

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
              Si ya los guardaste en tu repositorio privado, conéctalo para descargar todo.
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
            {timeline.overduePeriods.length > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 whitespace-nowrap shrink-0">
                <Clock className="w-3 h-3" />
                {timeline.overduePeriods.length}{' '}
                {timeline.overduePeriods.length === 1 ? 'mes con atraso' : 'meses con atraso'}
              </span>
            ) : timeline.pendingPeriods.length > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-100 text-teal-900 whitespace-nowrap shrink-0">
                <Clock className="w-3 h-3" />
                En plazo de pago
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
            {timeline.totalPendingBalance > 0 && (
              <span className="ml-1 text-amber-800 font-semibold">
                · Saldo: {formatCurrency(timeline.totalPendingBalance, settings.currency)}
              </span>
            )}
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
            {activeReceipts.length === 1 ? 'recibo emitido' : 'recibos emitidos'} · Plazo días{' '}
            {settings.dueDay}
            {graceDay > settings.dueDay ? `–${graceDay}` : ''}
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
            {settings.contractEndMonth
              ? `Vigencia contrato hasta ${formatMonthYear(settings.contractEndMonth)}`
              : 'Cada recibo registra fecha y canal de envío.'}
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
              Haz clic en un mes pagado para copiar/descargar su recibo, o en un mes pendiente para
              registrar pago completo o abono.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenStatement}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
            >
              <ClipboardList className="w-4 h-4 text-stone-700" />
              Estado de cuenta
            </button>
            {hasUnpaidPastOrCurrent && (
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
              const timing = describePaymentTiming(
                receipt.paymentDate,
                item.dueDate,
                item.graceDate,
              );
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
                      {item.receipts.length > 1
                        ? `${item.receipts.length} abonos · ${formatCurrency(item.totalCollectedForPeriod, settings.currency)}`
                        : `${receipt.folio} · ${formatCurrency(receipt.totalAmount, settings.currency)}`}
                    </div>
                    <div>Pagado el {formatDateShort(receipt.paymentDate)}</div>
                    <div className={timing.isLate ? 'text-amber-700 font-medium' : 'text-emerald-700'}>
                      {timing.shortLabel}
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
                    <span className="text-teal-800 font-semibold">Ver recibo →</span>
                  </div>
                </button>
              );
            }

            if (item.status === 'partial' && item.receipt) {
              return (
                <div
                  key={item.period}
                  className="rounded-xl border border-blue-300 bg-blue-50/60 p-3.5 space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-stone-900">
                        {formatMonthYear(item.period)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-200 text-blue-950">
                        Abono parcial
                      </span>
                    </div>
                    <div className="text-xs text-blue-950 space-y-0.5">
                      <div>
                        Abonado:{' '}
                        <strong>{formatCurrency(item.paidRentAmount, settings.currency)}</strong>
                      </div>
                      <div className="font-semibold text-amber-900">
                        Resta: {formatCurrency(item.remainingBalance, settings.currency)}
                      </div>
                    </div>
                  </div>
                  <div className="pt-1.5 border-t border-blue-200 flex items-center justify-between text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => onViewReceipt(item.receipt!)}
                      className="text-blue-800 hover:underline"
                    >
                      Ver último abono
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenNewReceipt(item.period)}
                      className="text-teal-800 hover:underline"
                    >
                      + Liquidar resto →
                    </button>
                  </div>
                </div>
              );
            }

            if (item.status === 'in_grace') {
              return (
                <button
                  key={item.period}
                  type="button"
                  onClick={() => onOpenNewReceipt(item.period)}
                  className="text-left rounded-xl border border-teal-300 bg-teal-50/60 hover:bg-teal-50 p-3.5 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-stone-900">
                      {formatMonthYear(item.period)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-200 text-teal-950">
                      <Clock className="w-3 h-3" />
                      En plazo
                    </span>
                  </div>
                  <div className="text-xs text-teal-950 space-y-0.5">
                    <div>Sin mora hasta el {formatDateShort(item.graceDate)}</div>
                    <div className="font-medium">
                      Por cubrir: {formatCurrency(item.remainingBalance, settings.currency)}
                    </div>
                  </div>
                  <div className="pt-1 border-t border-teal-200 text-[11px] font-semibold text-teal-900">
                    + Registrar pago →
                  </div>
                </button>
              );
            }

            if (item.status === 'pending_overdue') {
              const daysSince = item.daysSinceGrace ?? 0;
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
                    <div>Plazo venció: {formatDateShort(item.graceDate)}</div>
                    <div className="font-medium">
                      {daysSince <= 0
                        ? 'Vence el día de hoy'
                        : `${daysSince} ${daysSince === 1 ? 'día' : 'días'} fuera de plazo`}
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

      {/* Private Internal Agreement Notes (Only visible to landlord) */}
      {settings.internalLeaseNotes && settings.internalLeaseNotes.trim() && (
        <div className="bg-stone-100/80 rounded-2xl border border-stone-200/90 p-4 sm:p-5 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-teal-700" />
              Notas y acuerdos internos (solo visible para ti — no se imprime en recibos)
            </div>
            <p className="text-xs text-stone-600 leading-relaxed whitespace-pre-line">
              {settings.internalLeaseNotes}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-xs font-semibold text-teal-800 hover:underline shrink-0"
          >
            Editar nota
          </button>
        </div>
      )}
    </div>
  );
};
