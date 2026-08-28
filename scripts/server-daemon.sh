#!/bin/bash
# CRM Server Keep-Alive Daemon
# Restarts the server if it crashes, with exponential backoff
cd /home/z/my-project

export HOSTNAME=0.0.0.0
export PORT=3000
export NODE_ENV=production

LOG_FILE="/home/z/my-project/server.log"
PID_FILE="/home/z/my-project/server.pid"
MAX_RETRIES=5
RETRY_COUNT=0
BASE_DELAY=5

echo "[$(date)] Starting CRM server daemon..." > "$LOG_FILE"

while [ $RETRY_COUNT -lt $MAX_RETRIES ]; do
    echo "[$(date)] Starting server (attempt $((RETRY_COUNT+1))/$MAX_RETRIES)..." >> "$LOG_FILE"
    
    node .next/standalone/server.js >> "$LOG_FILE" 2>&1 &
    SERVER_PID=$!
    echo "$SERVER_PID" > "$PID_FILE"
    
    # Wait for server to start
    sleep 3
    
    # Check if server is still running
    if kill -0 $SERVER_PID 2>/dev/null; then
        echo "[$(date)] Server started successfully (PID: $SERVER_PID)" >> "$LOG_FILE"
        RETRY_COUNT=0  # Reset retry count on successful start
        
        # Wait for server to exit
        wait $SERVER_PID
        EXIT_CODE=$?
        echo "[$(date)] Server exited with code $EXIT_CODE" >> "$LOG_FILE"
    else
        echo "[$(date)] Server failed to start" >> "$LOG_FILE"
    fi
    
    RETRY_COUNT=$((RETRY_COUNT+1))
    DELAY=$((BASE_DELAY * RETRY_COUNT))
    echo "[$(date)] Restarting in ${DELAY}s..." >> "$LOG_FILE"
    sleep $DELAY
done

echo "[$(date)] Max retries reached. Exiting." >> "$LOG_FILE"
