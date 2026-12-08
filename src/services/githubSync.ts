import { AppData, GitHubSyncConfig } from '../types';

export class GitHubSyncError extends Error {
  status?: number;
  code: 'AUTH' | 'NOT_FOUND' | 'CONFLICT' | 'INVALID_DATA' | 'NETWORK';

  constructor(
    message: string,
    code: 'AUTH' | 'NOT_FOUND' | 'CONFLICT' | 'INVALID_DATA' | 'NETWORK',
    status?: number,
  ) {
    super(message);
    this.name = 'GitHubSyncError';
    this.code = code;
    this.status = status;
  }
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function buildContentsUrl(config: GitHubSyncConfig): string {
  const owner = encodeURIComponent(config.owner.trim());
  const repo = encodeURIComponent(config.repo.trim());
  const cleanPath = config.path
    .trim()
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `https://api.github.com/repos/${owner}/${repo}/contents/${cleanPath}`;
}

function buildHeaders(token: string, withJsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (withJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export interface PullGitHubResult {
  exists: boolean;
  data?: AppData;
  sha?: string;
}

export async function pullFromGitHub(
  config: GitHubSyncConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<PullGitHubResult> {
  const branch = encodeURIComponent((config.branch || 'main').trim());
  const url = `${buildContentsUrl(config)}?ref=${branch}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      cache: 'no-store',
      headers: buildHeaders(config.token),
    });
  } catch {
    throw new GitHubSyncError(
      'No se pudo conectar con GitHub. Revisa tu conexión a internet.',
      'NETWORK',
    );
  }

  if (response.status === 404) {
    // Could mean the file doesn't exist yet in an initialized repo, or the repo/branch itself doesn't exist.
    return { exists: false };
  }

  if (response.status === 401 || response.status === 403) {
    throw new GitHubSyncError(
      'Token de GitHub inválido o sin permisos sobre ese repositorio (necesita Contents: Read and write).',
      'AUTH',
      response.status,
    );
  }

  if (!response.ok) {
    throw new GitHubSyncError(
      `Error de GitHub al descargar datos (HTTP ${response.status}).`,
      'NETWORK',
      response.status,
    );
  }

  const payload = (await response.json()) as {
    sha?: string;
    content?: string;
    encoding?: string;
  };

  if (!payload.content) {
    throw new GitHubSyncError(
      'El archivo en GitHub no tiene contenido legible.',
      'INVALID_DATA',
    );
  }

  try {
    const jsonText = base64ToUtf8(payload.content);
    const parsed = JSON.parse(jsonText) as AppData;
    if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.receipts)) {
      throw new Error('Invalid schema');
    }
    return {
      exists: true,
      data: parsed,
      sha: payload.sha,
    };
  } catch {
    throw new GitHubSyncError(
      'El archivo JSON en GitHub no tiene el formato esperado de Recibos APP.',
      'INVALID_DATA',
    );
  }
}

export interface PushGitHubResult {
  sha: string;
  syncedAt: string;
}

export async function pushToGitHub(
  config: GitHubSyncConfig,
  data: AppData,
  sha?: string,
  commitMessage?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PushGitHubResult> {
  const url = buildContentsUrl(config);
  const serialized = JSON.stringify(data, null, 2);
  const content = utf8ToBase64(serialized);
  const nowIso = new Date().toISOString();

  const body: Record<string, string> = {
    message: commitMessage || `Actualizar recibos de renta (${nowIso.slice(0, 10)})`,
    content,
    branch: (config.branch || 'main').trim(),
  };

  if (sha) {
    body.sha = sha;
  }

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'PUT',
      cache: 'no-store',
      headers: buildHeaders(config.token, true),
      body: JSON.stringify(body),
    });
  } catch {
    throw new GitHubSyncError(
      'No se pudo conectar con GitHub para guardar los cambios.',
      'NETWORK',
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new GitHubSyncError(
      'Token de GitHub inválido o sin permiso de escritura (Contents: Read and write).',
      'AUTH',
      response.status,
    );
  }

  if (response.status === 404) {
    throw new GitHubSyncError(
      'No se encontró el repositorio o la rama indicada en GitHub. Asegúrate de que el repositorio exista y tenga al menos una rama inicial (ej. main).',
      'NOT_FOUND',
      404,
    );
  }

  if (response.status === 409 || response.status === 422) {
    throw new GitHubSyncError(
      'La versión en GitHub cambió desde la última sincronización (posiblemente editaste desde otra computadora).',
      'CONFLICT',
      response.status,
    );
  }

  if (!response.ok) {
    throw new GitHubSyncError(
      `GitHub devolvió un error al guardar (HTTP ${response.status}).`,
      'NETWORK',
      response.status,
    );
  }

  const payload = (await response.json()) as { content?: { sha?: string } };
  const newSha = payload.content?.sha || sha || '';
  return {
    sha: newSha,
    syncedAt: nowIso,
  };
}

export async function verifyGitHubRepositoryAccess(
  config: GitHubSyncConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; isPrivate?: boolean; defaultBranch?: string; error?: string }> {
  const owner = encodeURIComponent(config.owner.trim());
  const repo = encodeURIComponent(config.repo.trim());
  const url = `https://api.github.com/repos/${owner}/${repo}`;

  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      cache: 'no-store',
      headers: buildHeaders(config.token),
    });
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        error: 'Token inválido o sin acceso a ese repositorio.',
      };
    }
    if (response.status === 404) {
      return {
        ok: false,
        error: 'Repositorio no encontrado (verifica propietario, nombre y que el token tenga permiso sobre ese repo).',
      };
    }
    if (!response.ok) {
      return { ok: false, error: `Error HTTP ${response.status} al verificar el repositorio.` };
    }
    const json = (await response.json()) as { private?: boolean; default_branch?: string };
    return {
      ok: true,
      isPrivate: Boolean(json.private),
      defaultBranch: json.default_branch,
    };
  } catch {
    return { ok: false, error: 'Error de red al conectar con GitHub.' };
  }
}
