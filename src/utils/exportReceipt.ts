import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Receipt } from '../types';
import { formatMonthShortYear } from './periods';

function buildBaseFilename(receipt: Receipt): string {
  const periodSlug = formatMonthShortYear(receipt.period).replace(/\s+/g, '-');
  const safeFolio = receipt.folio.replace(/[^A-Za-z0-9_-]/g, '-');
  return `${safeFolio}_${periodSlug}`;
}

async function captureElementCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
  return html2canvas(element, {
    scale: 2.5,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    width: element.offsetWidth,
    height: element.offsetHeight,
  });
}

function addCanvasToLetterPdfPage(pdf: jsPDF, canvas: HTMLCanvasElement): void {
  // US Letter in mm: 215.9 x 279.4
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

export async function downloadReceiptAsPng(
  element: HTMLElement,
  receipt: Receipt,
): Promise<string> {
  const canvas = await captureElementCanvas(element);
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const filename = `${buildBaseFilename(receipt)}.png`;

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return filename;
}

export async function downloadReceiptAsPdf(
  element: HTMLElement,
  receipt: Receipt,
): Promise<string> {
  const canvas = await captureElementCanvas(element);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
    compress: true,
  });

  addCanvasToLetterPdfPage(pdf, canvas);
  const filename = `${buildBaseFilename(receipt)}.pdf`;
  pdf.save(filename);
  return filename;
}

export async function downloadElementsAsCombinedPdf(
  elements: HTMLElement[],
  filename = 'Recibos-de-Renta.pdf',
): Promise<void> {
  if (elements.length === 0) return;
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
