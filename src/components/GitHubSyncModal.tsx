import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Download,
  Github,
  Lock,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { verifyGitHubRepositoryAccess } from '../services/githubSync';
import { AppData, GitHubSyncConfig } from '../types';

interface GitHubSyncModalProps {
  config: GitHubSyncConfig;
  appData: AppData;
  syncBusy: boolean;
  syncMessage: string | null;
  syncError: string | null;
  onSaveConfig: (cfg: GitHubSyncConfig) => void;
  onPullFromGitHub: (cfg: GitHubSyncConfig) => Promise<void>;
  onPushToGitHub: (cfg: GitHubSyncConfig, forceOverwrite?: boolean) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onClose: () => void;
}

export const GitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  config,
  syncBusy,
  syncMessage,
  syncError,
  onSaveConfig,
  onPullFromGitHub,
  onPushToGitHub,
  onExportJson,
  onImportJson,
  onClose,
}) => {
  const [draft, setDraft] = useState<GitHubSyncConfig>({ ...config });
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [testing, setTesting] = useState(false);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    onSaveConfig(draft);
    const res = await verifyGitHubRepositoryAccess(draft);
    setTesting(false);
    if (res.ok) {
      setTestResult({
        ok: true,
        message: `Conexión exitosa (${res.isPrivate ? 'Repositorio privado ✓' : 'Repositorio público — se recomienda privado para tus datos'}). Rama por defecto: ${res.defaultBranch || 'main'}.`,
      });
    } else {
      setTestResult({ ok: false, message: res.error || 'No se pudo verificar.' });
    }
  };

  const handlePull = async () => {
    onSaveConfig(draft);
    await onPullFromGitHub(draft);
  };

  const handlePush = async () => {
    onSaveConfig(draft);
    await onPushToGitHub(draft);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 bg-stone-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-stone-900 text-white">
              <Github className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Sincronización solo en GitHub
              </h2>
              <p className="text-xs text-stone-500">
                Guarda tus recibos en un repositorio privado de GitHub para usarlos en tu laptop y
                en la computadora de la casa.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 text-xs text-teal-950 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              ¿Cómo configurarlo en 2 minutos?
            </div>
            <ol className="list-decimal list-inside space-y-1 text-teal-900">
              <li>
                En GitHub, crea un <strong>repositorio privado</strong> separado solo para tus datos
                (ej. <code className="bg-white px-1 rounded">recibos-renta-datos</code>) e
                inicialízalo con un README.
              </li>
              <li>
                Ve a <strong>GitHub → Settings → Developer settings → Personal access tokens →
                Fine-grained tokens</strong>, dale acceso únicamente a ese repo privado con permiso{' '}
                <strong>Contents: Read and write</strong>.
              </li>
              <li>
                Pega esos datos abajo en tu laptop y en la computadora de la casa. Tu token se
                guarda solo en el navegador de cada computadora.
              </li>
            </ol>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Usuario / Propietario en GitHub
              </label>
              <input
                type="text"
                value={draft.owner}
                onChange={(e) =>
                  setDraft({ ...draft, owner: e.target.value, lastKnownSha: undefined })
                }
                placeholder="Ej. albertoaguirre"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Repositorio privado de datos
              </label>
              <input
                type="text"
                value={draft.repo}
                onChange={(e) =>
                  setDraft({ ...draft, repo: e.target.value, lastKnownSha: undefined })
                }
                placeholder="Ej. recibos-renta-datos"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Rama</label>
              <input
                type="text"
                value={draft.branch}
                onChange={(e) =>
                  setDraft({ ...draft, branch: e.target.value, lastKnownSha: undefined })
                }
                placeholder="main"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Ruta del archivo JSON
              </label>
              <input
                type="text"
                value={draft.path}
                onChange={(e) =>
                  setDraft({ ...draft, path: e.target.value, lastKnownSha: undefined })
                }
                placeholder="data/recibos-renta.json"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Token personal de GitHub (Fine-grained PAT)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="password"
                value={draft.token}
                onChange={(e) => setDraft({ ...draft, token: e.target.value })}
                placeholder="github_pat_..."
                className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoSync}
              onChange={(e) => setDraft({ ...draft, autoSync: e.target.checked })}
              className="rounded border-stone-300 text-teal-700"
            />
            Sincronizar automáticamente con GitHub cada vez que registre o edite un recibo
          </label>

          {testResult && (
            <div
              className={`rounded-lg p-3 text-xs border ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {testResult.message}
            </div>
          )}

          {syncMessage && (
            <div className="rounded-lg p-3 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              {syncMessage}
            </div>
          )}

          {syncError && (
            <div className="rounded-lg p-3 text-xs bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
              <div>{syncError}</div>
              {syncError.includes('cambió desde la última') && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onPullFromGitHub(draft)}
                    className="px-2.5 py-1 rounded bg-white border border-rose-300 text-rose-900 font-semibold"
                  >
                    Cargar versión de GitHub
                  </button>
                  <button
                    type="button"
                    onClick={() => onPushToGitHub(draft, true)}
                    className="px-2.5 py-1 rounded bg-rose-700 text-white font-semibold"
                  >
                    Sobrescribir GitHub con copia local
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || syncBusy}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 disabled:opacity-50"
            >
              {testing ? 'Verificando...' : 'Guardar y probar conexión'}
            </button>
            <button
              type="button"
              onClick={handlePull}
              disabled={syncBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-50"
            >
              <CloudDownload className="w-4 h-4" />
              Descargar de GitHub
            </button>
            <button
              type="button"
              onClick={handlePush}
              disabled={syncBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              Subir a GitHub
            </button>
          </div>

          <div className="border-t border-stone-200 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-stone-500">
              Respaldo manual en archivo (útil si aún no configuras GitHub):
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar JSON
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Importar JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportJson(file);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
