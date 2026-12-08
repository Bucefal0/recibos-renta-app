import { describe, expect, it } from 'vitest';
import { amountToSpanishWords } from '../numberToWords';

describe('amountToSpanishWords', () => {
  it('formats standard MXN amounts with cents', () => {
    expect(amountToSpanishWords(12500, 'MXN')).toBe('DOCE MIL QUINIENTOS PESOS 00/100 M.N.');
    expect(amountToSpanishWords(8500.5, 'MXN')).toBe(
      'OCHO MIL QUINIENTOS PESOS 50/100 M.N.',
    );
  });

  it('handles singular, 21 mil, and millions properly', () => {
    expect(amountToSpanishWords(1, 'MXN')).toBe('UN PESO 00/100 M.N.');
    expect(amountToSpanishWords(21000, 'MXN')).toBe('VEINTIÚN MIL PESOS 00/100 M.N.');
    expect(amountToSpanishWords(1000000, 'MXN')).toBe('UN MILLÓN DE PESOS 00/100 M.N.');
  });

  it('supports USD and zero', () => {
    expect(amountToSpanishWords(0, 'USD')).toBe('CERO DÓLARES 00/100 USD');
    expect(amountToSpanishWords(100, 'USD')).toBe('CIEN DÓLARES 00/100 USD');
  });
});
