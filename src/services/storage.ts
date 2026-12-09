import { AppData, GitHubSyncConfig, LeaseSettings } from '../types';

const DATA_STORAGE_KEY = 'recibos_renta_app_data_v1';
const GITHUB_CONFIG_KEY = 'recibos_renta_github_config_v1';
const DIRTY_SYNC_KEY = 'recibos_renta_dirty_sync_v1';

export const DEFAULT_SETTINGS: LeaseSettings = {
  landlordName: '',
  landlordPhone: '',
  landlordEmail: '',
  tenantNames: '',
  tenantPhone: '',
  propertyAddress: '',
  bankInfo: '',
  monthlyRent: 0,
  currency: 'MXN',
  dueDay: 1,
  graceDay: 5,
  startMonth: '2026-06',
  contractEndMonth: '2027-05',
  receiptPrefix: 'REC',
  nextFolioNumber: 1,
  signatureDataUrl: null,
  showDaysAfterDueOnReceipt: true,
  footerNote:
    'Este recibo acredita únicamente el pago del importe y periodo señalados; el pago de un mes no presume la liquidación de mensualidades anteriores o posteriores. Comprobante interno sin validez fiscal (CFDI).',
  contractNote:
    'Pago mensual adelantado el día 1 de cada mes (plazo sin mora: primeros 5 días naturales).',
  internalLeaseNotes: '',
};

export const DEFAULT_GITHUB_CONFIG: GitHubSyncConfig = {
  owner: '',
  repo: '',
  branch: 'main',
  path: 'data/recibos-renta.json',
  token: '',
  autoSync: true,
};

export function createInitialAppData(): AppData {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS },
    receipts: [],
  };
}

export function loadLocalAppData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) return createInitialAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      version: 1,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
      },
      receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
    };
  } catch {
    return createInitialAppData();
  }
}

export function saveLocalAppData(data: AppData): void {
  try {
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors cleanly; user still has export/GitHub sync.
  }
}

export function loadDirtySyncFlag(): boolean {
  try {
    return localStorage.getItem(DIRTY_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveDirtySyncFlag(dirty: boolean): void {
  try {
    if (dirty) {
      localStorage.setItem(DIRTY_SYNC_KEY, '1');
    } else {
      localStorage.removeItem(DIRTY_SYNC_KEY);
    }
  } catch {
    // Ignore.
  }
}

export function loadGitHubConfig(): GitHubSyncConfig {
  try {
    const raw = localStorage.getItem(GITHUB_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_GITHUB_CONFIG };
    const parsed = JSON.parse(raw) as Partial<GitHubSyncConfig>;
    return {
      ...DEFAULT_GITHUB_CONFIG,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_GITHUB_CONFIG };
  }
}

export function saveGitHubConfig(config: GitHubSyncConfig): void {
  try {
    localStorage.setItem(GITHUB_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors cleanly.
  }
}

export function clearGitHubConfig(): void {
  try {
    localStorage.removeItem(GITHUB_CONFIG_KEY);
  } catch {
    // Ignore.
  }
}

export function isGitHubConfigReady(config: GitHubSyncConfig): boolean {
  return Boolean(
    config.owner.trim() &&
      config.repo.trim() &&
      config.path.trim() &&
      config.token.trim(),
  );
}

export function isPristineAppData(data: AppData): boolean {
  return (
    data.receipts.length === 0 &&
    !data.settings.landlordName.trim() &&
    !data.settings.tenantNames.trim() &&
    !data.settings.propertyAddress.trim() &&
    data.settings.monthlyRent === 0
  );
}

export function parseImportedAppData(rawJson: string): AppData {
  const parsed = JSON.parse(rawJson) as Partial<AppData>;
  if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.receipts)) {
    throw new Error('El archivo no corresponde a un respaldo válido de Recibos de Renta.');
  }
  return {
    version: 1,
    updatedAt: parsed.updatedAt || new Date().toISOString(),
    settings: {
      ...DEFAULT_SETTINGS,
      ...parsed.settings,
    },
    receipts: parsed.receipts,
  };
}
