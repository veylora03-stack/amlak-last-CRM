#!/bin/bash
while true; do
  if ! curl -s -o /dev/null http://localhost:3000 2>/dev/null; then
    cd /home/z/my-project
    NODE_OPTIONS="--max-old-space-size=512" npx next start -p 3000 &
    sleep 5
  fi
  sleep 10
done
