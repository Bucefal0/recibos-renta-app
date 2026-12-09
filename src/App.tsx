import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CloudUpload,
  FileText,
  Github,
  History,
  Home,
  RefreshCw,
  Settings as SettingsIcon,
} from 'lucide-react';
import { AccountStatementModal } from './components/AccountStatementModal';
import { BackfillModal } from './components/BackfillModal';
import { DashboardView } from './components/DashboardView';
import { GitHubSyncModal } from './components/GitHubSyncModal';
import { HistoryView } from './components/HistoryView';
import { ReceiptFormModal } from './components/ReceiptFormModal';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { SettingsView } from './components/SettingsView';
import {
  GitHubSyncError,
  pullFromGitHub,
  pushToGitHub,
} from './services/githubSync';
import {
  isGitHubConfigReady,
  isPristineAppData,
  loadDirtySyncFlag,
  loadGitHubConfig,
  loadLocalAppData,
  parseImportedAppData,
  saveDirtySyncFlag,
  saveGitHubConfig,
  saveLocalAppData,
} from './services/storage';
import {
  AppData,
  DeliveryChannel,
  GitHubSyncConfig,
  LeaseSettings,
  Receipt,
} from './types';
import { buildAccountTimeline } from './utils/periods';

type TabKey = 'dashboard' | 'history' | 'settings';

