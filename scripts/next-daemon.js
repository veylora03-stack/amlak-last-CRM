const { spawn } = require('child_process');
const http = require('http');

const MAX_RESTARTS = 50;
const HEALTH_CHECK_INTERVAL = 10000;
let restartCount = 0;
let child = null;
let lastHealthOk = Date.now();
let isShuttingDown = false;

process.on('SIGTERM', () => { isShuttingDown = true; if (child) child.kill(); process.exit(0); });
process.on('SIGINT', () => { isShuttingDown = true; if (child) child.kill(); process.exit(0); });
process.on('SIGHUP', () => {}); // Ignore SIGHUP

function startServer() {
  if (isShuttingDown) return;
  console.log(`[daemon] Starting Next.js dev server (attempt ${restartCount + 1})...`);
  
  child = spawn('npx', ['next', 'dev', '-p', '3000', '--turbopack'], {
    cwd: '/home/z/my-project',
    env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=256' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false,
  });
  
  child.stdout.on('data', (data) => {
    process.stdout.write(data);
  });
  child.stderr.on('data', (data) => {
    process.stderr.write(data);
  });
  
  child.on('exit', (code, signal) => {
    console.log(`[daemon] Server exited with code ${code}, signal ${signal}`);
    child = null;
    if (!isShuttingDown && restartCount < MAX_RESTARTS) {
      restartCount++;
      const delay = Math.min(3000 * restartCount, 15000);
      console.log(`[daemon] Restarting in ${delay}ms...`);
      setTimeout(startServer, delay);
    }
  });
  
  child.on('error', (err) => {
    console.error(`[daemon] Server error:`, err);
    child = null;
  });
}

function healthCheck() {
  if (!child || isShuttingDown) return;
  const req = http.get('http://localhost:3000', (res) => {
    if (res.statusCode === 200) {
      lastHealthOk = Date.now();
      restartCount = 0; // Reset restart count on successful health check
    }
    res.resume();
  });
  req.on('error', () => {
    // Server down but not exited
    if (child && Date.now() - lastHealthOk > 60000) {
      console.log('[daemon] Server unresponsive for 60s, killing...');
      child.kill('SIGKILL');
    }
  });
  req.setTimeout(5000, () => {
    req.destroy();
  });
}

startServer();
setInterval(healthCheck, HEALTH_CHECK_INTERVAL);

// Keep process alive
setInterval(() => {}, 60000);
