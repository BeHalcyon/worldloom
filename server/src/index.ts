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
import { loadEnvFiles } from './security/envLoader.js';

loadEnvFiles();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4321);
const HOST = process.env.HOST || '127.0.0.1';

export function createWorldloomServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '4mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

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
    onDilemmaTriggered: (worldId, dilemma) => {
      broadcastToWorld(worldId, { type: 'dilemma_triggered', payload: { worldId, dilemma } });
    },
    onConfrontationEvent: (worldId, scene) => {
      broadcastToWorld(worldId, { type: 'confrontation_event', payload: { worldId, scene } });
    },
    onEndingUnlocked: (worldId, record) => {
      broadcastToWorld(worldId, { type: 'ending_unlocked', payload: { worldId, record } });
    },
  });
  const oracle = new OracleAgent(providerManager);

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

  app.use('/api', createApiRouter({ engine, oracle, providerManager }));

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

  return { app, server, wss, engine, oracle, providerManager };
}

// Start server when run directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const { server, providerManager, engine } = createWorldloomServer();

  // Probe local AI engines asynchronously on boot (non-blocking!)
  providerManager.probeAcp().then((info) => {
    console.log(
      `[Worldloom] Antigravity ACP probe: binaryFound=${info.binaryFound}, connected=${info.connected}, authenticated=${info.authenticated}`
    );
    console.log(`[Worldloom] Effective AI engine: ${providerManager.getEffectiveEngineLabel()}`);
  });

  server.listen(PORT, HOST, () => {
    console.log(`\n╔════════════════════════════════════════════════════════════╗`);
    console.log(`║   WORLDLOOM · 织世沙盘  (Collective Future Sandbox Engine) ║`);
    console.log(`║   Open in browser: http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}                   ║`);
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
