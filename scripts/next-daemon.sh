#!/bin/bash
# Keep Next.js dev server running
cd /home/z/my-project
while true; do
  echo "[$(date)] Starting Next.js dev server..."
  NODE_OPTIONS="--max-old-space-size=384" npx next dev --port 3000
  EXIT_CODE=$?
  echo "[$(date)] Next.js exited with code $EXIT_CODE, restarting in 5s..."
  sleep 5
done
