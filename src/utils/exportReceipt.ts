import type { jsPDF as JsPDFType } from 'jspdf';
import { Receipt } from '../types';
import { formatMonthShortYear } from './periods';

function buildBaseFilename(receipt: Receipt): string {
  const periodSlug = formatMonthShortYear(receipt.period).replace(/\s+/g, '-');
  const safeFolio = receipt.folio.replace(/[^A-Za-z0-9_-]/g, '-');
  return `${safeFolio}_${periodSlug}`;
}

export async function captureElementCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
  const { default: html2canvas } = await import('html2canvas');
  return html2canvas(element, {
    scale: 2.5,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    width: element.offsetWidth,
    height: element.offsetHeight,
    onclone: (clonedDoc) => {
      clonedDoc.querySelectorAll<HTMLElement>('[data-export-pill-text]').forEach((el) => {
        const offset = el.getAttribute('data-export-pill-text') || '-3px';
        el.style.display = 'inline-block';
        el.style.position = 'relative';
        el.style.top = offset;
      });
    },
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo generar la imagen PNG.'));
    }, 'image/png');
  });
}

export async function copyElementImageToClipboard(element: HTMLElement): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Tu navegador no soporta copiar imágenes directo al portapapeles.');
  }

  const blobPromise = captureElementCanvas(element).then(canvasToBlob);

  try {
    // Passing Promise<Blob> directly keeps user-activation gesture alive in Safari/WebKit
    const item = new ClipboardItem({ 'image/png': blobPromise });
    await navigator.clipboard.write([item]);
  } catch {
    const resolvedBlob = await blobPromise;
    const fallbackItem = new ClipboardItem({ 'image/png': resolvedBlob });
    await navigator.clipboard.write([fallbackItem]);
  }
}

function addCanvasToLetterPdfPage(pdf: JsPDFType, canvas: HTMLCanvasElement): void {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2;

  const imgRatio = canvas.width / canvas.height;
  let drawW = maxW;
  let drawH = drawW / imgRatio;

  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * imgRatio;
  }

  const x = (pageWidth - drawW) / 2;
  const y = margin;
  const imgData = canvas.toDataURL('image/png', 1.0);
  pdf.addImage(imgData, 'PNG', x, y, drawW, drawH, undefined, 'FAST');
}

export async function downloadElementAsPng(
  element: HTMLElement,
  filename: string,
): Promise<string> {
  const canvas = await captureElementCanvas(element);
  const dataUrl = canvas.toDataURL('image/png', 1.0);

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return filename;
}

export async function downloadElementAsPdf(
  element: HTMLElement,
  filename: string,
): Promise<string> {
  const [{ jsPDF }, canvas] = await Promise.all([
    import('jspdf'),
    captureElementCanvas(element),
  ]);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
    compress: true,
  });

  addCanvasToLetterPdfPage(pdf, canvas);
  pdf.save(filename);
  return filename;
}

export async function downloadReceiptAsPng(
  element: HTMLElement,
  receipt: Receipt,
): Promise<string> {
  return downloadElementAsPng(element, `${buildBaseFilename(receipt)}.png`);
}

export async function downloadReceiptAsPdf(
  element: HTMLElement,
  receipt: Receipt,
): Promise<string> {
  return downloadElementAsPdf(element, `${buildBaseFilename(receipt)}.pdf`);
}

export async function downloadElementsAsCombinedPdf(
  elements: HTMLElement[],
  filename = 'Recibos-de-Renta.pdf',
): Promise<void> {
  if (elements.length === 0) return;
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
    compress: true,
  });

  for (let i = 0; i < elements.length; i += 1) {
    if (i > 0) pdf.addPage('letter', 'portrait');
    const canvas = await captureElementCanvas(elements[i]);
    addCanvasToLetterPdfPage(pdf, canvas);
  }

  pdf.save(filename);
}
