import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type { ServerWsMessage } from '@worldloom/shared';
import { createApiRouter } from './api/routes.js';
import { OracleAgent } from './engine/oracleAgent.js';
import { SimulationEngine } from './engine/simulationEngine.js';
import { ProviderManager } from './llm/providerManager.js';
import { AccessGate, type AccessGateOptions } from './security/accessGate.js';
import { loadEnvFiles } from './security/envLoader.js';

loadEnvFiles();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4321);
const HOST = process.env.HOST || '0.0.0.0';

export function createWorldloomServer(options?: { accessGate?: AccessGateOptions }) {
  const accessGate = new AccessGate(options?.accessGate);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(accessGate.securityHeadersMiddleware);
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        const allowedOrigin = process.env.WORLDLOOM_PUBLIC_ORIGIN?.trim();
        if (
          origin.startsWith('http://127.0.0.1:') ||
          origin.startsWith('http://localhost:') ||
          (allowedOrigin && origin === allowedOrigin)
        ) {
          return cb(null, true);
        }
        return cb(null, !accessGate.isProtected());
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  // Track which WebSocket clients are subscribed to which worldId
  const subscriptions = new Map<WebSocket, string | null>();

  const broadcastToWorld = (worldId: string, msg: ServerWsMessage) => {
    const raw = JSON.stringify(msg);
    for (const [ws, subWorldId] of subscriptions.entries()) {
      if (ws.readyState === WebSocket.OPEN && (!subWorldId || subWorldId === worldId)) {
        ws.send(raw);
      }
    }
  };

  const providerManager = new ProviderManager();
  const engine = new SimulationEngine(providerManager, {
    onWorldUpdate: (world, kind) => {
      broadcastToWorld(world.worldId, { type: kind, payload: world });
    },
    onThoughtStream: (payload) => {
      broadcastToWorld(payload.worldId, { type: 'thought_stream', payload });
    },
    onNotification: (worldId, payload) => {
      broadcastToWorld(worldId, { type: 'notification', payload });
    },
  });
  const oracle = new OracleAgent(providerManager);

  // Enforce access-key authentication BEFORE upgrading WebSocket connections
  server.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }
    if (!accessGate.isRequestAuthenticated(req, true)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nUnauthorized');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    subscriptions.set(ws, null);
    ws.on('message', (data) => {
      try {
        const parsed = JSON.parse(data.toString('utf8')) as { type?: string; worldId?: string };
        if (parsed.type === 'subscribe' && parsed.worldId) {
          subscriptions.set(ws, parsed.worldId);
          const world = engine.getWorld(parsed.worldId);
          if (world) {
            ws.send(JSON.stringify({ type: 'world_state', payload: world } satisfies ServerWsMessage));
          }
        }
      } catch {
        // ignore malformed client messages
      }
    });
    ws.on('close', () => {
      subscriptions.delete(ws);
    });
  });

  app.use('/api', createApiRouter({ engine, oracle, providerManager, accessGate }));

  // Serve built frontend static assets in production mode if present
  const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return { app, server, wss, engine, oracle, providerManager, accessGate };
}

// Start server when run directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const { server, providerManager, engine, accessGate } = createWorldloomServer();

  // Probe Antigravity ACP asynchronously on boot (non-blocking!)
  providerManager.probeAcp().then((info) => {
    console.log(
      `[Worldloom] Antigravity ACP probe: binaryFound=${info.binaryFound}, connected=${info.connected}, authenticated=${info.authenticated}`
    );
    console.log(`[Worldloom] Effective AI engine: ${providerManager.getEffectiveEngineLabel()}`);
  });

  server.listen(PORT, HOST, () => {
    console.log(`\n╔════════════════════════════════════════════════════════════╗`);
    console.log(`║   WORLDLOOM · 织世沙盘  (Upgraded MiroFish Sandbox Engine) ║`);
    console.log(`║   API & WebSocket: http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}                   ║`);
    console.log(
      `║   Access Gate:     ${accessGate.isProtected() ? 'ENABLED (Private Access Key Required)   ' : 'OPEN (Local Dev Mode — No Key Set)      '}║`
    );
    console.log(`╚════════════════════════════════════════════════════════════╝\n`);
  });

  const shutdown = () => {
    engine.disposeAll();
    providerManager.dispose();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
