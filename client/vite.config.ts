import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BROWSER_STORE_PATH = path.resolve(__dirname, 'src/runtime/browserStore.ts');
const BROWSER_PROVIDER_PATH = path.resolve(__dirname, 'src/runtime/browserProvider.ts');
const BROWSER_STORE_NORM = BROWSER_STORE_PATH.replace(/\\/g, '/');
const BROWSER_PROVIDER_NORM = BROWSER_PROVIDER_PATH.replace(/\\/g, '/');
const SERVER_STORAGE_TARGET = path.resolve(__dirname, '../server/src/storage/store').replace(/\\/g, '/');
const SERVER_PROVIDER_TARGET = path.resolve(__dirname, '../server/src/llm/providerManager').replace(/\\/g, '/');

function staticBrowserEnginePlugin(): Plugin {
  return {
    name: 'worldloom-static-browser-engine',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer) return null;
      const normImporter = importer.replace(/\\/g, '/');
      if (normImporter === BROWSER_STORE_NORM || normImporter === BROWSER_PROVIDER_NORM) {
        return null;
      }
      if (source === '../storage/store.js' || source === '../storage/store.ts') {
        return BROWSER_STORE_PATH;
      }
      if (source === '../llm/providerManager.js' || source === '../llm/providerManager.ts') {
        return BROWSER_PROVIDER_PATH;
      }
      if (source.startsWith('.')) {
        const cleanSource = source.replace(/\.(?:js|ts)$/, '');
        const resolved = path.resolve(path.dirname(importer), cleanSource).replace(/\\/g, '/');
        if (resolved === SERVER_STORAGE_TARGET) {
          return BROWSER_STORE_PATH;
        }
        if (resolved === SERVER_PROVIDER_TARGET) {
          return BROWSER_PROVIDER_PATH;
        }
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const isStaticDemo =
    mode === 'pages' ||
    env.VITE_STATIC_DEMO === 'true' ||
    process.env.VITE_STATIC_DEMO === 'true';

  const basePath =
    env.VITE_BASE_PATH ||
    process.env.VITE_BASE_PATH ||
    (isStaticDemo ? '/worldloom/' : '/');

  return {
    base: basePath,
    plugins: [react(), ...(isStaticDemo ? [staticBrowserEnginePlugin()] : [])],
    define: {
      'import.meta.env.VITE_STATIC_DEMO': JSON.stringify(isStaticDemo ? 'true' : 'false'),
    },
    resolve: isStaticDemo
      ? {
          alias: [
            { find: '../storage/store.js', replacement: BROWSER_STORE_PATH },
            { find: '../llm/providerManager.js', replacement: BROWSER_PROVIDER_PATH },
          ],
        }
      : undefined,
    server: {
      port: 5173,
      fs: isStaticDemo ? { allow: [path.resolve(__dirname, '..')] } : undefined,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:4321',
          changeOrigin: true,
        },
        '/ws': {
          target: 'ws://127.0.0.1:4321',
          ws: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