export function App() {
  const [appData, setAppData] = useState<AppData>(() => loadLocalAppData());
  const [ghConfig, setGhConfig] = useState<GitHubSyncConfig>(() => loadGitHubConfig());
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState<boolean>(() =>
    loadDirtySyncFlag(),
  );
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  const [newReceiptPeriod, setNewReceiptPeriod] = useState<string | null>(null);
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null);
  const [showBackfill, setShowBackfill] = useState(false);
  const [showStatement, setShowStatement] = useState(false);
  const [previewReceiptId, setPreviewReceiptId] = useState<string | null>(null);
  const [showGitHubModal, setShowGitHubModal] = useState(false);

  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingRemoteConflict, setPendingRemoteConflict] = useState(false);

  const appDataRef = useRef<AppData>(appData);
  appDataRef.current = appData;
  const ghConfigRef = useRef<GitHubSyncConfig>(ghConfig);
  ghConfigRef.current = ghConfig;

  // Sequential queue for GitHub PUT calls so rapid clicks never collide on SHA
  const pushQueueRef = useRef<Promise<void>>(Promise.resolve());
  const activePushCountRef = useRef(0);
  const didInitialPullRef = useRef(false);

  const timeline = useMemo(
    () => buildAccountTimeline(appData.receipts, appData.settings),
    [appData.receipts, appData.settings],
  );

  // Periods that are completely paid (used by BackfillModal to skip paid months)
  const paidPeriodsSet = useMemo(
    () =>
      new Set(
        timeline.items
          .filter((i) => i.status === 'paid' || i.status === 'partial')
          .map((i) => i.period),
      ),
    [timeline.items],
  );

  const previewReceipt = useMemo(
    () => appData.receipts.find((r) => r.id === previewReceiptId) || null,
    [appData.receipts, previewReceiptId],
  );

  const needsSetup =
    !appData.settings.landlordName.trim() ||
    !appData.settings.tenantNames.trim() ||
    appData.settings.monthlyRent <= 0;

  const markDirty = useCallback((dirty: boolean) => {
    setHasUnsyncedChanges(dirty);
    saveDirtySyncFlag(dirty);
  }, []);

  const updateGitHubConfig = useCallback((nextCfg: GitHubSyncConfig) => {
    ghConfigRef.current = nextCfg;
    setGhConfig(nextCfg);
    saveGitHubConfig(nextCfg);
  }, []);

  const handlePullFromGitHub = useCallback(
    async (cfg: GitHubSyncConfig, silentIfPristine = false) => {
      if (!isGitHubConfigReady(cfg)) return;
      setSyncBusy(true);
      setSyncError(null);
      if (!silentIfPristine) setSyncMessage(null);
      try {
        const res = await pullFromGitHub(cfg);
        if (res.exists && res.data) {
          appDataRef.current = res.data;
          setAppData(res.data);
          saveLocalAppData(res.data);
          markDirty(false);
          setPendingRemoteConflict(false);
          const nextCfg: GitHubSyncConfig = {
            ...cfg,
            lastKnownSha: res.sha,
            lastSyncedAt: new Date().toISOString(),
          };
          updateGitHubConfig(nextCfg);
          setSyncMessage('Datos sincronizados desde GitHub.');
        } else if (!silentIfPristine) {
          setSyncMessage(
            'El repositorio está conectado, pero aún no existe el archivo JSON. Usa "Subir a GitHub" para crearlo.',
          );
        }
      } catch (err) {
        const message =
          err instanceof GitHubSyncError
            ? err.message
            : 'No se pudo descargar de GitHub.';
        setSyncError(message);
      } finally {
        setSyncBusy(false);
      }
    },
    [markDirty, updateGitHubConfig],
  );

  const enqueuePushToGitHub = useCallback(
    (
      cfgOverride?: GitHubSyncConfig,
      dataOverride?: AppData,
      forceOverwrite = false,
      commitMessage?: string,
    ): Promise<void> => {
      activePushCountRef.current += 1;
      setSyncBusy(true);

      const job = pushQueueRef.current
        .catch(() => {
          // Keep queue alive even after an earlier failed push
        })
        .then(async () => {
          const activeCfg = cfgOverride
            ? { ...cfgOverride, lastKnownSha: cfgOverride.lastKnownSha ?? ghConfigRef.current.lastKnownSha }
            : ghConfigRef.current;
          if (!isGitHubConfigReady(activeCfg)) return;

          const payloadToPush = dataOverride || appDataRef.current;
          setSyncError(null);
          setSyncMessage(null);

          try {
            let shaToUse = activeCfg.lastKnownSha;
            if (forceOverwrite || !shaToUse) {
              const remote = await pullFromGitHub(activeCfg);
              shaToUse = remote.exists ? remote.sha : undefined;
            }

            const result = await pushToGitHub(
              activeCfg,
              payloadToPush,
              shaToUse,
              commitMessage,
            );
            const nextCfg: GitHubSyncConfig = {
              ...activeCfg,
              lastKnownSha: result.sha,
              lastSyncedAt: result.syncedAt,
            };
            updateGitHubConfig(nextCfg);
            markDirty(false);
            setPendingRemoteConflict(false);
            setSyncMessage('Cambios respaldados en GitHub.');
          } catch (err) {
            const message =
              err instanceof GitHubSyncError ? err.message : 'Error al subir a GitHub.';
            setSyncError(message);
          }
        })
        .finally(() => {
          activePushCountRef.current = Math.max(0, activePushCountRef.current - 1);
          if (activePushCountRef.current === 0) {
            setSyncBusy(false);
          }
        });

      pushQueueRef.current = job;
      return job;
    },
    [markDirty, updateGitHubConfig],
  );

  // Safe initial sync on load: never silently overwrite unsynced local edits!
  useEffect(() => {
    if (didInitialPullRef.current) return;
    didInitialPullRef.current = true;
    const currentCfg = ghConfigRef.current;
    if (!isGitHubConfigReady(currentCfg)) return;

    const localIsPristine = isPristineAppData(appDataRef.current);
    const localHasUnsynced = loadDirtySyncFlag();

    if (!localIsPristine && localHasUnsynced) {
      // Check if remote exists/differs instead of overwriting local work
      void (async () => {
        try {
          const remote = await pullFromGitHub(currentCfg);
          if (remote.exists && remote.sha && remote.sha !== currentCfg.lastKnownSha) {
            setPendingRemoteConflict(true);
          } else if (currentCfg.autoSync) {
            void enqueuePushToGitHub(undefined, undefined, false, 'Sincronizar cambios locales pendientes');
          }
        } catch {
          // Offline on startup; keep dirty flag intact
        }
      })();
      return;
    }

    if (localIsPristine || currentCfg.autoSync) {
      void handlePullFromGitHub(currentCfg, true);
    }
  }, [enqueuePushToGitHub, handlePullFromGitHub]);

  const commitAppData = useCallback(
    (updater: (prev: AppData) => AppData, commitMessage?: string) => {
      const next = updater(appDataRef.current);
      const stamped: AppData = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      appDataRef.current = stamped;
      setAppData(stamped);
      saveLocalAppData(stamped);
      markDirty(true);

      const currentCfg = ghConfigRef.current;
      if (currentCfg.autoSync && isGitHubConfigReady(currentCfg)) {
        void enqueuePushToGitHub(undefined, undefined, false, commitMessage);
      }
    },
    [enqueuePushToGitHub, markDirty],
  );

  const handleSaveOrUpdateReceipt = (receipt: Receipt, isEdit: boolean) => {
    if (isEdit) {
      commitAppData(
        (prev) => ({
          ...prev,
          receipts: prev.receipts.map((r) => (r.id === receipt.id ? receipt : r)),
        }),
        `Editar recibo ${receipt.folio} (${receipt.period})`,
      );
      setEditingReceipt(null);
      setPreviewReceiptId(receipt.id);
    } else {
      commitAppData(
        (prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            nextFolioNumber: prev.settings.nextFolioNumber + 1,
          },
          receipts: [...prev.receipts, receipt],
        }),
        `Nuevo recibo ${receipt.folio} (${receipt.period})`,
      );
      setNewReceiptPeriod(null);
      setPreviewReceiptId(receipt.id);
    }
  };

  const handleSaveBatchReceipts = (created: Receipt[]) => {
    if (created.length === 0) return;
    commitAppData(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          nextFolioNumber: prev.settings.nextFolioNumber + created.length,
        },
        receipts: [...prev.receipts, ...created],
      }),
      `Carga de ${created.length} recibos históricos`,
    );
    setShowBackfill(false);
    setActiveTab('history');
  };

  const handleMarkSent = (receiptId: string, channel: DeliveryChannel, note?: string) => {
    const nowIso = new Date().toISOString();
    commitAppData(
      (prev) => ({
        ...prev,
        receipts: prev.receipts.map((r) =>
          r.id === receiptId
            ? {
                ...r,
                delivery: { sent: true, channel, sentAt: nowIso, note: note?.trim() },
                updatedAt: nowIso,
              }
            : r,
        ),
      }),
      'Registro de envío de recibo',
    );
  };

  const handleMarkUnsent = (receiptId: string) => {
    const nowIso = new Date().toISOString();
    commitAppData(
      (prev) => ({
        ...prev,
        receipts: prev.receipts.map((r) =>
          r.id === receiptId
            ? { ...r, delivery: { sent: false }, updatedAt: nowIso }
            : r,
        ),
      }),
      'Actualización de entrega de recibo',
    );
  };

  const handleCancelReceipt = (receiptId: string, reason: string) => {
    const nowIso = new Date().toISOString();
    commitAppData(
      (prev) => ({
        ...prev,
        receipts: prev.receipts.map((r) =>
          r.id === receiptId
            ? {
                ...r,
                status: 'cancelled',
                cancellationReason: reason,
                cancelledAt: nowIso,
                updatedAt: nowIso,
              }
            : r,
        ),
      }),
      'Cancelación de recibo',
    );
  };

  const handleSaveSettings = (nextSettings: LeaseSettings) => {
    commitAppData(
      (prev) => ({
        ...prev,
        settings: nextSettings,
      }),
      'Actualización de configuración de renta',
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(appData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recibos-renta-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseImportedAppData(text);
      const stamped: AppData = {
        ...parsed,
        updatedAt: new Date().toISOString(),
      };
      appDataRef.current = stamped;
      setAppData(stamped);
      saveLocalAppData(stamped);
      markDirty(true);
      setSyncError(null);

      const currentCfg = ghConfigRef.current;
      if (currentCfg.autoSync && isGitHubConfigReady(currentCfg)) {
        setSyncMessage('Respaldo importado; subiendo a GitHub...');
        await enqueuePushToGitHub(undefined, stamped, true, 'Importar respaldo JSON');
      } else {
        setSyncMessage('Respaldo JSON importado localmente.');
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Archivo JSON inválido.');
    }
  };

  const ghReady = isGitHubConfigReady(ghConfig);

  const syncStatusLabel = (() => {
    if (syncBusy) return 'Sincronizando...';
    if (syncError) return 'Error GitHub';
    if (!ghReady) return 'Conectar GitHub';
    if (hasUnsyncedChanges) return 'Cambios sin subir';
    return 'GitHub sincronizado';
  })();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      {/* Top Navbar */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-stone-900 truncate">
                Recibos de Renta
              </h1>
              <p className="text-[11px] text-stone-500 truncate">
                {appData.settings.propertyAddress || 'Control mensual de pagos'}
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 bg-stone-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              Resumen
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'history'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              Historial ({appData.receipts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'settings'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <SettingsIcon className="w-3.5 h-3.5 shrink-0" />
              Configuración
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setShowGitHubModal(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors shrink-0 ${
              syncError
                ? 'bg-rose-50 border-rose-300 text-rose-800'
                : ghReady && hasUnsyncedChanges
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  : ghReady
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'
            }`}
          >
            {syncBusy ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : ghReady && hasUnsyncedChanges ? (
              <CloudUpload className="w-3.5 h-3.5" />
            ) : (
              <Github className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{syncStatusLabel}</span>
          </button>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden border-t border-stone-200 px-4 py-2 flex items-center gap-1 bg-stone-50">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'dashboard' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
            }`}
          >
            Resumen
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'history' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
            }`}
          >
            Historial ({appData.receipts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'settings' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
            }`}
          >
            Configuración
          </button>
        </div>
      </header>

      {/* Startup Conflict Protection Banner */}
      {pendingRemoteConflict && ghReady && (
        <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-2.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Se detectaron cambios locales sin subir y una versión distinta en GitHub. Elige cuál
                conservar:
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handlePullFromGitHub(ghConfig)}
                className="px-2.5 py-1 rounded-md border border-amber-300 bg-white font-semibold hover:bg-amber-100"
              >
                Usar versión de GitHub
              </button>
              <button
                type="button"
                onClick={() =>
                  void enqueuePushToGitHub(ghConfig, appData, true, 'Resolver conflicto con copia local')
                }
                className="px-2.5 py-1 rounded-md bg-amber-900 text-white font-semibold hover:bg-amber-800"
              >
                Subir mi copia local
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="no-print flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            settings={appData.settings}
            receipts={appData.receipts}
            timeline={timeline}
            needsSetup={needsSetup}
            onOpenNewReceipt={(period) => setNewReceiptPeriod(period)}
            onOpenBackfill={() => setShowBackfill(true)}
            onOpenStatement={() => setShowStatement(true)}
            onViewReceipt={(receipt) => setPreviewReceiptId(receipt.id)}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenGitHubSync={() => setShowGitHubModal(true)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            receipts={appData.receipts}
            settings={appData.settings}
            timeline={timeline}
            onViewReceipt={(receipt) => setPreviewReceiptId(receipt.id)}
            onEditReceipt={(receipt) => setEditingReceipt(receipt)}
            onMarkSentQuick={(id) => handleMarkSent(id, 'WhatsApp')}
            onCancelReceipt={handleCancelReceipt}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView settings={appData.settings} onSave={handleSaveSettings} />
        )}
      </main>

      {/* Modals */}
      {(newReceiptPeriod || editingReceipt) && (
        <ReceiptFormModal
          initialPeriod={editingReceipt?.period || newReceiptPeriod || timeline.nextSuggestedPeriod}
          editingReceipt={editingReceipt}
          settings={appData.settings}
          timeline={timeline}
          onClose={() => {
            setNewReceiptPeriod(null);
            setEditingReceipt(null);
          }}
          onSave={handleSaveOrUpdateReceipt}
        />
      )}

      {showBackfill && (
        <BackfillModal
          settings={appData.settings}
          existingActivePeriods={paidPeriodsSet}
          onClose={() => setShowBackfill(false)}
          onSaveBatch={handleSaveBatchReceipts}
        />
      )}

      {showStatement && (
        <AccountStatementModal
          settings={appData.settings}
          timeline={timeline}
          onClose={() => setShowStatement(false)}
        />
      )}

      {previewReceipt && (
        <ReceiptPreviewModal
          receipt={previewReceipt}
          allReceipts={appData.receipts}
          settings={appData.settings}
          currentTimeline={timeline}
          onClose={() => setPreviewReceiptId(null)}
          onEdit={(r) => {
            setPreviewReceiptId(null);
            setEditingReceipt(r);
          }}
          onMarkSent={handleMarkSent}
          onMarkUnsent={handleMarkUnsent}
        />
      )}

      {showGitHubModal && (
        <GitHubSyncModal
          config={ghConfig}
          appData={appData}
          syncBusy={syncBusy}
          syncMessage={syncMessage}
          syncError={syncError}
          onSaveConfig={updateGitHubConfig}
          onPullFromGitHub={(cfg) => handlePullFromGitHub(cfg)}
          onPushToGitHub={(cfg, force) => enqueuePushToGitHub(cfg, appData, force)}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onClose={() => setShowGitHubModal(false)}
        />
      )}
    </div>
  );
}

export default App;
