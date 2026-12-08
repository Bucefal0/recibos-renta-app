import { CurrencyCode } from '../types';

const UNITS = [
  '',
  'UN',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
];

const TEENS = [
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
];

const TENS = [
  '',
  '',
  'VEINTE',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA',
];

const TWENTIES = [
  'VEINTE',
  'VEINTIÚN',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE',
];

const HUNDREDS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
];

function convertBelowThousand(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'CIEN';

  const h = Math.floor(n / 100);
  const remainder = n % 100;
  const parts: string[] = [];

  if (h > 0) parts.push(HUNDREDS[h]);

  if (remainder > 0) {
    if (remainder < 10) {
      parts.push(UNITS[remainder]);
    } else if (remainder < 20) {
      parts.push(TEENS[remainder - 10]);
    } else if (remainder < 30) {
      parts.push(TWENTIES[remainder - 20]);
    } else {
      const t = Math.floor(remainder / 10);
      const u = remainder % 10;
      if (u === 0) {
        parts.push(TENS[t]);
      } else {
        parts.push(`${TENS[t]} Y ${UNITS[u]}`);
      }
    }
  }

  return parts.join(' ');
}

function integerToSpanishWords(n: number): string {
  if (n === 0) return 'CERO';

  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const rest = n % 1_000;
  const parts: string[] = [];

  if (millions > 0) {
    if (millions === 1) {
      parts.push('UN MILLÓN');
    } else {
      parts.push(`${convertBelowThousand(millions)} MILLONES`);
    }
    if (thousands === 0 && rest === 0) {
      parts.push('DE');
    }
  }

  if (thousands > 0) {
    if (thousands === 1) {
      parts.push('MIL');
    } else {
      parts.push(`${convertBelowThousand(thousands)} MIL`);
    }
  }

  if (rest > 0) {
    parts.push(convertBelowThousand(rest));
  }

  return parts.join(' ').trim();
}

const CURRENCY_WORDING: Record<
  CurrencyCode,
  { singular: string; plural: string; suffix: string }
> = {
  MXN: { singular: 'PESO', plural: 'PESOS', suffix: 'M.N.' },
  USD: { singular: 'DÓLAR', plural: 'DÓLARES', suffix: 'USD' },
  EUR: { singular: 'EURO', plural: 'EUROS', suffix: 'EUR' },
  COP: { singular: 'PESO', plural: 'PESOS', suffix: 'COP' },
  ARS: { singular: 'PESO', plural: 'PESOS', suffix: 'ARS' },
  CLP: { singular: 'PESO', plural: 'PESOS', suffix: 'CLP' },
};

export function amountToSpanishWords(
  amount: number,
  currency: CurrencyCode = 'MXN',
): string {
  const safeAmount = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const totalCents = Math.round(safeAmount * 100);
  const integerPart = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const centsStr = String(cents).padStart(2, '0');

  const words = integerToSpanishWords(integerPart);
  const cfg = CURRENCY_WORDING[currency] ?? CURRENCY_WORDING.MXN;
  const unit = integerPart === 1 ? cfg.singular : cfg.plural;

  return `${words} ${unit} ${centsStr}/100 ${cfg.suffix}`;
}
