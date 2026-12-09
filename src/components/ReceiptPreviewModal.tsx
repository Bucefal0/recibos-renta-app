import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  FileDown,
  Image as ImageIcon,
  MessageCircle,
  Pencil,
  Printer,
  Send,
  X,
} from 'lucide-react';
import {
  AccountTimelineSummary,
  DeliveryChannel,
  LeaseSettings,
  Receipt,
} from '../types';
import {
  copyElementImageToClipboard,
  downloadReceiptAsPdf,
  downloadReceiptAsPng,
} from '../utils/exportReceipt';
import {
  buildAccountTimeline,
  endOfPeriodISO,
  formatMonthYear,
  formatTimestampShort,
  getTodayLocalISO,
} from '../utils/periods';
import { buildReceiptWhatsAppMessage, buildWhatsAppShareUrl } from '../utils/whatsapp';
import { ReceiptDocument } from './ReceiptDocument';

interface ReceiptPreviewModalProps {
  receipt: Receipt;
  allReceipts: Receipt[];
  settings: LeaseSettings;
  currentTimeline: AccountTimelineSummary;
  onClose: () => void;
  onEdit: (receipt: Receipt) => void;
  onMarkSent: (receiptId: string, channel: DeliveryChannel, note?: string) => void;
  onMarkUnsent: (receiptId: string) => void;
}

const SHEET_WIDTH = 760;

