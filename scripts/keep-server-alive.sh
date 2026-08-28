#!/bin/bash
cd /home/z/my-project
echo "$(date): Starting server..." >> /tmp/server-lifecycle.log
HOSTNAME=0.0.0.0 PORT=3000 node .next/standalone/server.js
echo "$(date): Server exited with code $?" >> /tmp/server-lifecycle.log
