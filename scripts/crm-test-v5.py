#!/usr/bin/env python3
"""CRM Comprehensive Test — starts server, runs ALL tests including security, reports results."""
import subprocess, json, time, sys, os, urllib.request, urllib.error

BASE = "http://127.0.0.1:3000"
results = []

def api(method, path, data=None, token=None, headers_extra=None):
    url = f"{BASE}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if headers_extra:
        headers.update(headers_extra)
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read()), dict(resp.headers)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read()), dict(e.headers)
        except:
            return e.code, {"error": str(e)}, {}
    except Exception as e:
        return 0, {"error": str(e)}, {}

def test(name, ok, detail=""):
    results.append((name, ok, detail))
    print(f"  {'✓' if ok else '✗'} {name}: {detail}")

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

# ── AUTH ──
print("[AUTH]")
status, data, _ = api("POST", "/api/auth", {"email": "admin@crm.ir", "password": "admin123"})
test("Login (admin)", status == 200 and "session" in data, f"status={status}")
token = data.get("session", {}).get("token", "")

status, data, _ = api("POST", "/api/auth", {"email": "admin@crm.ir", "password": "wrong"})
test("Invalid login rejected", status == 401, f"status={status}")

status, data, _ = api("GET", "/api/dashboard")
test("Auth required (no token)", status == 401, f"status={status}")

if not token:
    print("No token — aborting")
    proc.terminate()
    sys.exit(1)

# ── DASHBOARD ──
print("\n[DASHBOARD]")
status, data, _ = api("GET", "/api/dashboard", token=token)
test("Dashboard loads", status == 200 and "stats" in data, f"status={status}")

# ── PROPERTIES ──
print("\n[PROPERTIES]")
status, data, _ = api("GET", "/api/properties?type=SALE", token=token)
sale_props = data.get("data", []) if isinstance(data, dict) else []
test("Sale properties list", status == 200, f"count={len(sale_props)}")

status, data, _ = api("GET", "/api/properties?type=RENTAL", token=token)
rental_props = data.get("data", []) if isinstance(data, dict) else []
test("Rental properties list", status == 200, f"count={len(rental_props)}")

if sale_props:
    pid = sale_props[0].get("id", "")
    status, data, _ = api("GET", f"/api/properties/{pid}", token=token)
    has_real = bool(data.get("title") or data.get("buildingArea") or data.get("saleInfo"))
    test("Property detail", status == 200, f"title={data.get('title','?')}, buildingArea={data.get('buildingArea','?')}, has_saleInfo={bool(data.get('saleInfo'))}")
    test("Property has real data", has_real, f"has_real={has_real}")
else:
    test("Property detail", False, "No sale properties")

# ── CUSTOMERS ──
print("\n[CUSTOMERS]")
status, data, _ = api("GET", "/api/customers", token=token)
custs = data.get("data", []) if isinstance(data, dict) else []
test("Customers list", status == 200, f"count={len(custs)}")

if custs:
    cid = custs[0].get("id", "")
    status, data, _ = api("GET", f"/api/customers/{cid}", token=token)
    test("Customer detail", status == 200, f"fullName={data.get('fullName', '?')}")

# ── REQUIREMENTS ──
print("\n[REQUIREMENTS]")
status, data, _ = api("GET", "/api/requirements", token=token)
reqs = data.get("data", []) if isinstance(data, dict) else []
test("Requirements list", status == 200, f"count={len(reqs)}")

if reqs:
    rid = reqs[0].get("id", "")
    status, data, _ = api("GET", f"/api/requirements/{rid}/matches", token=token)
    matches = data.get("matches", data.get("data", [])) if isinstance(data, dict) else []
    test("Requirement matches", status == 200, f"match_count={len(matches)}")
    if matches:
        m = matches[0]
        test("Match has score", bool(m.get("matchScore") or m.get("score")), f"matchScore={m.get('matchScore', '?')}")

# ── OTHER ENDPOINTS ──
print("\n[OTHER ENDPOINTS]")
for endpoint in ["contracts", "followups", "users", "regions", "notifications", "audit-logs", "settings"]:
    status, _, _ = api("GET", f"/api/{endpoint}", token=token)
    test(endpoint.capitalize(), status == 200, f"status={status}")

status, _, _ = api("GET", "/api/search?q=test", token=token)
test("Search", status == 200, f"status={status}")

# ── SECURITY ──
print("\n[SECURITY]")

# 1. CSRF Protection
status, _, _ = api("POST", "/api/customers", {"name": "test"}, headers_extra={"Content-Type": "text/plain"})
test("CSRF: Non-JSON POST blocked", status in [401, 403], f"status={status}")

# 2. Rate Limiting
rate_limited = False
for i in range(8):
    status, _, _ = api("POST", "/api/auth", {"email": "rate@test.com", "password": "wrong"})
    if status == 429:
        rate_limited = True
        break
test("Rate limiting on auth", rate_limited, f"rate_limited={rate_limited}")

# 3. CORS Headers
try:
    req = urllib.request.Request(f"{BASE}/api/dashboard", method="OPTIONS")
    req.add_header("Origin", "http://localhost:3000")
    with urllib.request.urlopen(req, timeout=5) as resp:
        cors = resp.headers.get("Access-Control-Allow-Origin", "")
        test("CORS headers", bool(cors), f"origin={cors}")
except Exception as e:
    test("CORS headers", False, str(e)[:100])

# 4. Security Headers
status, _, headers = api("GET", "/api/dashboard", token=token)
has_xcto = headers.get("x-content-type-options", "") == "nosniff"
has_xfo = headers.get("x-frame-options", "") == "DENY"
has_csp = "content-security-policy" in [k.lower() for k in headers.keys()]
test("Security headers (X-Content-Type-Options)", has_xcto, f"value={headers.get('x-content-type-options', '?')}")
test("Security headers (X-Frame-Options)", has_xfo, f"value={headers.get('x-frame-options', '?')}")
test("Security headers (CSP)", has_csp, f"present={has_csp}")

# 5. Auth required on all endpoints
print("\n[AUTH ON ALL ENDPOINTS]")
for endpoint in ["dashboard", "properties", "customers", "requirements", "contracts", "followups", "users", "settings"]:
    status, _, _ = api("GET", f"/api/{endpoint}")
    test(f"Auth required on /{endpoint}", status == 401, f"status={status}")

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
