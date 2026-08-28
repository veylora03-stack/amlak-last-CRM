#!/usr/bin/env python3
"""CRM Test — runs all tests in one process while server is alive."""
import subprocess, json, time, sys, os

# Start server
env = os.environ.copy()
env["HOSTNAME"] = "0.0.0.0"
env["PORT"] = "3000"
env["NODE_ENV"] = "production"

proc = subprocess.Popen(
    ["node", ".next/standalone/server.js"],
    cwd="/home/z/my-project",
    env=env,
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
)
time.sleep(3)

import urllib.request, urllib.error

BASE = "http://127.0.0.1:3000"
results = []

def api(method, path, data=None, token=None):
    url = f"{BASE}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read())
        except:
            return e.code, {"error": str(e)}
    except Exception as e:
        return 0, {"error": str(e)}

def test(name, ok, detail=""):
    results.append((name, ok, detail))
    print(f"  {'✓' if ok else '✗'} {name}: {detail}")

# ── AUTH ──
print("[AUTH]")
status, data = api("POST", "/api/auth", {"email": "admin@crm.ir", "password": "admin123"})
test("Login (admin)", status == 200 and "session" in data, f"status={status}")
token = data.get("session", {}).get("token", "")

status, data = api("POST", "/api/auth", {"email": "admin@crm.ir", "password": "wrong"})
test("Invalid login rejected", status == 401, f"status={status}")

status, data = api("GET", "/api/dashboard")
test("Auth required (no token)", status == 401, f"status={status}")

if not token:
    print("No token — aborting")
    proc.terminate()
    sys.exit(1)

# ── DASHBOARD ──
print("\n[DASHBOARD]")
status, data = api("GET", "/api/dashboard", token=token)
test("Dashboard loads", status == 200 and "stats" in data, f"status={status}")

# ── PROPERTIES ──
print("\n[PROPERTIES]")
status, data = api("GET", "/api/properties?type=SALE", token=token)
sale_props = data.get("data", []) if isinstance(data, dict) else []
test("Sale properties list", status == 200, f"count={len(sale_props)}")

status, data = api("GET", "/api/properties?type=RENTAL", token=token)
rental_props = data.get("data", []) if isinstance(data, dict) else []
test("Rental properties list", status == 200, f"count={len(rental_props)}")

# Property detail
if sale_props:
    pid = sale_props[0].get("id", "")
    status, data = api("GET", f"/api/properties/{pid}", token=token)
    has_real = bool(data.get("title") or data.get("area") or data.get("price"))
    test("Property detail", status == 200, f"title={data.get('title','?')}, area={data.get('area','?')}, price={data.get('price','?')}")
    test("Property has real data", has_real, f"has_real={has_real}, keys={list(data.keys())[:10]}")
else:
    test("Property detail", False, "No sale properties")

# ── CUSTOMERS ──
print("\n[CUSTOMERS]")
status, data = api("GET", "/api/customers", token=token)
custs = data.get("data", []) if isinstance(data, dict) else []
test("Customers list", status == 200, f"count={len(custs)}")

if custs:
    cid = custs[0].get("id", "")
    status, data = api("GET", f"/api/customers/{cid}", token=token)
    test("Customer detail", status == 200, f"name={data.get('fullName', data.get('name', '?'))}")

# ── REQUIREMENTS ──
print("\n[REQUIREMENTS]")
status, data = api("GET", "/api/requirements", token=token)
reqs = data.get("data", []) if isinstance(data, dict) else []
test("Requirements list", status == 200, f"count={len(reqs)}")

if reqs:
    rid = reqs[0].get("id", "")
    status, data = api("GET", f"/api/requirements/{rid}/matches", token=token)
    matches = data.get("matches", data.get("data", [])) if isinstance(data, dict) else []
    test("Requirement matches", status == 200, f"match_count={len(matches)}")
    if matches:
        m = matches[0]
        test("Match has score", bool(m.get("matchScore") or m.get("score") or m.get("totalScore")), f"matchScore={m.get('matchScore', m.get('score', m.get('totalScore', '?')))}")

# ── OTHER ENDPOINTS ──
print("\n[OTHER ENDPOINTS]")
status, _ = api("GET", "/api/contracts", token=token)
test("Contracts", status == 200, f"status={status}")

status, _ = api("GET", "/api/followups", token=token)
test("Followups", status == 200, f"status={status}")

status, _ = api("GET", "/api/users", token=token)
test("Users", status == 200, f"status={status}")

status, _ = api("GET", "/api/regions", token=token)
test("Regions", status == 200, f"status={status}")

status, _ = api("GET", "/api/search?q=test", token=token)
test("Search", status == 200, f"status={status}")

status, _ = api("GET", "/api/notifications", token=token)
test("Notifications", status == 200, f"status={status}")

status, _ = api("GET", "/api/audit-logs", token=token)
test("Audit logs", status == 200, f"status={status}")

status, _ = api("GET", "/api/settings", token=token)
test("Settings", status == 200, f"status={status}")

# ── SECURITY ──
print("\n[SECURITY]")
# Check CORS headers
try:
    req = urllib.request.Request(f"{BASE}/api/dashboard", method="OPTIONS")
    req.add_header("Origin", "http://localhost:3000")
    with urllib.request.urlopen(req, timeout=5) as resp:
        cors = resp.headers.get("Access-Control-Allow-Origin", "")
        test("CORS headers", bool(cors), f"origin={cors}")
except Exception as e:
    test("CORS headers", False, str(e)[:100])

# ── SUMMARY ──
print("\n" + "=" * 60)
print("SUMMARY")
print("=" * 60)
passed = sum(1 for _, ok, _ in results if ok)
failed = sum(1 for _, ok, _ in results if not ok)
for name, ok, detail in results:
    print(f"  {'✓' if ok else '✗'} {name}: {detail}")
print(f"\nTotal: {passed} passed, {failed} failed out of {len(results)} tests")

proc.terminate()
