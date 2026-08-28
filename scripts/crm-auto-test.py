#!/usr/bin/env python3
"""CRM Auto-Test Script — starts server, runs tests, reports results."""
import subprocess, json, time, sys, os, signal

BASE = "http://localhost:3000"
SERVER_PROC = None

def start_server():
    global SERVER_PROC
    env = os.environ.copy()
    env["HOSTNAME"] = "0.0.0.0"
    env["PORT"] = "3000"
    env["NODE_ENV"] = "production"
    
    SERVER_PROC = subprocess.Popen(
        ["node", ".next/standalone/server.js"],
        cwd="/home/z/my-project",
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    # Wait for server to start
    for _ in range(30):
        try:
            import urllib.request
            urllib.request.urlopen(f"{BASE}/api/auth", timeout=2)
            break
        except:
            time.sleep(1)
    else:
        print("FAILED: Server didn't start in 30s")
        return False
    return True

def stop_server():
    global SERVER_PROC
    if SERVER_PROC:
        SERVER_PROC.terminate()
        SERVER_PROC.wait(timeout=5)
        SERVER_PROC = None

def api_call(method, path, data=None, token=None):
    """Make an API call and return (status_code, response_json)"""
    import urllib.request, urllib.error
    url = f"{BASE}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        try:
            body = json.loads(e.read())
        except:
            body = {"error": str(e)}
        return e.code, body
    except Exception as e:
        return 0, {"error": str(e)}

def run_tests():
    results = []
    
    # Test 1: Login
    print("\n=== TEST 1: Login ===")
    status, data = api_call("POST", "/api/auth", {"email": "admin@crm.ir", "password": "admin123"})
    ok = status == 200 and "session" in data and "user" in data
    token = data.get("session", {}).get("token", "") if ok else ""
    results.append(("Login", ok, f"status={status}, has_token={bool(token)}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    if not token:
        print("  No token — skipping remaining tests")
        return results
    
    # Test 2: Dashboard
    print("\n=== TEST 2: Dashboard ===")
    status, data = api_call("GET", "/api/dashboard", token=token)
    ok = status == 200 and "stats" in data
    results.append(("Dashboard", ok, f"status={status}, keys={list(data.keys())[:5]}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    # Test 3: Properties (SALE)
    print("\n=== TEST 3: Sale Properties ===")
    status, data = api_call("GET", "/api/properties?type=SALE", token=token)
    prop_count = len(data.get("data", data.get("properties", []))) if isinstance(data, dict) else len(data) if isinstance(data, list) else 0
    ok = status == 200
    results.append(("Sale Properties", ok, f"status={status}, count={prop_count}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}, count={prop_count}")
    
    # Test 4: Properties (RENTAL)
    print("\n=== TEST 4: Rental Properties ===")
    status, data = api_call("GET", "/api/properties?type=RENTAL", token=token)
    prop_count = len(data.get("data", data.get("properties", []))) if isinstance(data, dict) else len(data) if isinstance(data, list) else 0
    ok = status == 200
    results.append(("Rental Properties", ok, f"status={status}, count={prop_count}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}, count={prop_count}")
    
    # Test 5: Customers
    print("\n=== TEST 5: Customers ===")
    status, data = api_call("GET", "/api/customers", token=token)
    cust_count = len(data.get("data", data.get("customers", []))) if isinstance(data, dict) else len(data) if isinstance(data, list) else 0
    ok = status == 200
    results.append(("Customers", ok, f"status={status}, count={cust_count}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}, count={cust_count}")
    
    # Test 6: Requirements
    print("\n=== TEST 6: Requirements ===")
    status, data = api_call("GET", "/api/requirements", token=token)
    req_count = len(data.get("data", data.get("requirements", []))) if isinstance(data, dict) else len(data) if isinstance(data, list) else 0
    ok = status == 200
    results.append(("Requirements", ok, f"status={status}, count={req_count}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}, count={req_count}")
    
    # Test 7: Property detail
    print("\n=== TEST 7: Property Detail ===")
    status, data = api_call("GET", "/api/properties?type=SALE", token=token)
    props = data.get("data", data.get("properties", [])) if isinstance(data, dict) else data if isinstance(data, list) else []
    if props:
        first_prop_id = props[0].get("id", "")
        if first_prop_id:
            status2, data2 = api_call("GET", f"/api/properties/{first_prop_id}", token=token)
            ok = status2 == 200
            has_real_data = bool(data2.get("title") or data2.get("area") or data2.get("price"))
            results.append(("Property Detail", ok, f"status={status2}, has_real_data={has_real_data}, keys={list(data2.keys())[:5]}"))
            print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status2}, has_real_data={has_real_data}")
        else:
            results.append(("Property Detail", False, "No property ID found"))
            print(f"  Result: FAIL - No property ID found")
    else:
        results.append(("Property Detail", False, "No properties found"))
        print(f"  Result: FAIL - No properties found")
    
    # Test 8: Requirements matches
    print("\n=== TEST 8: Requirement Matches ===")
    if req_count > 0:
        status, data = api_call("GET", "/api/requirements", token=token)
        reqs = data.get("data", data.get("requirements", [])) if isinstance(data, dict) else data if isinstance(data, list) else []
        if reqs:
            first_req_id = reqs[0].get("id", "")
            if first_req_id:
                status2, data2 = api_call("GET", f"/api/requirements/{first_req_id}/matches", token=token)
                ok = status2 == 200
                match_count = len(data2.get("matches", data2.get("data", []))) if isinstance(data2, dict) else 0
                results.append(("Requirement Matches", ok, f"status={status2}, match_count={match_count}"))
                print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status2}, match_count={match_count}")
            else:
                results.append(("Requirement Matches", False, "No requirement ID"))
                print(f"  Result: FAIL - No requirement ID")
        else:
            results.append(("Requirement Matches", False, "No requirements"))
            print(f"  Result: FAIL - No requirements")
    else:
        results.append(("Requirement Matches", False, "No requirements"))
        print(f"  Result: SKIP - No requirements")
    
    # Test 9: Contracts
    print("\n=== TEST 9: Contracts ===")
    status, data = api_call("GET", "/api/contracts", token=token)
    ok = status == 200
    results.append(("Contracts", ok, f"status={status}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    # Test 10: Followups
    print("\n=== TEST 10: Followups ===")
    status, data = api_call("GET", "/api/followups", token=token)
    ok = status == 200
    results.append(("Followups", ok, f"status={status}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    # Test 11: Users
    print("\n=== TEST 11: Users ===")
    status, data = api_call("GET", "/api/users", token=token)
    ok = status == 200
    results.append(("Users", ok, f"status={status}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    # Test 12: Regions
    print("\n=== TEST 12: Regions ===")
    status, data = api_call("GET", "/api/regions", token=token)
    ok = status == 200
    results.append(("Regions", ok, f"status={status}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    # Test 13: Auth required (no token)
    print("\n=== TEST 13: Auth Required ===")
    status, data = api_call("GET", "/api/dashboard")
    ok = status == 401
    results.append(("Auth Required", ok, f"status={status}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    # Test 14: Invalid login
    print("\n=== TEST 14: Invalid Login ===")
    status, data = api_call("POST", "/api/auth", {"email": "admin@crm.ir", "password": "wrong"})
    ok = status == 401
    results.append(("Invalid Login", ok, f"status={status}"))
    print(f"  Result: {'PASS' if ok else 'FAIL'} - status={status}")
    
    return results

def main():
    print("=" * 60)
    print("CRM Auto-Test Script")
    print("=" * 60)
    
    try:
        if not start_server():
            print("\nFAILED: Could not start server")
            sys.exit(1)
        
        results = run_tests()
        
        # Summary
        print("\n" + "=" * 60)
        print("SUMMARY")
        print("=" * 60)
        passed = sum(1 for _, ok, _ in results if ok)
        failed = sum(1 for _, ok, _ in results if not ok)
        for name, ok, detail in results:
            print(f"  {'✓' if ok else '✗'} {name}: {detail}")
        print(f"\nTotal: {passed} passed, {failed} failed out of {len(results)} tests")
        
    finally:
        stop_server()

if __name__ == "__main__":
    main()
