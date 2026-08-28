#!/bin/bash
cd /home/z/my-project
while true; do
  node --max-old-space-size=512 .next/standalone/server.js
  echo "[$(date)] Server crashed, restarting in 2s..." >> /tmp/server-restarts.log
  sleep 2
done
