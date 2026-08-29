import { cp, mkdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const dbDir = path.join(root, 'db');
const dbFile = path.join(dbDir, 'custom.db');

await mkdir(dbDir, { recursive: true });
try {
  await access(dbFile, constants.F_OK);
  const backup = path.join(dbDir, `custom.backup-${Date.now()}.db`);
  await cp(dbFile, backup);
  console.log(`SQLite backup created: ${path.basename(backup)}`);
} catch {
  console.log('(no existing db to backup)');
}

const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const child = spawn(command, ['prisma', 'db', 'push', '--accept-data-loss'], {
  cwd: root,
  stdio: 'inherit',
  shell: false,
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
