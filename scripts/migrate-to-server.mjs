#!/usr/bin/env node
/**
 * One-Click Server Migration Tool for Worldloom (织世沙盘).
 * Inspired by maestro-commercialization's migration pipeline.
 *
 * Packs the current working tree (and optional saved worlds), verifies SHA-256
 * checksums, uploads over SSH/SCP to your Linux VPS, and executes
 * deploy/easy-deploy.sh remotely (Docker Compose + automatic Private Access Key).
 *
 * Examples:
 *   # 1. Fastest one-click IP-direct deployment (with auto-generated Access Key):
 *   node scripts/migrate-to-server.mjs --server root@1.2.3.4
 *
 *   # 2. Custom Access Key + Domain + automatic Nginx & Let's Encrypt HTTPS:
 *   node scripts/migrate-to-server.mjs --server root@1.2.3.4 --domain worldloom.example.com --email ops@example.com
 *
 *   # 3. Code-only update (keep existing server saved worlds & .env keys untouched):
 *   node scripts/migrate-to-server.mjs --server root@1.2.3.4 --skip-data --keep-remote-env
 *
 *   # 4. Offline pack-only (produces ./deploy-bundle/ ready for manual upload):
 *   node scripts/migrate-to-server.mjs --pack-only
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);

function usage() {
  console.log(`Worldloom (织世沙盘) One-Click Server Migration

Usage:
  node scripts/migrate-to-server.mjs --server <user@host> [options]
  node scripts/migrate-to-server.mjs --pack-only [options]

Connection & Target Options:
  --server <user@host>    SSH target (e.g. root@1.2.3.4). Required unless --pack-only
  --ssh-port <port>       SSH port (default: 22)
  --key <path>            SSH private key file (optional)
  --remote-dir <path>     Parent install directory on server (default: /opt)

App, Security & URL Options:
  --public-url <url>      Public access URL (default: http://<server-host>:<port> or https://<domain>)
  --domain <host>         Production domain for HTTPS + Nginx reverse proxy
  --email <email>         Contact email for Let's Encrypt HTTPS certificate (with --domain)
  --no-nginx              With --domain, skip automatic Nginx/Certbot (use existing proxy)
  --port <port>           Public port for Worldloom (default: 4321)
  --access-key <key>      Set explicit private Access Key (auto-generated on server if omitted)

Bundle & Data Options:
  --pack-only             Only build ./deploy-bundle/ locally without SSH upload
  --out-dir <dir>         Local bundle output directory (default: ./deploy-bundle)
  --skip-data             Migrate code & config only; keep existing server data/ untouched
  --keep-remote-env       Do not overwrite existing .env file on the remote server
  --skip-swap             Do not auto-create 4GB swapfile on server
  --help, -h              Show this help`);
}

if (args.includes('--help') || args.includes('-h')) {
  usage();
  process.exit(0);
}

function getFlag(name, fallback = '') {
  const idx = args.indexOf(name);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
}

const packOnly = args.includes('--pack-only');
const server = getFlag('--server');
const sshPort = getFlag('--ssh-port', '22');
const identityFile = getFlag('--key');
const remoteDir = (getFlag('--remote-dir', '/opt') || '/opt').replace(/\/+$/, '');
const domain = getFlag('--domain');
const email = getFlag('--email');
const noNginx = args.includes('--no-nginx');
const port = getFlag('--port', '4321');
const accessKey = getFlag('--access-key');
let publicUrl = getFlag('--public-url');
const skipData = args.includes('--skip-data');
const keepRemoteEnv = args.includes('--keep-remote-env');
const skipSwap = args.includes('--skip-swap');
const outDir = path.resolve(root, getFlag('--out-dir', 'deploy-bundle'));

if (!packOnly && !server) {
  console.error('Error: provide --server <user@host> or use --pack-only.\n');
  usage();
  process.exit(2);
}
if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
  throw new Error(`Invalid --port: ${port}`);
}
if (!/^[1-9]\d{0,4}$/.test(sshPort) || Number(sshPort) > 65535) {
  throw new Error(`Invalid --ssh-port: ${sshPort}`);
}

const serverHost = server ? (server.includes('@') ? server.split('@').pop() : server) : '';
if (!publicUrl && !domain && serverHost) {
  publicUrl = `http://${serverHost}:${port}`;
}

function sha256File(filePath) {
  const hash = createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  const buffer = Buffer.alloc(1024 * 1024);
  try {
    let bytesRead;
    while ((bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

function runChecked(command, cmdArgs, label) {
  const result = spawnSync(command, cmdArgs, { stdio: 'inherit' });
  if (result.error) {
    throw new Error(`${label} failed to launch (${command}): ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status}`);
  }
}

function copyFiltered(srcRoot, dstRoot, ignoreDirNames, ignoreFileFn, normalizeLfExts = new Set(['.sh'])) {
  fs.mkdirSync(dstRoot, { recursive: true });
  let count = 0;
  const walk = (src, dst, relBase) => {
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (ignoreDirNames.has(entry.name)) continue;
        walk(path.join(src, entry.name), path.join(dst, entry.name), rel);
      } else if (entry.isFile()) {
        if (ignoreFileFn(entry.name, rel)) continue;
        fs.mkdirSync(dst, { recursive: true });
        const srcFile = path.join(src, entry.name);
        const dstFile = path.join(dst, entry.name);
        const ext = path.extname(entry.name).toLowerCase();
        if (normalizeLfExts.has(ext)) {
          const content = fs.readFileSync(srcFile, 'utf8').replace(/\r\n/g, '\n');
          fs.writeFileSync(dstFile, content, 'utf8');
        } else {
          fs.copyFileSync(srcFile, dstFile);
        }
        count += 1;
      }
    }
  };
  walk(srcRoot, dstRoot, '');
  return count;
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function buildInstallScript({ remoteBase, deployArgs, hasData, preserveEnv, codeSha, dataSha }) {
  const lines = [
    '#!/usr/bin/env bash',
    'set -Eeuo pipefail',
    '',
    'BUNDLE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"',
    `TARGET_BASE=${shellQuote(remoteBase)}`,
    'mkdir -p "$TARGET_BASE"',
    '',
    'echo "==> Verifying archive checksums..."',
    `echo "${codeSha}  $BUNDLE_DIR/worldloom-code-bundle.tar.gz" | sha256sum -c -`,
  ];
  if (hasData && dataSha) {
    lines.push(`echo "${dataSha}  $BUNDLE_DIR/worldloom-data-bundle.tar.gz" | sha256sum -c -`);
  }
  lines.push(
    '',
    'echo "==> Extracting Worldloom code to $TARGET_BASE/worldloom..."',
    'SAVED_ENV=""',
    ...(preserveEnv
      ? ['if [[ -f "$TARGET_BASE/worldloom/.env" ]]; then SAVED_ENV="$(mktemp)"; cp "$TARGET_BASE/worldloom/.env" "$SAVED_ENV"; fi']
      : []),
    'tar -xzf "$BUNDLE_DIR/worldloom-code-bundle.tar.gz" -C "$TARGET_BASE"',
    'if [[ -n "$SAVED_ENV" ]]; then mv -f "$SAVED_ENV" "$TARGET_BASE/worldloom/.env"; fi',
    'chmod +x "$TARGET_BASE/worldloom/deploy/"*.sh 2>/dev/null || true',
    '',
    'cd "$TARGET_BASE/worldloom"',
    `exec bash deploy/easy-deploy.sh ${deployArgs.map(shellQuote).join(' ')} "$@"`,
    ''
  );
  return lines.join('\n');
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const codeArchive = path.join(outDir, 'worldloom-code-bundle.tar.gz');
  const dataArchive = path.join(outDir, 'worldloom-data-bundle.tar.gz');
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'worldloom-code-stage-'));

  try {
    console.log('==> Step 1/4: Packing Worldloom application code...');
    const ignoredDirs = new Set([
      '.git',
      'node_modules',
      'dist',
      'data',
      'deploy-bundle',
      'coverage',
      'test-results',
      'playwright-report',
    ]);
    const fileCount = copyFiltered(
      root,
      path.join(stageDir, 'worldloom'),
      ignoredDirs,
      (name, rel) => {
        if (name.endsWith('.log') || name.endsWith('.tsbuildinfo') || name.endsWith('.tar.gz') || name.endsWith('.tgz')) {
          return true;
        }
        if (keepRemoteEnv && rel === '.env') return true;
        if (rel.startsWith('.env.') && rel !== '.env.example') return true;
        return false;
      }
    );
    console.log(`  [ok]   worldloom (${fileCount} files)`);

    if (fs.existsSync(codeArchive)) fs.rmSync(codeArchive, { force: true });
    runChecked('tar', ['-czf', codeArchive, '-C', stageDir, '.'], 'Pack code bundle');
    const codeSha = sha256File(codeArchive);
    const codeMb = (fs.statSync(codeArchive).size / 1048576).toFixed(2);
    console.log(`  [done] ${codeArchive} (${codeMb} MB, sha256=${codeSha.slice(0, 12)}...)`);

    let dataSha = '';
    const worldsDir = path.join(root, 'data', 'worlds');
    const hasLocalWorlds =
      !skipData &&
      fs.existsSync(worldsDir) &&
      fs.readdirSync(worldsDir).some((f) => f.endsWith('.json'));

    if (hasLocalWorlds) {
      console.log('\n==> Step 2/4: Packing saved simulation worlds...');
      if (fs.existsSync(dataArchive)) fs.rmSync(dataArchive, { force: true });
      runChecked('tar', ['-czf', dataArchive, '-C', path.join(root, 'data'), 'worlds'], 'Pack saved worlds');
      dataSha = sha256File(dataArchive);
      const dataMb = (fs.statSync(dataArchive).size / 1048576).toFixed(2);
      console.log(`  [done] ${dataArchive} (${dataMb} MB, sha256=${dataSha.slice(0, 12)}...)`);
    } else {
      console.log('\n==> Step 2/4: Skipped saved worlds packing (none found or --skip-data).');
      if (fs.existsSync(dataArchive)) fs.rmSync(dataArchive, { force: true });
    }

    const remoteStaging = `${remoteDir}/worldloom-migration-staging`;
    const deployArgs = ['--port', port];
    if (domain) {
      deployArgs.push('--domain', domain);
      if (email) deployArgs.push('--email', email);
      if (noNginx) deployArgs.push('--no-nginx');
    } else if (publicUrl) {
      deployArgs.push('--public-url', publicUrl);
    }
    if (accessKey) deployArgs.push('--access-key', accessKey);
    if (skipSwap) deployArgs.push('--skip-swap');
    if (hasLocalWorlds) deployArgs.push('--data-bundle', `${remoteStaging}/worldloom-data-bundle.tar.gz`);

    const offlineArgs = deployArgs.map((item) =>
      item === `${remoteStaging}/worldloom-data-bundle.tar.gz` ? '__BUNDLE_DATA__' : item
    );
    const offlineScript = buildInstallScript({
      remoteBase: remoteDir,
      deployArgs: offlineArgs,
      hasData: hasLocalWorlds,
      preserveEnv: keepRemoteEnv,
      codeSha,
      dataSha,
    }).replace("'__BUNDLE_DATA__'", '"$BUNDLE_DIR/worldloom-data-bundle.tar.gz"');

    const installScriptPath = path.join(outDir, 'install-on-server.sh');
    fs.writeFileSync(installScriptPath, offlineScript, 'utf8');

    const sums = [`${codeSha}  worldloom-code-bundle.tar.gz`];
    if (hasLocalWorlds) sums.push(`${dataSha}  worldloom-data-bundle.tar.gz`);
    fs.writeFileSync(path.join(outDir, 'SHA256SUMS.txt'), sums.join('\n') + '\n', 'utf8');

    if (packOnly) {
      console.log('\n========================================');
      console.log('Offline migration bundle is ready!');
      console.log(`  Folder: ${outDir}`);
      console.log(
        '  Files:  worldloom-code-bundle.tar.gz' +
          (hasLocalWorlds ? ', worldloom-data-bundle.tar.gz' : '') +
          ', install-on-server.sh, SHA256SUMS.txt'
      );
      console.log('\nUpload to your Linux server and run:');
      console.log(`  scp -r "${outDir}" root@<VPS_IP>:${remoteStaging}`);
      console.log(`  ssh root@<VPS_IP> "bash ${remoteStaging}/install-on-server.sh --public-url http://<VPS_IP>:${port}"`);
      console.log('========================================');
      return;
    }

    const sshBaseArgs = ['-p', sshPort, '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=10'];
    const scpBaseArgs = ['-P', sshPort];
    if (identityFile) {
      sshBaseArgs.push('-i', identityFile);
      scpBaseArgs.push('-i', identityFile);
    }

    console.log(`\n==> Step 3/4: Uploading migration bundle to ${server}:${remoteStaging}...`);
    runChecked('ssh', [...sshBaseArgs, server, `mkdir -p ${shellQuote(remoteStaging)}`], 'Create remote staging dir');
    const uploadFiles = [codeArchive, installScriptPath, path.join(outDir, 'SHA256SUMS.txt')];
    if (hasLocalWorlds) uploadFiles.push(dataArchive);
    runChecked('scp', [...scpBaseArgs, ...uploadFiles, `${server}:${remoteStaging}/`], 'Upload bundle via SCP');

    console.log(`\n==> Step 4/4: Running remote one-click installation on ${server}...`);
    runChecked('ssh', ['-t', ...sshBaseArgs, server, `bash ${shellQuote(`${remoteStaging}/install-on-server.sh`)}`], 'Remote deploy');

    console.log('\nMigration complete! You can clean up staging on the server anytime:');
    console.log(`  ssh -p ${sshPort} ${server} "rm -rf ${remoteStaging}"`);
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`\n[error] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
