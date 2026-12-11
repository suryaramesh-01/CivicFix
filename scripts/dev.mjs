import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const serverDir = path.join(root, 'server');

const backend = spawn(process.execPath, ['index.js'], {
  cwd: serverDir,
  stdio: 'inherit',
});

const frontend = spawn(
  process.execPath,
  [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')],
  {
    cwd: root,
    stdio: 'inherit',
  },
);

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
backend.on('exit', (code) => {
  if (code && code !== 0) {
    frontend.kill();
    process.exit(code);
  }
});
