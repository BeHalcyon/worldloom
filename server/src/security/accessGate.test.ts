import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createWorldloomServer } from '../index.js';

describe('AccessGate Private Key Security', () => {
  let closeServer: (() => Promise<void>) | null = null;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = null;
    }
  });

  async function bootServer(accessKey: string) {
    const instance = createWorldloomServer({
      accessGate: { accessKey },
    });
    await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', () => resolve()));
    const { port } = instance.server.address() as AddressInfo;
    closeServer = async () => {
      instance.engine.disposeAll();
      instance.providerManager.dispose();
      await new Promise<void>((resolve) => instance.server.close(() => resolve()));
    };
    return { baseUrl: `http://127.0.0.1:${port}`, wsUrl: `ws://127.0.0.1:${port}/ws` };
  }

  it('blocks unauthenticated API and WebSocket traffic, then unlocks with HttpOnly cookie or Bearer key', async () => {
    const secretKey = 'wl_test_super_secret_key_2026';
    const { baseUrl, wsUrl } = await bootServer(secretKey);

    // 1. Health & auth/status remain reachable
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    expect(health.headers.get('x-content-type-options')).toBe('nosniff');
    expect(health.headers.get('cache-control')).toContain('no-store');
    expect(health.headers.get('x-robots-tag')).toContain('noindex');

    const status = (await (await fetch(`${baseUrl}/api/auth/status`)).json()) as {
      protected: boolean;
      authenticated: boolean;
    };
    expect(status.protected).toBe(true);
    expect(status.authenticated).toBe(false);

    // 2. Protected routes reject unauthenticated requests with 401
    const unauthWorlds = await fetch(`${baseUrl}/api/worlds`);
    expect(unauthWorlds.status).toBe(401);
    const unauthScenarios = await fetch(`${baseUrl}/api/scenarios`);
    expect(unauthScenarios.status).toBe(401);

    // 3. WebSocket upgrade rejects unauthenticated clients before connecting
    const wsUnauthRejected = await new Promise<boolean>((resolve) => {
      const ws = new WebSocket(wsUrl);
      ws.on('unexpected-response', (_req, res) => {
        resolve(res.statusCode === 401);
      });
      ws.on('open', () => {
        ws.close();
        resolve(false);
      });
      ws.on('error', () => {
        // handled via unexpected-response or close
      });
    });
    expect(wsUnauthRejected).toBe(true);

    // 4. Wrong key fails with 401
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'wrong-key' }),
    });
    expect(badLogin.status).toBe(401);

    // 5. Correct key sets HttpOnly cookie and unlocks API + WebSocket
    const okLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: secretKey }),
    });
    expect(okLogin.status).toBe(200);
    const setCookie = okLogin.headers.get('set-cookie') || '';
    expect(setCookie).toContain('worldloom_session=');
    expect(setCookie.toLowerCase()).toContain('httponly');

    const cookieHeader = setCookie.split(';')[0];
    const authScenarios = await fetch(`${baseUrl}/api/scenarios`, {
      headers: { Cookie: cookieHeader },
    });
    expect(authScenarios.status).toBe(200);

    // 6. WebSocket succeeds with signed session cookie
    const wsConnected = await new Promise<boolean>((resolve) => {
      const ws = new WebSocket(wsUrl, { headers: { Cookie: cookieHeader } });
      ws.on('open', () => {
        ws.close();
        resolve(true);
      });
      ws.on('error', () => resolve(false));
    });
    expect(wsConnected).toBe(true);

    // 7. Bearer header also authenticates API requests
    const bearerWorlds = await fetch(`${baseUrl}/api/worlds`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });
    expect(bearerWorlds.status).toBe(200);
  });

  it('rate-limits repeated brute-force login attempts with HTTP 429', async () => {
    const { baseUrl } = await bootServer('wl_brute_force_test_key_999');
    for (let i = 0; i < 12; i++) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: `guess-${i}` }),
      });
      expect(res.status).toBe(401);
    }
    const blocked = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'guess-13' }),
    });
    expect(blocked.status).toBe(429);
  });
});
