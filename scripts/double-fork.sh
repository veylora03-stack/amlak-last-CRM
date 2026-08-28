#!/bin/bash
# Double-fork daemonization script
# This ensures the server process is completely detached from the parent bash session
# The double-fork technique: fork -> setsid -> fork again -> exec server

cd /home/z/my-project/.next/standalone
export PORT=3000
export HOSTNAME=0.0.0.0  
export NODE_ENV=production

# First fork: create intermediate process
( 
    # Second fork: create daemon process in new session
    setsid node server.js >> /home/z/my-project/server-daemon.log 2>&1 & 
    # Exit the intermediate process immediately
    exit 0
) &

# Wait for the server to start
sleep 3
echo "Server daemonized via double-fork"
