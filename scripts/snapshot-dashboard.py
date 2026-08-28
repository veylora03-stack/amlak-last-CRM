import subprocess, json

# Get auth token first
auth_result = subprocess.run([
    'curl', '-s', '-X', 'POST', 'http://localhost:3000/api/auth',
    '-H', 'Content-Type: application/json',
    '-d', '{"email":"admin@crm.ir","password":"admin123"}'
], capture_output=True, text=True)
token = json.loads(auth_result.stdout)['session']['token']

# Take snapshot with agent-browser
result = subprocess.run([
    'agent-browser', 'snapshot',
    '--url', 'http://localhost:3000',
    '--cookie', f'session_token={token}'
], capture_output=True, text=True, timeout=30)
print(result.stdout[:3000])
print(result.stderr[:1000] if result.stderr else "")
