#!/bin/bash
# Keep-alive supervisor for the Next.js dev server (localhost-only sandbox).
# Restarts `next dev` whenever it dies. Logs to dev.log (truncated per start).
cd /home/z/my-project
while true; do
  echo "[keepalive] starting next dev at $(date)" >> /home/z/my-project/keepalive.log
  bunx next dev -p 3000 >> /home/z/my-project/dev.log 2>&1 < /dev/null
  echo "[keepalive] next dev exited ($?) at $(date) — restarting in 2s" >> /home/z/my-project/keepalive.log
  sleep 2
done
