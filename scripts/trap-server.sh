#!/bin/bash
# Server wrapper that traps all signals to understand why it's killed

trap 'echo "Received SIGHUP" >> /home/z/my-project/signal.log; exit 0' SIGHUP
trap 'echo "Received SIGINT" >> /home/z/my-project/signal.log; exit 0' SIGINT
trap 'echo "Received SIGTERM" >> /home/z/my-project/signal.log; exit 0' SIGTERM
trap 'echo "Received SIGQUIT" >> /home/z/my-project/signal.log; exit 0' SIGQUIT

cd /home/z/my-project/.next/standalone
export PORT=3000
export HOSTNAME=0.0.0.0
export NODE_ENV=production

echo "Server wrapper started at $(date)" >> /home/z/my-project/signal.log

exec node server.js
