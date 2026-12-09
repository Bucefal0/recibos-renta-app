export type PaymentMethod =
  | 'Transferencia / SPEI'
  | 'Efectivo'
  | 'Depósito bancario'
  | 'Otro';

export type DeliveryChannel = 'WhatsApp' | 'Correo' | 'Impreso / Otro';

export type CurrencyCode = 'MXN' | 'USD' | 'EUR' | 'COP' | 'ARS' | 'CLP';

export type PaymentKind = 'full' | 'partial';

export interface ExtraConcept {
  id: string;
  label: string;
  amount: number;
}

export interface ReceiptDelivery {
  sent: boolean;
  channel?: DeliveryChannel;
  sentAt?: string;
  note?: string;
}

export interface Receipt {
  id: string;
  folio: string;
  period: string; // YYYY-MM
  dueDate: string; // YYYY-MM-DD (inicio de cobro, ej. día 1)
  paymentDate: string; // YYYY-MM-DD
  issuedDate: string; // YYYY-MM-DD
  paymentKind?: PaymentKind; // 'full' (default) | 'partial' (abono)
  expectedMonthlyRent?: number; // renta mensual pactada para ese periodo al momento de abonar
  baseRent: number; // monto aplicado a la renta del periodo
  extraConcepts: ExtraConcept[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  notes: string;
  status: 'active' | 'cancelled';
  cancellationReason?: string;
  cancelledAt?: string;
  delivery: ReceiptDelivery;
  createdAt: string;
  updatedAt: string;
}

export interface LeaseSettings {
  landlordName: string;
  landlordPhone: string;
  landlordEmail: string;
  tenantNames: string;
  tenantPhone: string;
  propertyAddress: string;
  bankInfo?: string;
  monthlyRent: number;
  currency: CurrencyCode;
  dueDay: number; // Día de inicio de cobro (ej. 1)
  graceDay?: number; // Último día sin mora según contrato (ej. 5)
  startMonth: string; // YYYY-MM
  contractEndMonth?: string; // YYYY-MM (ej. 2027-05)
  receiptPrefix: string;
  nextFolioNumber: number;
  signatureDataUrl: string | null;
  showDaysAfterDueOnReceipt: boolean;
  footerNote: string;
  contractNote: string;
  internalLeaseNotes?: string; // Notas internas privadas (no salen en el recibo)
}

export interface AppData {
  version: 1;
  updatedAt: string;
  settings: LeaseSettings;
  receipts: Receipt[];
}

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  token: string;
  autoSync: boolean;
  lastKnownSha?: string;
  lastSyncedAt?: string;
}

export type MonthStatusKind =
  | 'paid'
  | 'partial'
  | 'in_grace'
  | 'pending_overdue'
  | 'upcoming';

export interface MonthTimelineItem {
  period: string; // YYYY-MM
  dueDate: string; // YYYY-MM-DD (día dueDay)
  graceDate: string; // YYYY-MM-DD (día max(dueDay, graceDay))
  status: MonthStatusKind;
  receipt?: Receipt; // recibo principal o más reciente del mes
  receipts: Receipt[]; // todos los recibos activos del mes (útil para abonos)
  expectedRent: number;
  paidRentAmount: number; // suma de baseRent abonada al mes
  totalCollectedForPeriod: number; // suma de totalAmount (incluyendo extras)
  remainingBalance: number; // saldo pendiente de renta del mes
  daysAfterDue?: number; // respecto a dueDate (día 1)
  daysAfterGrace?: number; // respecto a graceDate (día 5)
  daysSinceGrace?: number; // días de mora transcurridos si sigue pendiente
}

export interface AccountTimelineSummary {
  items: MonthTimelineItem[];
  paidCount: number;
  partialCount: number;
  inGraceCount: number;
  pendingOverdueCount: number;
  upcomingCount: number;
  pendingPeriods: string[]; // incluye meses pendientes vencidos, en plazo o con saldo parcial
  overduePeriods: string[]; // meses con plazo vencido o saldo parcial vencido
  latestPaidPeriod?: string;
  totalCollected: number;
  totalPendingBalance: number;
  nextSuggestedPeriod: string;
}
