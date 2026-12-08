import { describe, expect, it } from 'vitest';
import {
  base64ToUtf8,
  GitHubSyncError,
  pullFromGitHub,
  pushToGitHub,
  utf8ToBase64,
} from '../../services/githubSync';
import { createInitialAppData } from '../../services/storage';
import { GitHubSyncConfig } from '../../types';

const CONFIG: GitHubSyncConfig = {
  owner: 'test-user',
  repo: 'recibos-datos',
  branch: 'main',
  path: 'data/recibos-renta.json',
  token: 'github_pat_test',
  autoSync: true,
};

describe('githubSync', () => {
  it('round-trips UTF-8 text with Spanish accents and symbols cleanly', () => {
    const original = 'Recibo de renta — Administración León Ñuñoa $12,500.00 MXN ✓';
    const encoded = utf8ToBase64(original);
    expect(base64ToUtf8(encoded)).toBe(original);
  });

  it('returns exists=false on 404 during initial pull', async () => {
    const fakeFetch = async () => new Response(null, { status: 404 });
    const res = await pullFromGitHub(CONFIG, fakeFetch as typeof fetch);
    expect(res).toEqual({ exists: false });
  });

  it('decodes remote JSON and sha on successful pull', async () => {
    const sample = createInitialAppData();
    sample.settings.landlordName = 'José María López';
    const content = utf8ToBase64(JSON.stringify(sample));

    const fakeFetch = async () =>
      new Response(JSON.stringify({ sha: 'abc123', content }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });

    const res = await pullFromGitHub(CONFIG, fakeFetch as typeof fetch);
    expect(res.exists).toBe(true);
    expect(res.sha).toBe('abc123');
    expect(res.data?.settings.landlordName).toBe('José María López');
  });

  it('throws CONFLICT error on 409 during push', async () => {
    const sample = createInitialAppData();
    const fakeFetch = async () => new Response(null, { status: 409 });

    await expect(
      pushToGitHub(CONFIG, sample, 'old-sha', 'msg', fakeFetch as typeof fetch),
    ).rejects.toThrow(GitHubSyncError);
  });
});
