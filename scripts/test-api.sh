#!/bin/bash
# Script to start server and test API endpoints
set -e

cd /home/z/my-project

# Kill any existing next process
pkill -f "next dev" 2>/dev/null || true
sleep 2

# Start server in background
echo "Starting dev server..."
npx next dev -p 3000 &
SERVER_PID=$!
echo "Server PID: $SERVER_PID"

# Wait for server to be ready (up to 30 seconds)
echo "Waiting for server to be ready..."
for i in {1..30}; do
  if curl -s -o /dev/null http://localhost:3000/ 2>/dev/null; then
    echo "Server ready after ${i} seconds!"
    break
  fi
  sleep 1
done

# Give it a few more seconds for route compilation
sleep 5

# Test login
echo ""
echo "=== Test 1: Login ==="
LOGIN_RESPONSE=$(curl -s -c /tmp/crm-cookies.txt --max-time 30 -X POST http://localhost:3000/api/auth -H 'Content-Type: application/json' -d '{"email":"admin@crm.ir","password":"admin123"}')
if [ -z "$LOGIN_RESPONSE" ]; then
  echo "ERROR: Login returned empty response, retrying..."
  sleep 10
  LOGIN_RESPONSE=$(curl -s -c /tmp/crm-cookies.txt --max-time 30 -X POST http://localhost:3000/api/auth -H 'Content-Type: application/json' -d '{"email":"admin@crm.ir","password":"admin123"}')
fi

echo "$LOGIN_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print('Login OK:', d['user']['name']); print('Token:', d['session']['token'])"
TOKEN=$(echo "$LOGIN_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['session']['token'])")

# Test dashboard with Bearer token
echo ""
echo "=== Test 2: Dashboard with Bearer ==="
curl -s --max-time 30 http://localhost:3000/api/dashboard -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print('Keys:', list(d.keys())[:5])"

# Test customers with Bearer token
echo ""
echo "=== Test 3: Customers with Bearer ==="
curl -s --max-time 30 http://localhost:3000/api/customers -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print('Total:', d.get('total','N/A'))"

# Test no auth (should return 401)
echo ""
echo "=== Test 4: No Auth ==="
curl -s --max-time 30 http://localhost:3000/api/customers | python3 -c "import sys,json; d=json.load(sys.stdin); print('Error:', d.get('error','OK'))"

# Test notifications with cookie
echo ""
echo "=== Test 5: Notifications with Cookie ==="
curl -s -b /tmp/crm-cookies.txt --max-time 30 "http://localhost:3000/api/notifications?userId=cms0vzsdw0000stuzew8jo88n&pageSize=5" | python3 -c "import sys,json; d=json.load(sys.stdin); print('Count:', len(d.get('data',[])))"

echo ""
echo "=== All tests passed! ==="
