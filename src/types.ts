export type PaymentMethod =
  | 'Transferencia / SPEI'
  | 'Efectivo'
  | 'Depósito bancario'
  | 'Otro';

export type DeliveryChannel = 'WhatsApp' | 'Correo' | 'Impreso / Otro';

export type CurrencyCode = 'MXN' | 'USD' | 'EUR' | 'COP' | 'ARS' | 'CLP';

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
  dueDate: string; // YYYY-MM-DD
  paymentDate: string; // YYYY-MM-DD
  issuedDate: string; // YYYY-MM-DD
  baseRent: number;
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
  dueDay: number;
  startMonth: string; // YYYY-MM
  receiptPrefix: string;
  nextFolioNumber: number;
  signatureDataUrl: string | null;
  showDaysAfterDueOnReceipt: boolean;
  footerNote: string;
  contractNote: string;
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

export type MonthStatusKind = 'paid' | 'pending_overdue' | 'upcoming';

export interface MonthTimelineItem {
  period: string; // YYYY-MM
  dueDate: string; // YYYY-MM-DD
  status: MonthStatusKind;
  receipt?: Receipt;
  daysAfterDue?: number;
  daysSinceDue?: number;
}

export interface AccountTimelineSummary {
  items: MonthTimelineItem[];
  paidCount: number;
  pendingOverdueCount: number;
  upcomingCount: number;
  pendingPeriods: string[];
  latestPaidPeriod?: string;
  totalCollected: number;
  nextSuggestedPeriod: string;
}
