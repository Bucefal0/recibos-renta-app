import React, { useState } from 'react';
import { Check, Save } from 'lucide-react';
import { CurrencyCode, LeaseSettings } from '../types';
import { SignaturePad } from './SignaturePad';

interface SettingsViewProps {
  settings: LeaseSettings;
  onSave: (next: LeaseSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onSave }) => {
  const [form, setForm] = useState<LeaseSettings>({ ...settings });
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      dueDay: Math.min(31, Math.max(1, Number(form.dueDay) || 1)),
      monthlyRent: Math.max(0, Number(form.monthlyRent) || 0),
      nextFolioNumber: Math.max(1, Number(form.nextFolioNumber) || 1),
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-stone-900">Datos del inmueble y partes</h2>
          <p className="text-xs text-stone-500">
            Se llenan una sola vez para que cada recibo salga listo automáticamente.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Tu nombre (Arrendador)
            </label>
            <input
              type="text"
              required
              value={form.landlordName}
              onChange={(e) => setForm({ ...form, landlordName: e.target.value })}
              placeholder="Ej. Alberto Aguirre"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nombre(s) del o los inquilinos
            </label>
            <input
              type="text"
              required
              value={form.tenantNames}
              onChange={(e) => setForm({ ...form, tenantNames: e.target.value })}
              placeholder="Ej. Nombre(s) de quienes rentan"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Dirección de la casa en renta
            </label>
            <input
              type="text"
              required
              value={form.propertyAddress}
              onChange={(e) => setForm({ ...form, propertyAddress: e.target.value })}
              placeholder="Calle, número, colonia y ciudad"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              WhatsApp del inquilino (opcional)
            </label>
            <input
              type="text"
              value={form.tenantPhone}
              onChange={(e) => setForm({ ...form, tenantPhone: e.target.value })}
              placeholder="Ej. 5215512345678 (para abrir chat directo)"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Tu teléfono / contacto (opcional)
            </label>
            <input
              type="text"
              value={form.landlordPhone}
              onChange={(e) => setForm({ ...form, landlordPhone: e.target.value })}
              placeholder="Opcional en el encabezado del recibo"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Cuenta / CLABE para transferencias (opcional)
            </label>
            <input
              type="text"
              value={form.bankInfo || ''}
              onChange={(e) => setForm({ ...form, bankInfo: e.target.value })}
              placeholder="Ej. Banco · CLABE · Titular (aparece en el detalle de pago)"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-stone-900">Reglas de cobro y folios</h2>
          <p className="text-xs text-stone-500">
            Define desde qué mes se lleva el historial y qué día de cada mes vence la renta.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Renta mensual
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={form.monthlyRent || ''}
              onChange={(e) => setForm({ ...form, monthlyRent: parseFloat(e.target.value) || 0 })}
              placeholder="Ej. 10000"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Moneda</label>
            <select
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm bg-white"
            >
              <option value="MXN">MXN (Pesos mexicanos)</option>
              <option value="USD">USD (Dólares)</option>
              <option value="EUR">EUR (Euros)</option>
              <option value="COP">COP (Pesos colombianos)</option>
              <option value="ARS">ARS (Pesos argentinos)</option>
              <option value="CLP">CLP (Pesos chilenos)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Día de cobro del mes
            </label>
            <input
              type="number"
              min="1"
              max="31"
              required
              value={form.dueDay}
              onChange={(e) => setForm({ ...form, dueDay: parseInt(e.target.value, 10) || 1 })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Inicio de control (Mes inicial)
            </label>
            <input
              type="month"
              required
              value={form.startMonth}
              onChange={(e) => setForm({ ...form, startMonth: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Prefijo de folio
            </label>
            <input
              type="text"
              required
              value={form.receiptPrefix}
              onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Siguiente número de folio
            </label>
            <input
              type="number"
              min="1"
              required
              value={form.nextFolioNumber}
              onChange={(e) =>
                setForm({ ...form, nextFolioNumber: parseInt(e.target.value, 10) || 1 })
              }
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.showDaysAfterDueOnReceipt}
            onChange={(e) =>
              setForm({ ...form, showDaysAfterDueOnReceipt: e.target.checked })
            }
            className="rounded border-stone-300 text-teal-700"
          />
          Mostrar en el recibo cuántos días después del día de cobro se realizó el pago
        </label>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nota breve del acuerdo (aparece al pie del recibo)
            </label>
            <input
              type="text"
              value={form.contractNote}
              onChange={(e) => setForm({ ...form, contractNote: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Leyenda legal / aclaratoria
            </label>
            <input
              type="text"
              value={form.footerNote}
              onChange={(e) => setForm({ ...form, footerNote: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-stone-900">Firma en los recibos (opcional)</h2>
          <p className="text-xs text-stone-500">
            Aparecerá automáticamente encima de tu nombre en cada PDF o imagen.
          </p>
        </div>
        <SignaturePad
          value={form.signatureDataUrl}
          onChange={(dataUrl) => setForm({ ...form, signatureDataUrl: dataUrl })}
        />
      </div>

      <div className="flex items-center justify-end gap-3">
        {savedBanner && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Check className="w-4 h-4" />
            Configuración guardada
          </span>
        )}
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-teal-700 text-white hover:bg-teal-800 shadow-sm"
        >
          <Save className="w-4 h-4" />
          Guardar configuración
        </button>
      </div>
    </form>
  );
};
