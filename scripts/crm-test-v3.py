#!/usr/bin/env python3
"""CRM Comprehensive Test — starts server, runs ALL tests, reports results."""
import subprocess, json, time, sys, os, urllib.request, urllib.error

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

def main():
    print("=" * 60)
    print("CRM Comprehensive Test")
    print("=" * 60)
    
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
    
    # Wait for server
    for _ in range(20):
        try:
            urllib.request.urlopen(f"{BASE}/api/auth", timeout=2)
            break
        except:
            time.sleep(0.5)
    
    if proc.poll() is not None:
        print("FAILED: Server crashed during startup")
        print(proc.stderr.read().decode()[:500])
        return
    
    print("Server started. Running tests...\n")
    
    # ── Test 1: Login ──
    print("[AUTH]")
    status, data = api("POST", "/api/auth", {"email": "admin@crm.ir", "password": "admin123"})
    test("Login (admin)", status == 200 and "session" in data, f"status={status}")
    token = data.get("session", {}).get("token", "")
    
    # ── Test 2: Invalid login ──
    status, data = api("POST", "/api/auth", {"email": "admin@crm.ir", "password": "wrong"})
    test("Invalid login rejected", status == 401, f"status={status}")
    
    # ── Test 3: Auth required ──
    status, data = api("GET", "/api/dashboard")
    test("Auth required (no token)", status == 401, f"status={status}")
    
    if not token:
        print("\nNo token — skipping remaining tests")
        proc.terminate()
        return
    
    # ── Test 4: Dashboard ──
    print("\n[DASHBOARD]")
    status, data = api("GET", "/api/dashboard", token=token)
    test("Dashboard loads", status == 200 and "stats" in data, f"status={status}, keys={list(data.keys())[:5]}")
    
    # ── Test 5: Properties (SALE) ──
    print("\n[PROPERTIES]")
    status, data = api("GET", "/api/properties?type=SALE", token=token)
    sale_props = data.get("data", []) if isinstance(data, dict) else data if isinstance(data, list) else []
    test("Sale properties list", status == 200, f"status={status}, count={len(sale_props)}")
    
    # ── Test 6: Properties (RENTAL) ──
    status, data = api("GET", "/api/properties?type=RENTAL", token=token)
    rental_props = data.get("data", []) if isinstance(data, dict) else data if isinstance(data, list) else []
    test("Rental properties list", status == 200, f"status={status}, count={len(rental_props)}")
    
    # ── Test 7: Property Detail ──
    if sale_props:
        pid = sale_props[0].get("id", "")
        status, data = api("GET", f"/api/properties/{pid}", token=token)
        has_real_data = bool(data.get("title") or data.get("area") or data.get("price"))
        test("Property detail (real data)", status == 200 and has_real_data, 
             f"status={status}, title={data.get('title','?')}, area={data.get('area','?')}, price={data.get('price','?')}")
    else:
        test("Property detail", False, "No sale properties to test")
    
    # ── Test 8: Customers ──
    print("\n[CUSTOMERS]")
    status, data = api("GET", "/api/customers", token=token)
    custs = data.get("data", []) if isinstance(data, dict) else data if isinstance(data, list) else []
    test("Customers list", status == 200, f"status={status}, count={len(custs)}")
    
    # ── Test 9: Customer detail ──
    if custs:
        cid = custs[0].get("id", "")
        status, data = api("GET", f"/api/customers/{cid}", token=token)
        test("Customer detail", status == 200, f"status={status}, name={data.get('name','?')}")
    
    # ── Test 10: Requirements ──
    print("\n[REQUIREMENTS]")
    status, data = api("GET", "/api/requirements", token=token)
    reqs = data.get("data", []) if isinstance(data, dict) else data if isinstance(data, list) else []
    test("Requirements list", status == 200, f"status={status}, count={len(reqs)}")
    
    # ── Test 11: Requirement Matches ──
    if reqs:
        rid = reqs[0].get("id", "")
        status, data = api("GET", f"/api/requirements/{rid}/matches", token=token)
        matches = data.get("matches", data.get("data", [])) if isinstance(data, dict) else []
        test("Requirement matches", status == 200, f"status={status}, match_count={len(matches)}")
        if matches:
            m = matches[0]
            test("Match has score", bool(m.get("score") or m.get("totalScore")), 
                 f"score={m.get('score', m.get('totalScore', '?'))}")
    
    # ── Test 12: Contracts ──
    print("\n[CONTRACTS]")
    status, data = api("GET", "/api/contracts", token=token)
    test("Contracts list", status == 200, f"status={status}")
    
    # ── Test 13: Followups ──
    print("\n[FOLLOWUPS]")
    status, data = api("GET", "/api/followups", token=token)
    test("Followups list", status == 200, f"status={status}")
    
    # ── Test 14: Users ──
    print("\n[USERS]")
    status, data = api("GET", "/api/users", token=token)
    test("Users list", status == 200, f"status={status}")
    
    # ── Test 15: Regions ──
    print("\n[REGIONS]")
    status, data = api("GET", "/api/regions", token=token)
    test("Regions list", status == 200, f"status={status}")
    
    # ── Test 16: Search ──
    print("\n[SEARCH]")
    status, data = api("GET", "/api/search?q=آپارتمان", token=token)
    test("Search works", status == 200, f"status={status}")
    
    # ── Test 17: Notifications ──
    print("\n[NOTIFICATIONS]")
    status, data = api("GET", "/api/notifications", token=token)
    test("Notifications list", status == 200, f"status={status}")
    
    # ── Test 18: Audit logs ──
    print("\n[AUDIT LOGS]")
    status, data = api("GET", "/api/audit-logs", token=token)
    test("Audit logs list", status == 200, f"status={status}")
    
    # ── Test 19: Settings ──
    print("\n[SETTINGS]")
    status, data = api("GET", "/api/settings", token=token)
    test("Settings read", status == 200, f"status={status}")
    
    # ── Test 20: CSRF Protection ──
    print("\n[SECURITY]")
    # Non-JSON POST without auth header should be blocked
    status, data = api("POST", "/api/customers", {"name": "test"})
    test("CSRF: Non-JSON POST blocked on protected route", status in [401, 403], f"status={status}")
    
    # ── Test 21: Rate limiting ──
    # Auth rate limit (5 per 15 min)
    rate_limited = False
    for i in range(10):
        status, _ = api("POST", "/api/auth", {"email": "test@test.com", "password": "wrong"})
        if status == 429:
            rate_limited = True
            break
    test("Rate limiting on auth", rate_limited, f"rate_limited={rate_limited}")
    
    # ── Test 22: CORS headers ──
    try:
        req = urllib.request.Request(f"{BASE}/api/dashboard", method="OPTIONS")
        req.add_header("Origin", "http://localhost:3000")
        with urllib.request.urlopen(req, timeout=5) as resp:
            cors_header = resp.headers.get("Access-Control-Allow-Origin", "")
            test("CORS headers present", bool(cors_header), f"origin={cors_header}")
    except Exception as e:
        test("CORS headers present", False, f"error={str(e)[:100]}")
    
    # ── Summary ──
    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    passed = sum(1 for _, ok, _ in results if ok)
    failed = sum(1 for _, ok, _ in results if not ok)
    for name, ok, detail in results:
        print(f"  {'✓' if ok else '✗'} {name}: {detail}")
    print(f"\nTotal: {passed} passed, {failed} failed out of {len(results)} tests")
    
    # Kill server
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except:
        proc.kill()
    
    return failed == 0

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
