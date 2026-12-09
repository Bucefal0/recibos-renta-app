import { AccountTimelineSummary, LeaseSettings, Receipt } from '../types';
import {
  formatCurrency,
  formatDateLong,
  formatMonthYear,
} from './periods';

export function buildReceiptWhatsAppMessage(
  receipt: Receipt,
  settings: LeaseSettings,
  timeline: AccountTimelineSummary,
): string {
  const periodLabel = formatMonthYear(receipt.period);
  const paymentDateLabel = formatDateLong(receipt.paymentDate);
  const amountLabel = formatCurrency(receipt.totalAmount, settings.currency);
  const isPartial = receipt.paymentKind === 'partial';
  const periodItem = timeline.items.find((i) => i.period === receipt.period);

  const lines: string[] = [
    `Hola${settings.tenantNames ? ` ${settings.tenantNames}` : ''}, te comparto el recibo de ${isPartial ? 'abono' : 'pago'} de renta:`,
    '',
    `• Folio: ${receipt.folio}`,
    `• Periodo: ${periodLabel}${isPartial ? ' (Abono parcial)' : ''}`,
    `• Monto recibido: ${amountLabel}`,
    `• Fecha de pago: ${paymentDateLabel}`,
    `• Método: ${receipt.paymentMethod}${receipt.paymentReference ? ` (Ref. ${receipt.paymentReference})` : ''}`,
  ];

  if (periodItem && periodItem.status === 'partial' && periodItem.remainingBalance > 0) {
    lines.push(
      `• Saldo restante de ${periodLabel}: ${formatCurrency(periodItem.remainingBalance, settings.currency)}`,
    );
  }

  if (settings.propertyAddress) {
    lines.push(`• Inmueble: ${settings.propertyAddress}`);
  }

  lines.push('');
  if (timeline.pendingPeriods.length === 0) {
    lines.push('Estado de cuenta al día de hoy: Al corriente (sin meses pendientes).');
  } else {
    const pendingDetails = timeline.pendingPeriods
      .map((p) => {
        const item = timeline.items.find((i) => i.period === p);
        if (item?.status === 'partial') {
          return `${formatMonthYear(p)} (resta ${formatCurrency(item.remainingBalance, settings.currency)})`;
        }
        return formatMonthYear(p);
      })
      .join(', ');
    lines.push(
      `Estado de cuenta al día de hoy: Último mes liquidado ${timeline.latestPaidPeriod ? formatMonthYear(timeline.latestPaidPeriod) : 'ninguno aún'}. Pendiente: ${pendingDetails}.`,
    );
  }

  return lines.join('\n');
}

export function buildAccountStatementWhatsAppMessage(
  settings: LeaseSettings,
  timeline: AccountTimelineSummary,
  referenceDateISO: string,
): string {
  const lines: string[] = [
    `Hola${settings.tenantNames ? ` ${settings.tenantNames}` : ''}, te comparto el resumen de estado de cuenta de renta (${settings.propertyAddress || 'casa habitación'}) al ${formatDateLong(referenceDateISO)}:`,
    '',
    `• Meses liquidados: ${timeline.paidCount}`,
    `• Último mes liquidado: ${timeline.latestPaidPeriod ? formatMonthYear(timeline.latestPaidPeriod) : 'Ninguno aún'}`,
  ];

  if (timeline.pendingPeriods.length === 0) {
    lines.push('• Estatus actual: Al corriente (sin meses pendientes).');
  } else {
    const pendingDetails = timeline.pendingPeriods
      .map((p) => {
        const item = timeline.items.find((i) => i.period === p);
        if (item?.status === 'partial') {
          return `${formatMonthYear(p)} (abonado ${formatCurrency(item.paidRentAmount, settings.currency)}, resta ${formatCurrency(item.remainingBalance, settings.currency)})`;
        }
        return formatMonthYear(p);
      })
      .join(', ');
    lines.push(`• Pendiente a la fecha: ${pendingDetails}`);
    if (timeline.totalPendingBalance > 0) {
      lines.push(
        `• Saldo pendiente acumulado: ${formatCurrency(timeline.totalPendingBalance, settings.currency)}`,
      );
    }
  }

  if (settings.bankInfo) {
    lines.push('', `Cuenta para transferencia: ${settings.bankInfo}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(phone: string | undefined, message: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const encoded = encodeURIComponent(message);
  if (digits.length >= 10) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}
