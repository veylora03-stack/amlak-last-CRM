#!/bin/bash
cd /home/z/my-project
while true; do
  NODE_OPTIONS="--max-old-space-size=512" npx next dev -p 3000 --turbopack
  echo "[$(date)] Server crashed, restarting in 5s..."
  sleep 5
done
