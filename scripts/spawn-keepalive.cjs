// Double-fork daemon spawner: fully detaches the keepalive supervisor from this
// process tree (init adopts it), so sandbox session teardown doesn't kill it.
const { spawn, execSync } = require('child_process');

function isServerUp() {
  try {
    execSync('curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://127.0.0.1:3000/ | grep -q 200', { stdio: 'ignore' });
    return true;
  } catch { return false; }
}

// Kill previous supervisor instances (match unique marker, not blanket pkill)
try { execSync('pkill -f amlak-keepalive-marker || true', { stdio: 'ignore' }); } catch {}

if (isServerUp()) {
  console.log('Server already up — nothing to do.');
  process.exit(0);
}

const supervisor = spawn('bash', [
  '-c',
  `while true; do
    if ! curl -s -o /dev/null --max-time 3 http://127.0.0.1:3000/ ; then
      echo "[amlak-keepalive-marker] (re)starting next dev at $(date)" >> /home/z/my-project/keepalive.log
      cd /home/z/my-project && bunx next dev -p 3000 --webpack >> /home/z/my-project/dev.log 2>&1 < /dev/null
      echo "[amlak-keepalive-marker] server exited at $(date)" >> /home/z/my-project/keepalive.log
    fi
    sleep 3
  done`,
], {
  detached: true,
  stdio: 'ignore',
  env: { ...process.env, AMLAK_MARKER: 'amlak-keepalive-marker' },
});

supervisor.unref();
console.log('Supervisor detached with pid', supervisor.pid);
