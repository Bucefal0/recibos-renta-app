import React, { useState } from 'react';
import { Check, Lock, Save } from 'lucide-react';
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
    const dueDay = Math.min(31, Math.max(1, Number(form.dueDay) || 1));
    const rawGrace = form.graceDay !== undefined ? Number(form.graceDay) : dueDay;
    const graceDay = Math.min(31, Math.max(dueDay, rawGrace || dueDay));

    onSave({
      ...form,
      dueDay,
      graceDay,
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
              placeholder="Ej. Juan Alberto Aguirre Espinoza"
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
              placeholder="Ej. 5216251234567 (para abrir chat directo)"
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
          <h2 className="text-base font-bold text-stone-900">
            Reglas de cobro, plazo contractual y folios
          </h2>
          <p className="text-xs text-stone-500">
            Define la vigencia, el día de inicio de cobro y el último día sin mora según contrato.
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
              placeholder="Ej. 3500"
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
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Día cobro
              </label>
              <input
                type="number"
                min="1"
                max="31"
                required
                value={form.dueDay}
                onChange={(e) => setForm({ ...form, dueDay: parseInt(e.target.value, 10) || 1 })}
                className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label
                className="block text-xs font-semibold text-stone-700 mb-1"
                title="Último día natural sin mora según el contrato"
              >
                Límite s/mora
              </label>
              <input
                type="number"
                min={form.dueDay || 1}
                max="31"
                required
                value={form.graceDay ?? form.dueDay}
                onChange={(e) =>
                  setForm({
                    ...form,
                    graceDay: parseInt(e.target.value, 10) || form.dueDay,
                  })
                }
                className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Mes inicial de control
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
              Fin de contrato (opcional)
            </label>
            <input
              type="month"
              value={form.contractEndMonth || ''}
              onChange={(e) => setForm({ ...form, contractEndMonth: e.target.value })}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Prefijo
              </label>
              <input
                type="text"
                required
                value={form.receiptPrefix}
                onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Sig. folio
              </label>
              <input
                type="number"
                min="1"
                required
                value={form.nextFolioNumber}
                onChange={(e) =>
                  setForm({ ...form, nextFolioNumber: parseInt(e.target.value, 10) || 1 })
                }
                className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-sm"
              />
            </div>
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
          Mostrar en el recibo si el pago fue dentro del plazo contractual o cuántos días después
        </label>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nota breve del contrato (se imprime al pie del recibo)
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
              Leyenda legal / aclaratoria (se imprime al pie del recibo)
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

      {/* Private Internal Lease Notes (NOT printed on receipts) */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-teal-700" />
              Acuerdos internos del arrendamiento (privado)
            </h2>
            <p className="text-xs text-stone-500">
              Solo visible para ti en tu tablero y respaldado en tu repositorio privado.{' '}
              <strong>Nunca aparece impreso en los recibos.</strong>
            </p>
          </div>
        </div>
        <textarea
          rows={3}
          value={form.internalLeaseNotes || ''}
          onChange={(e) => setForm({ ...form, internalLeaseNotes: e.target.value })}
          placeholder="Ej. Acuerdos verbales sobre pintura, entrega del inmueble, mantenimiento, inventario..."
          className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
        />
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
