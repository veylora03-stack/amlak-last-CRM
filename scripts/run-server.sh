#!/bin/bash
cd /home/z/my-project
export PORT=3000
export HOSTNAME=0.0.0.0

# Kill any existing server
pkill -f "standalone/server.js" 2>/dev/null || true
sleep 1

# Start server and write PID
node .next/standalone/server.js &
SERVER_PID=$!
echo $SERVER_PID > /home/z/my-project/server.pid
echo "Server started with PID $SERVER_PID"

# Wait for server to be ready
sleep 2

# Keep this script running to prevent the server from being orphaned
wait $SERVER_PID
