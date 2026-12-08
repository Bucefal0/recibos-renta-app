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

  const lines: string[] = [
    `Hola${settings.tenantNames ? ` ${settings.tenantNames}` : ''}, te comparto el recibo de pago de renta:`,
    '',
    `• Folio: ${receipt.folio}`,
    `• Mes cubierto: ${periodLabel}`,
    `• Monto recibido: ${amountLabel}`,
    `• Fecha de pago: ${paymentDateLabel}`,
    `• Método: ${receipt.paymentMethod}${receipt.paymentReference ? ` (Ref. ${receipt.paymentReference})` : ''}`,
  ];

  if (settings.propertyAddress) {
    lines.push(`• Inmueble: ${settings.propertyAddress}`);
  }

  lines.push('');
  if (timeline.pendingPeriods.length === 0) {
    lines.push('Estado de cuenta al día de hoy: Al corriente (sin meses pendientes).');
  } else {
    const pendingList = timeline.pendingPeriods.map(formatMonthYear).join(', ');
    lines.push(
      `Estado de cuenta al día de hoy: Último mes cubierto ${timeline.latestPaidPeriod ? formatMonthYear(timeline.latestPaidPeriod) : periodLabel}. Pendiente: ${pendingList}.`,
    );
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
