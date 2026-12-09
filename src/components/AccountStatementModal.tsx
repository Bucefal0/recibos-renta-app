import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Copy,
  FileDown,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { AccountTimelineSummary, LeaseSettings } from '../types';
import {
  copyElementImageToClipboard,
  downloadElementAsPdf,
  downloadElementAsPng,
} from '../utils/exportReceipt';
import {
  describePaymentTiming,
  formatCurrency,
  formatDateLong,
  formatDateShort,
  formatMonthShortYear,
  formatMonthYear,
  getEffectiveGraceDay,
  getTodayLocalISO,
} from '../utils/periods';
import { buildAccountStatementWhatsAppMessage } from '../utils/whatsapp';

interface AccountStatementModalProps {
  settings: LeaseSettings;
  timeline: AccountTimelineSummary;
  onClose: () => void;
}

const SHEET_WIDTH = 760;

export const AccountStatementModal: React.FC<AccountStatementModalProps> = ({
  settings,
  timeline,
  onClose,
}) => {
  const todayISO = getTodayLocalISO();
  const graceDay = getEffectiveGraceDay(settings);

  const captureRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(820);
  const [busy, setBusy] = useState<'copy' | 'png' | 'pdf' | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      if (containerRef.current) {
        const w = containerRef.current.clientWidth;
        if (w > 0) setScale(Math.min(1, w / SHEET_WIDTH));
      }
      if (sheetRef.current) {
        setSheetHeight(sheetRef.current.offsetHeight || 820);
      }
    };
    update();
    const obs = new ResizeObserver(update);
    if (containerRef.current) obs.observe(containerRef.current);
    if (sheetRef.current) obs.observe(sheetRef.current);
    window.addEventListener('resize', update);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [timeline, settings]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleCopyImage = async () => {
    if (!captureRef.current) return;
    setBusy('copy');
    try {
      await copyElementImageToClipboard(captureRef.current);
      showToast('Imagen del estado de cuenta copiada. Pégala con Cmd+V en WhatsApp.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo copiar la imagen.');
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPng = async () => {
    if (!captureRef.current) return;
    setBusy('png');
    try {
      const f = await downloadElementAsPng(
        captureRef.current,
        `Estado-de-Cuenta_${todayISO}.png`,
      );
      showToast(`Imagen descargada: ${f}`);
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!captureRef.current) return;
    setBusy('pdf');
    try {
      const f = await downloadElementAsPdf(
        captureRef.current,
        `Estado-de-Cuenta_${todayISO}.pdf`,
      );
      showToast(`PDF descargado: ${f}`);
    } finally {
      setBusy(null);
    }
  };

  const handleCopyText = async () => {
    const text = buildAccountStatementWhatsAppMessage(settings, timeline, todayISO);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Resumen de texto copiado al portapapeles.');
    } catch {
      showToast('No se pudo copiar el texto automáticamente.');
    }
  };

  const renderStatementSheet = () => (
    <div
      style={{
        width: '760px',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        padding: '32px 36px',
        boxSizing: 'border-box',
        border: '1px solid #e2e8f0',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '2px solid #0f172a',
          paddingBottom: '16px',
          marginBottom: '18px',
          gap: '16px',
        }}
      >
        <div>
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#0f766e',
              textTransform: 'uppercase',
              marginBottom: '4px',
            }}
          >
            Resumen de Mensualidades
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
            Estado de Cuenta de Arrendamiento
          </div>
          <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>
            <div>
              <strong style={{ color: '#1e293b' }}>Inmueble:</strong>{' '}
              {settings.propertyAddress || 'Sin configurar'}
            </div>
            <div>
              <strong style={{ color: '#1e293b' }}>Arrendatario:</strong>{' '}
              {settings.tenantNames || 'Sin configurar'} ·{' '}
              <strong style={{ color: '#1e293b' }}>Arrendador:</strong>{' '}
              {settings.landlordName || 'Sin configurar'}
            </div>
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            padding: '10px 14px',
            textAlign: 'right',
            minWidth: '190px',
          }}
        >
          <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            Fecha de corte
          </div>
          <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
            {formatDateLong(todayISO)}
          </div>
          <div style={{ fontSize: '11px', color: '#475569' }}>
            Renta mensual: <strong>{formatCurrency(settings.monthlyRent, settings.currency)}</strong>
          </div>
          {settings.contractEndMonth && (
            <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
              Vigencia: {formatMonthShortYear(settings.startMonth)} –{' '}
              {formatMonthShortYear(settings.contractEndMonth)}
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        <div
          style={{
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '8px',
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: '10px', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>
            Meses liquidados
          </div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: '#14532d' }}>
            {timeline.paidCount}
          </div>
          <div style={{ fontSize: '11px', color: '#166534' }}>
            Último: {timeline.latestPaidPeriod ? formatMonthShortYear(timeline.latestPaidPeriod) : '—'}
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
            Total recibido acumulado
          </div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            {formatCurrency(timeline.totalCollected, settings.currency)}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>
            Plazo mensual: días {settings.dueDay}
            {graceDay > settings.dueDay ? ` al ${graceDay}` : ''}
          </div>
        </div>

        <div
          style={{
            backgroundColor: timeline.pendingPeriods.length > 0 ? '#fff7ed' : '#f0fdf4',
            border: `1px solid ${timeline.pendingPeriods.length > 0 ? '#fdba74' : '#bbf7d0'}`,
            borderRadius: '8px',
            padding: '10px 12px',
          }}
        >
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              color: timeline.pendingPeriods.length > 0 ? '#9a3412' : '#166534',
              textTransform: 'uppercase',
            }}
          >
            Saldo pendiente al corte
          </div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 800,
              color: timeline.pendingPeriods.length > 0 ? '#9a3412' : '#14532d',
            }}
          >
            {formatCurrency(timeline.totalPendingBalance, settings.currency)}
          </div>
          <div style={{ fontSize: '11px', color: '#7c2d12' }}>
            {timeline.pendingPeriods.length > 0
              ? timeline.pendingPeriods.map(formatMonthShortYear).join(', ')
              : 'Al corriente'}
          </div>
        </div>
      </div>

      {/* Table */}
      <div
        style={{
          border: '1px solid #cbd5e1',
          borderRadius: '8px',
          overflow: 'hidden',
          marginBottom: '14px',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
          <thead>
            <tr style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
              <th style={{ textAlign: 'left', padding: '8px 10px' }}>Periodo</th>
              <th style={{ textAlign: 'left', padding: '8px 10px' }}>Estatus</th>
              <th style={{ textAlign: 'left', padding: '8px 10px' }}>Fecha(s) de pago / Plazo</th>
              <th style={{ textAlign: 'left', padding: '8px 10px' }}>Folio(s)</th>
              <th style={{ textAlign: 'right', padding: '8px 10px' }}>Pagado</th>
              <th style={{ textAlign: 'right', padding: '8px 10px' }}>Saldo</th>
            </tr>
          </thead>
          <tbody>
            {timeline.items.map((item) => {
              let statusBg = '#e2e8f0';
              let statusColor = '#334155';
              let statusLabel = 'Próximo';
              let dateDetail = `Inicia ${formatDateShort(item.dueDate)}`;

              if (item.status === 'paid' && item.receipt) {
                statusBg = '#dcfce7';
                statusColor = '#166534';
                statusLabel = 'Pagado';
                const t = describePaymentTiming(
                  item.receipt.paymentDate,
                  item.dueDate,
                  item.graceDate,
                );
                dateDetail = `${formatDateShort(item.receipt.paymentDate)} (${t.shortLabel})`;
              } else if (item.status === 'partial' && item.receipt) {
                statusBg = '#dbeafe';
                statusColor = '#1e3a8a';
                statusLabel = 'Parcial';
                dateDetail = `Últ. abono ${formatDateShort(item.receipt.paymentDate)}`;
              } else if (item.status === 'in_grace') {
                statusBg = '#ccfbf1';
                statusColor = '#115e59';
                statusLabel = 'En plazo';
                dateDetail = `Sin mora hasta ${formatDateShort(item.graceDate)}`;
              } else if (item.status === 'pending_overdue') {
                statusBg = '#ffedd5';
                statusColor = '#9a3412';
                statusLabel = 'Pendiente';
                dateDetail = `Plazo venció ${formatDateShort(item.graceDate)}`;
              }

              return (
                <tr key={item.period} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '7px 10px', fontWeight: 700 }}>
                    {formatMonthYear(item.period)}
                  </td>
                  <td style={{ padding: '7px 10px' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        backgroundColor: statusBg,
                        color: statusColor,
                        padding: '3px 7px',
                        lineHeight: 1.15,
                        borderRadius: '4px',
                        fontWeight: 700,
                        fontSize: '10px',
                      }}
                    >
                      <span data-export-pill-text="-2.5px">{statusLabel}</span>
                    </span>
                  </td>
                  <td style={{ padding: '7px 10px', color: '#475569' }}>{dateDetail}</td>
                  <td style={{ padding: '7px 10px', color: '#334155', fontSize: '10.5px' }}>
                    {item.receipts.length > 0
                      ? item.receipts.map((r) => r.folio).join(', ')
                      : '—'}
                  </td>
                  <td
                    style={{
                      padding: '7px 10px',
                      textAlign: 'right',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {item.totalCollectedForPeriod > 0
                      ? formatCurrency(item.totalCollectedForPeriod, settings.currency)
                      : '—'}
                  </td>
                  <td
                    style={{
                      padding: '7px 10px',
                      textAlign: 'right',
                      fontWeight: 700,
                      color: item.remainingBalance > 0 && item.status !== 'upcoming' ? '#9a3412' : '#64748b',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {item.status === 'upcoming'
                      ? '—'
                      : formatCurrency(item.remainingBalance, settings.currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {settings.bankInfo && (
        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            padding: '8px 12px',
            fontSize: '11px',
            color: '#334155',
            marginBottom: '8px',
          }}
        >
          <strong>Cuenta para transferencia:</strong> {settings.bankInfo}
        </div>
      )}
      <div style={{ fontSize: '9.5px', color: '#64748b' }}>{settings.footerNote}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-3 sm:p-5 overflow-y-auto">
      <div
        aria-hidden="true"
        style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none' }}
      >
        <div ref={captureRef}>{renderStatementSheet()}</div>
      </div>

      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stone-200 bg-stone-50">
          <div>
            <h2 className="text-base font-bold text-stone-900">Estado de cuenta general</h2>
            <p className="text-xs text-stone-500">
              Resumen completo de mensualidades para enviar o archivar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyImage}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <ClipboardCopy className="w-4 h-4" />
              {busy === 'copy' ? 'Copiando...' : 'Copiar Imagen'}
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
            >
              <Copy className="w-4 h-4" />
              Copiar texto
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <ImageIcon className="w-4 h-4" />
              PNG
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-stone-500 hover:bg-stone-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {toast && (
          <div className="bg-teal-50 border-b border-teal-200 text-teal-900 px-5 py-2 text-xs font-medium flex items-center gap-2">
            <Check className="w-4 h-4 text-teal-700 shrink-0" />
            {toast}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-stone-100">
          <div ref={containerRef} className="w-full flex justify-center">
            <div
              className="shadow-lg rounded-sm overflow-hidden bg-white"
              style={{
                width: `${Math.round(SHEET_WIDTH * scale)}px`,
                height: `${Math.round(sheetHeight * scale)}px`,
              }}
            >
              <div
                ref={sheetRef}
                style={{
                  width: `${SHEET_WIDTH}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }}
              >
                {renderStatementSheet()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