export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  receipt,
  allReceipts,
  settings,
  currentTimeline,
  onClose,
  onEdit,
  onMarkSent,
  onMarkUnsent,
}) => {
  const captureRef = useRef<HTMLDivElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const previewSheetRef = useRef<HTMLDivElement | null>(null);

  const [previewScale, setPreviewScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(960);
  const [cutoffMode, setCutoffMode] = useState<'today' | 'receipt'>('today');

  const [exporting, setExporting] = useState<'pdf' | 'png' | 'copy' | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [deliveryChannel, setDeliveryChannel] = useState<DeliveryChannel>(
    receipt.delivery.channel || 'WhatsApp',
  );
  const [deliveryNote, setDeliveryNote] = useState(receipt.delivery.note || '');
  const [toast, setToast] = useState<string | null>(null);

  const todayISO = getTodayLocalISO();

  const { activeTimeline, effectiveRefISO } = useMemo(() => {
    if (cutoffMode === 'today') {
      return { activeTimeline: currentTimeline, effectiveRefISO: todayISO };
    }
    const periodEnd = endOfPeriodISO(receipt.period);
    const historicalISO =
      receipt.paymentDate > periodEnd ? receipt.paymentDate : receipt.paymentDate || periodEnd;
    return {
      activeTimeline: buildAccountTimeline(allReceipts, settings, historicalISO, historicalISO),
      effectiveRefISO: historicalISO,
    };
  }, [cutoffMode, currentTimeline, todayISO, receipt, allReceipts, settings]);

  useEffect(() => {
    const updateScale = () => {
      const container = previewContainerRef.current;
      const sheet = previewSheetRef.current;
      if (container) {
        const available = container.clientWidth;
        if (available > 0) {
          setPreviewScale(Math.min(1, available / SHEET_WIDTH));
        }
      }
      if (sheet) {
        setSheetHeight(sheet.offsetHeight || 960);
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    if (previewContainerRef.current) observer.observe(previewContainerRef.current);
    if (previewSheetRef.current) observer.observe(previewSheetRef.current);
    window.addEventListener('resize', updateScale);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [receipt, settings, activeTimeline]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleCopyImage = async () => {
    if (!captureRef.current) return;
    setExporting('copy');
    try {
      await copyElementImageToClipboard(captureRef.current);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 2600);
      showToast('Imagen copiada al portapapeles. Pégala con Cmd+V (o Ctrl+V) en WhatsApp.');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'No se pudo copiar directo; usa "Descargar Imagen (PNG)".',
      );
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!captureRef.current) return;
    setExporting('pdf');
    try {
      const file = await downloadReceiptAsPdf(captureRef.current, receipt);
      showToast(`PDF descargado: ${file}`);
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPng = async () => {
    if (!captureRef.current) return;
    setExporting('png');
    try {
      const file = await downloadReceiptAsPng(captureRef.current, receipt);
      showToast(`Imagen PNG descargada: ${file}`);
    } finally {
      setExporting(null);
    }
  };

  const handleCopyWhatsAppText = async () => {
    const text = buildReceiptWhatsAppMessage(receipt, settings, activeTimeline);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
      showToast('Mensaje copiado al portapapeles.');
    } catch {
      showToast('No se pudo copiar automáticamente; usa el botón de WhatsApp.');
    }
  };

  const handleOpenWhatsApp = () => {
    const text = buildReceiptWhatsAppMessage(receipt, settings, activeTimeline);
    const url = buildWhatsAppShareUrl(settings.tenantPhone, text);
    window.open(url, '_blank', 'noopener,noreferrer');
    if (!receipt.delivery.sent) {
      onMarkSent(receipt.id, 'WhatsApp', deliveryNote);
      setDeliveryChannel('WhatsApp');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-3 sm:p-5 overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Off-screen unscaled render target for crisp PNG/PDF/Clipboard capture */}
      <div
        aria-hidden="true"
        className="no-print"
        style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none' }}
      >
        <div ref={captureRef}>
          <ReceiptDocument
            receipt={receipt}
            settings={settings}
            timeline={activeTimeline}
            referenceDateISO={effectiveRefISO}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden print:shadow-none print:border-none print:max-h-none print:overflow-visible">
        {/* Modal Top Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stone-200 bg-stone-50">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-stone-900">
                {receipt.folio} · {formatMonthYear(receipt.period)}
              </h2>
              {receipt.paymentKind === 'partial' && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                  Abono parcial
                </span>
              )}
              {receipt.delivery.sent ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Enviado ({receipt.delivery.channel || 'WhatsApp'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                  Pendiente de enviar
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Copia la imagen para pegarla directo con Cmd+V en WhatsApp, o descárgala en PNG / PDF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {receipt.status === 'active' && (
              <button
                type="button"
                onClick={() => onEdit(receipt)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyImage}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {copiedImg ? (
                <Check className="w-4 h-4" />
              ) : (
                <ClipboardCopy className="w-4 h-4" />
              )}
              {exporting === 'copy'
                ? 'Copiando...'
                : copiedImg
                  ? '¡Imagen copiada!'
                  : 'Copiar Imagen'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <ImageIcon className="w-4 h-4" />
              {exporting === 'png' ? 'Generando...' : 'PNG'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              {exporting === 'pdf' ? 'Generando...' : 'PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
              title="Imprimir"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-stone-500 hover:bg-stone-200 hover:text-stone-800"
              aria-label="Cerrar vista previa"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="no-print bg-teal-50 border-b border-teal-200 text-teal-900 px-5 py-2 text-xs font-medium flex items-center gap-2">
            <Check className="w-4 h-4 text-teal-700 shrink-0" />
            {toast}
          </div>
        )}

        {/* Body: Preview + Delivery Log */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-stone-100 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-5 items-start print:bg-white print:p-0 print:block print:overflow-visible">
          {/* Preview Sheet (auto-scaled cleanly to container width) */}
          <div
            ref={previewContainerRef}
            className="min-w-0 w-full flex justify-center print:block"
          >
            <div
              className="shadow-lg rounded-sm overflow-hidden bg-white print:shadow-none print:!w-auto print:!h-auto"
              style={{
                width: `${Math.round(SHEET_WIDTH * previewScale)}px`,
                height: `${Math.round(sheetHeight * previewScale)}px`,
              }}
            >
              <div
                ref={previewSheetRef}
                className="print:!transform-none"
                style={{
                  width: `${SHEET_WIDTH}px`,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <ReceiptDocument
                  receipt={receipt}
                  settings={settings}
                  timeline={activeTimeline}
                  referenceDateISO={effectiveRefISO}
                />
              </div>
            </div>
          </div>

          {/* Delivery & Cutoff Options Sidebar */}
          <div className="no-print bg-white rounded-xl border border-stone-200 p-4 space-y-4">
            {/* Cutoff Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-stone-900">
                Corte del estado de cuenta
              </div>
              <div className="grid grid-cols-2 gap-1 bg-stone-100 p-1 rounded-lg text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCutoffMode('today')}
                  className={`py-1.5 px-2 rounded-md transition-colors ${
                    cutoffMode === 'today'
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Al día de hoy
                </button>
                <button
                  type="button"
                  onClick={() => setCutoffMode('receipt')}
                  className={`py-1.5 px-2 rounded-md transition-colors ${
                    cutoffMode === 'receipt'
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  A la fecha de pago
                </button>
              </div>
              <p className="text-[11px] text-stone-500">
                {cutoffMode === 'today'
                  ? 'Muestra cómo van hoy (ideal al enviarles comprobante).'
                  : 'Congela la tabla de meses al día en que se pagó este recibo.'}
              </p>
            </div>

            <div className="border-t border-stone-200 pt-3 space-y-2">
              <h3 className="text-xs font-bold text-stone-900">Enviar por WhatsApp</h3>
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <MessageCircle className="w-4 h-4" />
                Abrir WhatsApp con resumen
              </button>
              <button
                type="button"
                onClick={handleCopyWhatsAppText}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              >
                {copiedMsg ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedMsg ? 'Mensaje copiado' : 'Copiar texto del recibo'}
              </button>
            </div>

            <div className="border-t border-stone-200 pt-3 space-y-2.5">
              <div className="text-xs font-semibold text-stone-800">Bitácora de entrega</div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Canal de envío
                </label>
                <select
                  value={deliveryChannel}
                  onChange={(e) => setDeliveryChannel(e.target.value as DeliveryChannel)}
                  className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Correo">Correo</option>
                  <option value="Impreso / Otro">Impreso / Otro</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Nota de entrega (opcional)
                </label>
                <input
                  type="text"
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="Ej. Enviado por WhatsApp en PNG"
                  className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              {receipt.delivery.sent ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-900 space-y-1">
                  <div className="font-semibold">Registrado como enviado</div>
                  <div className="text-[11px] text-emerald-700">
                    {formatTimestampShort(receipt.delivery.sentAt)} ·{' '}
                    {receipt.delivery.channel || 'WhatsApp'}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onMarkSent(receipt.id, deliveryChannel, deliveryNote)}
                      className="text-[11px] font-semibold text-emerald-800 underline"
                    >
                      Actualizar nota
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkUnsent(receipt.id)}
                      className="text-[11px] text-stone-500 underline"
                    >
                      Desmarcar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onMarkSent(receipt.id, deliveryChannel, deliveryNote)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800"
                >
                  <Send className="w-3.5 h-3.5" />
                  Marcar como enviado hoy
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
