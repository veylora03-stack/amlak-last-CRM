const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');

const PID_FILE = '/home/z/my-project/server.pid';
const LOG_FILE = '/home/z/my-project/server.log';

function startServer() {
  const child = spawn('npx', ['next', 'start', '-p', '3000'], {
    cwd: '/home/z/my-project',
    env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=512' },
    stdio: ['ignore', fs.openSync(LOG_FILE, 'a'), fs.openSync(LOG_FILE, 'a')],
    detached: true,
  });
  
  child.unref();
  fs.writeFileSync(PID_FILE, child.pid.toString());
  console.log(`Server started with PID ${child.pid}`);
  
  child.on('exit', (code) => {
    console.log(`Server exited with code ${code}, restarting...`);
    setTimeout(startServer, 5000);
  });
}

startServer();

// Keep this process alive
setInterval(() => {
  const req = http.get('http://localhost:3000', (res) => {
    res.resume();
  });
  req.on('error', () => {});
  req.setTimeout(3000, () => req.destroy());
}, 30000);
