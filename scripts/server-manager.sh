#!/bin/bash
# CRM Server Manager - Keeps the server alive with auto-restart
cd /home/z/my-project

# Copy static files for standalone build
cp -rn .next/static .next/standalone/.next/static 2>/dev/null
cp -rn public .next/standalone/public 2>/dev/null

MAX_RETRIES=5
RETRY_COUNT=0

while [ $RETRY_COUNT -lt $MAX_RETRIES ]; do
    echo "[$(date)] Starting CRM server (attempt $((RETRY_COUNT+1))/$MAX_RETRIES)..."
    
    # Start server
    node --max-old-space-size=512 .next/standalone/server.js 2>&1
    EXIT_CODE=$?
    
    echo "[$(date)] Server exited with code $EXIT_CODE"
    
    # If the server was intentionally stopped, don't restart
    if [ $EXIT_CODE -eq 0 ]; then
        echo "[$(date)] Server stopped gracefully"
        break
    fi
    
    RETRY_COUNT=$((RETRY_COUNT+1))
    
    if [ $RETRY_COUNT -lt $MAX_RETRIES ]; then
        echo "[$(date)] Restarting in 3 seconds..."
        sleep 3
    fi
done

echo "[$(date)] Server manager exiting after $RETRY_COUNT attempts"
