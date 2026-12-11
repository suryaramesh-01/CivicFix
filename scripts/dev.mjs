import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const serverDir = path.join(root, 'server');
const apiPort = process.env.PORT || 5000;

const backend = spawn(process.execPath, ['index.js'], {
  cwd: serverDir,
  stdio: 'inherit',
});

async function waitForBackend(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${apiPort}/api/health`);
      if (res.ok) return;
    } catch {
      // Backend still starting MongoDB
    }
    await new Promise((r) => setTimeout(r, 300));
  }
}

let frontend = null;

waitForBackend().then(() => {
  frontend = spawn(
    process.execPath,
    [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')],
    {
      cwd: root,
      stdio: 'inherit',
    },
  );
});

function shutdown() {
  backend.kill();
  frontend?.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
backend.on('exit', (code) => {
  if (code && code !== 0) {
    frontend?.kill();
    process.exit(code);
  }
});
