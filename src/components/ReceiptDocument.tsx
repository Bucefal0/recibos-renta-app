import React from 'react';
import { AccountTimelineSummary, LeaseSettings, Receipt } from '../types';
import { amountToSpanishWords } from '../utils/numberToWords';
import {
  computeDueDate,
  computeGraceDate,
  describePaymentTiming,
  formatCurrency,
  formatDateLong,
  formatDateShort,
  formatMonthShortYear,
  formatMonthYear,
  getEffectiveGraceDay,
  getTodayLocalISO,
} from '../utils/periods';

interface ReceiptDocumentProps {
  receipt: Receipt;
  settings: LeaseSettings;
  timeline: AccountTimelineSummary;
  referenceDateISO?: string;
}

export const ReceiptDocument: React.FC<ReceiptDocumentProps> = ({
  receipt,
  settings,
  timeline,
  referenceDateISO = getTodayLocalISO(),
}) => {
  const isCancelled = receipt.status === 'cancelled';
  const isExtrasOnly = receipt.baseRent === 0 && receipt.extraConcepts.length > 0;
  const isPartial = !isExtrasOnly && receipt.paymentKind === 'partial';
  const periodLabel = formatMonthYear(receipt.period);
  const dueDate = receipt.dueDate || computeDueDate(receipt.period, settings.dueDay);
  const graceDate = computeGraceDate(receipt.period, settings);
  const graceDay = getEffectiveGraceDay(settings);
  const hasGraceWindow = graceDate > dueDate;

  const timing = describePaymentTiming(receipt.paymentDate, dueDate, graceDate);
  const periodTimelineItem = timeline.items.find((i) => i.period === receipt.period);

  // Keep up to the 16 most recent months in the compact grid so single-page export always fits cleanly.
  const maxMonthsInGrid = 16;
  const hiddenEarlierCount = Math.max(0, timeline.items.length - maxMonthsInGrid);
  const visibleItems =
    hiddenEarlierCount > 0 ? timeline.items.slice(hiddenEarlierCount) : timeline.items;

  const hiddenEarlierAllPaid =
    hiddenEarlierCount > 0 &&
    timeline.items.slice(0, hiddenEarlierCount).every((item) => item.status === 'paid');

  const pendingSummaryLabels = timeline.pendingPeriods.map((p) => {
    const item = timeline.items.find((i) => i.period === p);
    if (item?.status === 'partial') {
      return `${formatMonthShortYear(p)} (resta ${formatCurrency(item.remainingBalance, settings.currency)})`;
    }
    return formatMonthShortYear(p);
  });

  return (
    <div
      style={{
        width: '760px',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        padding: '32px 36px',
        boxSizing: 'border-box',
        position: 'relative',
        border: '1px solid #e2e8f0',
      }}
    >
      {isCancelled && (
        <div
          style={{
            position: 'absolute',
            top: '44%',
            left: '50%',
            transform: 'translate(-50%, -50%) rotate(-24deg)',
            fontSize: '72px',
            fontWeight: 800,
            letterSpacing: '0.14em',
            color: 'rgba(220, 38, 38, 0.16)',
            border: '6px solid rgba(220, 38, 38, 0.16)',
            padding: '8px 28px',
            borderRadius: '12px',
            pointerEvents: 'none',
            zIndex: 10,
            whiteSpace: 'nowrap',
          }}
        >
          CANCELADO
        </div>
      )}

      {isCancelled && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            borderRadius: '8px',
            padding: '10px 14px',
            fontSize: '12px',
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>
            <strong>RECIBO ANULADO:</strong>{' '}
            {receipt.cancellationReason || 'Cancelado por el arrendador'}
          </span>
          {receipt.cancelledAt && (
            <span style={{ color: '#b91c1c' }}>
              {formatDateShort(receipt.cancelledAt.slice(0, 10))}
            </span>
          )}
        </div>
      )}

      {/* Header */}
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
        <div style={{ flex: 1 }}>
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
            Comprobante de Arrendamiento
          </div>
          <div
            style={{
              fontSize: '24px',
              fontWeight: 800,
              color: '#0f172a',
              lineHeight: 1.15,
              marginBottom: '6px',
            }}
          >
            {isExtrasOnly
              ? 'Recibo de Pago (Interés / Cargo)'
              : isPartial
                ? 'Recibo de Abono de Renta'
                : 'Recibo de Pago de Renta'}
          </div>
          <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.45 }}>
            <div>
              <strong style={{ color: '#1e293b' }}>Arrendador:</strong>{' '}
              {settings.landlordName || 'Sin configurar'}
            </div>
            <div>
              <strong style={{ color: '#1e293b' }}>Inmueble:</strong>{' '}
              {settings.propertyAddress || 'Casa habitación en renta'}
            </div>
            {(settings.landlordPhone || settings.landlordEmail) && (
              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                {[settings.landlordPhone, settings.landlordEmail].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            minWidth: '215px',
            backgroundColor: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            padding: '12px 14px',
            textAlign: 'right',
          }}
        >
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#64748b',
              textTransform: 'uppercase',
            }}
          >
            Folio
          </div>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 800,
              color: '#0f172a',
              marginBottom: '8px',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {receipt.folio}
          </div>
          <div
            style={{
              display: 'inline-block',
              backgroundColor: isCancelled
                ? '#fee2e2'
                : isPartial
                  ? '#1d4ed8'
                  : '#0f766e',
              color: isCancelled ? '#991b1b' : '#ffffff',
              borderRadius: '6px',
              padding: '5px 10px',
              fontSize: '12px',
              lineHeight: 1.2,
              fontWeight: 700,
              marginBottom: '6px',
            }}
          >
            <span data-export-pill-text="-3px">Periodo: {periodLabel}</span>
          </div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>
            Emitido el {formatDateShort(receipt.issuedDate)}
          </div>
        </div>
      </div>

      {/* Parties & Payment Metadata */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.15fr 0.85fr',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '12px 14px',
            fontSize: '12px',
            lineHeight: 1.55,
          }}
        >
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: '#64748b',
              marginBottom: '6px',
            }}
          >
            Recibí de (Arrendatario)
          </div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
            {settings.tenantNames || 'Inquilino sin configurar'}
          </div>
          <div style={{ color: '#334155' }}>
            <strong>Inicio del periodo:</strong> {formatDateLong(dueDate)}
            {hasGraceWindow && (
              <span style={{ color: '#64748b' }}> (plazo días {settings.dueDay} al {graceDay})</span>
            )}
          </div>
          <div style={{ color: '#334155' }}>
            <strong>Fecha real de pago:</strong> {formatDateLong(receipt.paymentDate)}
          </div>
          {settings.showDaysAfterDueOnReceipt && (
            <div
              style={{
                marginTop: '4px',
                fontSize: '11.5px',
                fontWeight: 600,
                color: timing.isLate ? '#9a3412' : '#047857',
              }}
            >
              {timing.longLabel}
            </div>
          )}
        </div>

        <div
          style={{
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '12px 14px',
            fontSize: '12px',
            lineHeight: 1.55,
          }}
        >
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: '#64748b',
              marginBottom: '6px',
            }}
          >
            Detalle de Pago
          </div>
          <div style={{ color: '#334155' }}>
            <strong>Forma de pago:</strong> {receipt.paymentMethod}
          </div>
          <div style={{ color: '#334155' }}>
            <strong>Referencia:</strong> {receipt.paymentReference || 'N/A'}
          </div>
          {settings.bankInfo && (
            <div style={{ color: '#475569', marginTop: '4px', fontSize: '11px' }}>
              <strong>Cuenta de pago:</strong> {settings.bankInfo}
            </div>
          )}
          {receipt.notes && (
            <div style={{ color: '#475569', marginTop: '4px', fontSize: '11.5px' }}>
              <strong>Nota:</strong> {receipt.notes}
            </div>
          )}
        </div>
      </div>

      {/* Concepts Table */}
      <div
        style={{
          border: '1px solid #cbd5e1',
          borderRadius: '8px',
          overflow: 'hidden',
          marginBottom: '16px',
        }}
      >
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '12.5px',
          }}
        >
          <thead>
            <tr style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
              <th
                style={{
                  textAlign: 'left',
                  padding: '8px 14px 10px',
                  fontSize: '11px',
                  lineHeight: 1.15,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                Concepto
              </th>
              <th
                style={{
                  textAlign: 'right',
                  padding: '8px 14px 10px',
                  fontSize: '11px',
                  lineHeight: 1.15,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  width: '170px',
                }}
              >
                Importe
              </th>
            </tr>
          </thead>
          <tbody>
            {!isExtrasOnly && (
              <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '9px 14px', color: '#0f172a' }}>
                  {isPartial ? (
                    <>
                      Abono parcial a renta mensual de <strong>{periodLabel}</strong>
                    </>
                  ) : (
                    <>
                      Renta mensual correspondiente a <strong>{periodLabel}</strong>
                    </>
                  )}
                </td>
                <td
                  style={{
                    padding: '9px 14px',
                    textAlign: 'right',
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatCurrency(receipt.baseRent, settings.currency)}
                </td>
              </tr>
            )}
            {receipt.extraConcepts.map((extra) => (
              <tr key={extra.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '8px 14px', color: '#334155' }}>{extra.label}</td>
                <td
                  style={{
                    padding: '8px 14px',
                    textAlign: 'right',
                    fontWeight: 600,
                    color: extra.amount < 0 ? '#047857' : '#0f172a',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {extra.amount < 0 ? '-' : ''}
                  {formatCurrency(Math.abs(extra.amount), settings.currency)}
                </td>
              </tr>
            ))}
            <tr style={{ backgroundColor: '#f1f5f9' }}>
              <td style={{ padding: '10px 14px', fontWeight: 800, color: '#0f172a' }}>
                TOTAL RECIBIDO EN ESTE COMPROBANTE
              </td>
              <td
                style={{
                  padding: '10px 14px',
                  textAlign: 'right',
                  fontWeight: 800,
                  fontSize: '15px',
                  color: '#0f766e',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatCurrency(receipt.totalAmount, settings.currency)}
              </td>
            </tr>
          </tbody>
        </table>
        <div
          style={{
            backgroundColor: '#ffffff',
            borderTop: '1px solid #e2e8f0',
            padding: '7px 14px',
            fontSize: '11px',
            color: '#475569',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span>
            <strong>Cantidad con letra:</strong>{' '}
            {amountToSpanishWords(receipt.totalAmount, settings.currency)}
          </span>
          {isPartial && periodTimelineItem && (
            <span style={{ fontWeight: 700, color: periodTimelineItem.remainingBalance > 0 ? '#9a3412' : '#047857' }}>
              {periodTimelineItem.remainingBalance > 0
                ? `Saldo pendiente de ${periodLabel}: ${formatCurrency(periodTimelineItem.remainingBalance, settings.currency)}`
                : `${periodLabel} liquidado con abonos`}
            </span>
          )}
        </div>
      </div>

      {/* Account Status / Timeline Section */}
      <div
        style={{
          border: '1px solid #cbd5e1',
          borderRadius: '8px',
          padding: '12px 14px',
          backgroundColor: '#ffffff',
          marginBottom: '18px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            gap: '8px',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: '#0f172a',
            }}
          >
            Estado de cuenta de mensualidades (desde {formatMonthShortYear(settings.startMonth)})
          </div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>
            Corte al {formatDateShort(referenceDateISO)}
          </div>
        </div>

        {hiddenEarlierCount > 0 && (
          <div style={{ fontSize: '10.5px', color: '#64748b', marginBottom: '6px' }}>
            + {hiddenEarlierCount} {hiddenEarlierCount === 1 ? 'mes anterior' : 'meses anteriores'}{' '}
            {hiddenEarlierAllPaid ? '(todos liquidados)' : '(en historial previo)'}
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '6px',
            marginBottom: '10px',
          }}
        >
          {visibleItems.map((item) => {
            const isThisReceipt =
              !isCancelled && item.receipts.some((r) => r.id === receipt.id);

            let bg = '#f8fafc';
            let border = '#e2e8f0';
            let titleColor = '#0f172a';
            let badgeBg = '#e2e8f0';
            let badgeColor = '#475569';
            let badgeText = 'Próximo';
            let subText = `Inicia ${formatDateShort(item.dueDate)}`;

            if (item.status === 'paid' && item.receipt) {
              if (isThisReceipt) {
                bg = '#ecfdf5';
                border = '#059669';
                titleColor = '#065f46';
                badgeBg = '#059669';
                badgeColor = '#ffffff';
                badgeText = 'Este recibo';
              } else {
                bg = '#f0fdf4';
                border = '#bbf7d0';
                titleColor = '#166534';
                badgeBg = '#dcfce7';
                badgeColor = '#166534';
                badgeText = 'Pagado';
              }
              subText =
                item.receipts.length > 1
                  ? `${item.receipts.length} pagos · Últ. ${formatDateShort(item.receipt.paymentDate)}`
                  : `${formatDateShort(item.receipt.paymentDate)} · ${item.receipt.folio}`;
            } else if (item.status === 'partial' && item.receipt) {
              bg = '#eff6ff';
              border = isThisReceipt ? '#1d4ed8' : '#93c5fd';
              titleColor = '#1e3a8a';
              badgeBg = isThisReceipt ? '#1d4ed8' : '#dbeafe';
              badgeColor = isThisReceipt ? '#ffffff' : '#1e3a8a';
              badgeText = 'Parcial';
              subText = `Resta ${formatCurrency(item.remainingBalance, settings.currency)}`;
            } else if (item.status === 'in_grace') {
              bg = '#f0fdfa';
              border = '#99f6e4';
              titleColor = '#115e59';
              badgeBg = '#ccfbf1';
              badgeColor = '#115e59';
              badgeText = 'En plazo';
              subText = `Plazo al ${formatDateShort(item.graceDate)}`;
            } else if (item.status === 'pending_overdue') {
              bg = '#fff7ed';
              border = '#fdba74';
              titleColor = '#9a3412';
              badgeBg = '#ffedd5';
              badgeColor = '#9a3412';
              badgeText = 'Pendiente';
              subText = `Venció ${formatDateShort(item.graceDate)}`;
            }

            return (
              <div
                key={item.period}
                style={{
                  backgroundColor: bg,
                  border: `${isThisReceipt ? '1.5px' : '1px'} solid ${border}`,
                  borderRadius: '6px',
                  padding: '7px 8px 9px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '4px',
                    marginBottom: '5px',
                  }}
                >
                  <span style={{ fontSize: '11px', lineHeight: 1.2, fontWeight: 700, color: titleColor }}>
                    {formatMonthShortYear(item.period)}
                  </span>
                  <span
                    style={{
                      display: 'inline-block',
                      fontSize: '9px',
                      lineHeight: 1.15,
                      fontWeight: 700,
                      backgroundColor: badgeBg,
                      color: badgeColor,
                      padding: '3px 6px',
                      borderRadius: '4px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span data-export-pill-text="-3px">{badgeText}</span>
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '9px',
                    lineHeight: 1.35,
                    color: '#475569',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {subText}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            backgroundColor: timeline.pendingPeriods.length > 0 ? '#fffbeb' : '#f0fdf4',
            border: `1px solid ${timeline.pendingPeriods.length > 0 ? '#fde68a' : '#bbf7d0'}`,
            borderRadius: '6px',
            padding: '8px 12px',
            fontSize: '11.5px',
          }}
        >
          <div style={{ color: '#1e293b' }}>
            <strong>Último mes liquidado:</strong>{' '}
            {timeline.latestPaidPeriod ? formatMonthYear(timeline.latestPaidPeriod) : 'Ninguno aún'}
          </div>
          <div
            style={{
              fontWeight: 700,
              color: timeline.pendingPeriods.length > 0 ? '#9a3412' : '#166534',
            }}
          >
            {timeline.pendingPeriods.length > 0 ? (
              <>
                Pendiente al corte: {pendingSummaryLabels.join(', ')}
              </>
            ) : (
              'Al corriente · Sin meses pendientes'
            )}
          </div>
        </div>
      </div>

      {/* Signature & Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '24px',
          paddingTop: '4px',
        }}
      >
        <div style={{ flex: 1, fontSize: '9.5px', color: '#64748b', lineHeight: 1.45 }}>
          {settings.contractNote && (
            <div style={{ marginBottom: '3px', color: '#475569' }}>{settings.contractNote}</div>
          )}
          <div>{settings.footerNote}</div>
        </div>

        <div style={{ width: '210px', textAlign: 'center' }}>
          <div
            style={{
              height: '48px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              marginBottom: '4px',
            }}
          >
            {settings.signatureDataUrl && (
              <img
                src={settings.signatureDataUrl}
                alt="Firma del arrendador"
                style={{
                  maxHeight: '46px',
                  maxWidth: '185px',
                  objectFit: 'contain',
                }}
              />
            )}
          </div>
          <div
            style={{
              borderTop: '1px solid #334155',
              paddingTop: '4px',
              fontSize: '11px',
              fontWeight: 700,
              color: '#0f172a',
            }}
          >
            {settings.landlordName || 'Firma del arrendador'}
          </div>
          <div style={{ fontSize: '9.5px', color: '#64748b' }}>Arrendador</div>
        </div>
      </div>
    </div>
  );
};
