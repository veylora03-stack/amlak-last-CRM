#!/usr/bin/env python3
"""
Comprehensive CRM API Test Suite
Tests: CRUD, RBAC, Auth, Exports, Dashboard, Search, Edge Cases
"""
import json
import urllib.request
import urllib.parse
import urllib.error
import time
import sys

BASE_URL = "http://localhost:3000"
TOKENS = {}  # role -> token
COOKIES = {}  # role -> cookie header

def api_call(method, path, data=None, token=None, cookie=None, raw_response=False):
    """Make an API call and return response"""
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if cookie:
        headers["Cookie"] = cookie
    
    body = json.dumps(data).encode() if data else None
    
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        resp = urllib.request.urlopen(req, timeout=30)
        if raw_response:
            return {"status": resp.status, "body": resp.read().decode()}
        return {"status": resp.status, "data": json.loads(resp.read().decode())}
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            return {"status": e.code, "data": json.loads(body)}
        except:
            return {"status": e.code, "data": {"raw": body}}
    except urllib.error.URLError as e:
        return {"status": 0, "data": {"error": str(e.reason)}}

def login(role, email, password):
    """Login and store token"""
    result = api_call("POST", "/api/auth", {"email": email, "password": password})
    if result["status"] == 200 and "session" in result["data"]:
        token = result["data"]["session"]["token"]
        TOKENS[role] = token
        return True
    else:
        print(f"  [FAIL] Login failed for {role}: {result}")
        return False

# ── LOGIN ALL ROLES ──
print("=" * 60)
print("CRM COMPREHENSIVE TEST SUITE")
print("=" * 60)

print("\n🔍 Logging in all roles...")
login("admin", "admin@crm.ir", "admin123")
login("manager", "manager@crm.ir", "manager123")
login("consultant", "consultant@crm.ir", "cons123")
login("viewer", "viewer@crm.ir", "view123")

for role, token in TOKENS.items():
    print(f"  [OK] {role}: token={token[:30]}...")

# ── TEST 1: AUTH / UNAUTHENTICATED ──
print("\n" + "=" * 60)
print("TEST 1: Authentication & Unauthenticated Access")
print("=" * 60)

# No auth should return 401
r = api_call("GET", "/api/customers")
print(f"  No-auth /api/customers: {r['status']} -> {'[OK] 401' if r['status']==401 else '[FAIL] '+str(r['status'])}")

r = api_call("GET", "/api/dashboard")
print(f"  No-auth /api/dashboard: {r['status']} -> {'[OK] 401' if r['status']==401 else '[FAIL] '+str(r['status'])}")

r = api_call("GET", "/api/excel?module=properties&format=summary")
print(f"  No-auth /api/excel: {r['status']} -> {'[OK] 401' if r['status']==401 else '[FAIL] '+str(r['status'])}")

# ── TEST 2: RBAC / PERMISSION CHECKS ──
print("\n" + "=" * 60)
print("TEST 2: RBAC Permission Checks")
print("=" * 60)

# VIEWER should not be able to create
r = api_call("POST", "/api/customers", {
    "firstName": "Test", "lastName": "Viewer", "phonePrimary": "09199999999"
}, token=TOKENS.get("viewer"))
print(f"  VIEWER create customer: {r['status']} -> {'[OK] 403' if r['status']==403 else '[FAIL] '+str(r['status'])}")

# CONSULTANT should be able to create
r = api_call("POST", "/api/customers", {
    "firstName": "Test", "lastName": "Consultant", "phonePrimary": "09198888888",
    "source": "IN_PERSON", "roles": ["TENANT"]
}, token=TOKENS.get("consultant"))
print(f"  CONSULTANT create customer: {r['status']} -> {'[OK] 200' if r['status']==200 else '[FAIL] '+str(r['status'])}")
if r["status"] == 200:
    consultant_customer_id = r["data"]["id"]
    print(f"    Created: {r['data']['code']}")

# VIEWER should read customers (summary only per permission matrix)
r = api_call("GET", "/api/customers", token=TOKENS.get("viewer"))
print(f"  VIEWER read customers: {r['status']} -> {'[OK] 200' if r['status']==200 else '[FAIL] '+str(r['status'])}")

# CONSULTANT should only see own data
r = api_call("GET", "/api/customers", token=TOKENS.get("consultant"))
consultant_total = r["data"].get("total", 0) if r["status"] == 200 else "ERR"
print(f"  CONSULTANT see customers total: {consultant_total}")

r = api_call("GET", "/api/customers", token=TOKENS.get("admin"))
admin_total = r["data"].get("total", 0) if r["status"] == 200 else "ERR"
print(f"  ADMIN see customers total: {admin_total}")
if consultant_total != admin_total:
    print(f"  [OK] CONSULTANT sees {consultant_total} vs ADMIN sees {admin_total} (scope filtering works)")
else:
    print(f"  [FAIL] CONSULTANT sees same total as ADMIN (scope filtering may be broken)")

# EXPORT - VIEWER should not export
r = api_call("GET", "/api/excel?module=properties&format=summary", token=TOKENS.get("viewer"))
print(f"  VIEWER export excel: {r['status']} -> {'[OK] should be 403' if r['status']==403 else '[WARN]  BUG: got '+str(r['status'])}")

# EXPORT - CONSULTANT should not export
r = api_call("GET", "/api/excel?module=properties&format=summary", token=TOKENS.get("consultant"))
print(f"  CONSULTANT export excel: {r['status']} -> {'[OK] should be 403' if r['status']==403 else '[WARN]  BUG: got '+str(r['status'])}")

# ── TEST 3: CRUD Operations ──
print("\n" + "=" * 60)
print("TEST 3: CRUD Operations - Customers")
print("=" * 60)

# CREATE
r = api_call("POST", "/api/customers", {
    "firstName": "علی", "lastName": "محمدی", "phonePrimary": "09121112233",
    "source": "DIVAR", "roles": ["LANDLORD"],
    "divarInfo": {"divarAdCode": "test123", "divarAdTitle": "آپارتمان تست"}
}, token=TOKENS.get("admin"))
print(f"  CREATE customer: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
created_customer = r["data"] if r["status"] == 200 else None
if created_customer:
    print(f"    Code: {created_customer['code']}, ID: {created_customer['id']}")

# READ single
if created_customer:
    r = api_call("GET", f"/api/customers/{created_customer['id']}", token=TOKENS.get("admin"))
    print(f"  READ single: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
    if r["status"] == 200:
        print(f"    Name: {r['data']['fullName']}, Roles: {[rr['role'] for rr in r['data'].get('roles',[])]}")

# UPDATE
if created_customer:
    r = api_call("PUT", f"/api/customers/{created_customer['id']}", {
        "firstName": "علیرضا", "lastName": "محمدی", "importance": 3
    }, token=TOKENS.get("admin"))
    print(f"  UPDATE: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

# DELETE (soft)
if created_customer:
    r = api_call("DELETE", f"/api/customers/{created_customer['id']}", token=TOKENS.get("admin"))
    print(f"  DELETE: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

# ── TEST 4: CRUD - Properties ──
print("\n" + "=" * 60)
print("TEST 4: CRUD Operations - Properties")
print("=" * 60)

# GET regions first (needed for property creation)
r = api_call("GET", "/api/regions", token=TOKENS.get("admin"))
regions = r["data"].get("data", r["data"]) if r["status"] == 200 else []
region_id = regions[0]["id"] if regions else None
print(f"  Regions available: {len(regions) if regions else 0}, First region ID: {region_id}")

# CREATE rental property
r = api_call("POST", "/api/properties", {
    "title": "آپارتمان تست اجاره",
    "propertyType": "APARTMENT",
    "listingType": "rental",
    "regionId": region_id,
    "buildingArea": 100,
    "bedrooms": 2,
    "floor": 3,
    "totalFloors": 6,
    "hasParking": True,
    "hasElevator": True,
    "rentalInfo": {
        "transferType": "MORTGAGE_AND_RENT",
        "mortgageAmount": 500000000,
        "rentAmount": 5000000,
        "fileStatus": "AVAILABLE"
    }
}, token=TOKENS.get("admin"))
print(f"  CREATE rental property: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
created_property = r["data"] if r["status"] == 200 else None
if created_property:
    print(f"    Code: {created_property['code']}")

# CREATE sale property
r = api_call("POST", "/api/properties", {
    "title": "آپارتمان تست فروش",
    "propertyType": "APARTMENT",
    "listingType": "sale",
    "regionId": region_id,
    "buildingArea": 80,
    "bedrooms": 1,
    "saleInfo": {
        "totalPrice": 2000000000,
        "fileStatus": "AVAILABLE"
    }
}, token=TOKENS.get("admin"))
print(f"  CREATE sale property: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

# ── TEST 5: CRUD - Requirements ──
print("\n" + "=" * 60)
print("TEST 5: CRUD Operations - Requirements")
print("=" * 60)

# Need a customer for requirement
r = api_call("POST", "/api/customers", {
    "firstName": "رضا", "lastName": "احمدی", "phonePrimary": "09123334455",
    "source": "IN_PERSON", "roles": ["TENANT"]
}, token=TOKENS.get("admin"))
req_customer = r["data"] if r["status"] == 200 else None

if req_customer:
    r = api_call("POST", "/api/requirements", {
        "customerId": req_customer["id"],
        "requirementType": "RENT",
        "propertyType": "APARTMENT",
        "minArea": 80,
        "maxArea": 120,
        "minBedrooms": 2,
        "maxBedrooms": 3,
        "minMortgage": 300000000,
        "maxMortgage": 600000000,
        "minRent": 3000000,
        "maxRent": 8000000,
        "selectedRegions": [region_id] if region_id else [],
        "urgency": 7,
        "deadline": "2026-09-01T00:00:00.000Z"
    }, token=TOKENS.get("admin"))
    print(f"  CREATE requirement: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
    created_req = r["data"] if r["status"] == 200 else None
    if created_req:
        print(f"    Code: {created_req['code']}")
        
        # GET matches for requirement
        r = api_call("GET", f"/api/requirements/{created_req['id']}/matches", token=TOKENS.get("admin"))
        print(f"  GET matches: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
        if r["status"] == 200:
            matches = r["data"].get("matches", r["data"].get("data", []))
            print(f"    Match count: {len(matches)}")

# ── TEST 6: CRUD - Contracts ──
print("\n" + "=" * 60)
print("TEST 6: CRUD Operations - Contracts")
print("=" * 60)

# Need property + landlord + tenant
r = api_call("POST", "/api/customers", {
    "firstName": "مالک", "lastName": "تست", "phonePrimary": "09125556677",
    "source": "IN_PERSON", "roles": ["LANDLORD"]
}, token=TOKENS.get("admin"))
landlord = r["data"] if r["status"] == 200 else None

r = api_call("POST", "/api/customers", {
    "firstName": "مستاجر", "lastName": "تست", "phonePrimary": "09126667788",
    "source": "IN_PERSON", "roles": ["TENANT"]
}, token=TOKENS.get("admin"))
tenant = r["data"] if r["status"] == 200 else None

r = api_call("POST", "/api/properties", {
    "title": "ملک قرارداد تست",
    "propertyType": "APARTMENT",
    "listingType": "rental",
    "regionId": region_id,
    "buildingArea": 90,
    "bedrooms": 2,
    "landlordId": landlord["id"] if landlord else None,
    "rentalInfo": {
        "transferType": "MORTGAGE_AND_RENT",
        "mortgageAmount": 400000000,
        "rentAmount": 4000000,
        "fileStatus": "AVAILABLE"
    }
}, token=TOKENS.get("admin"))
contract_prop = r["data"] if r["status"] == 200 else None

if landlord and tenant and contract_prop:
    r = api_call("POST", "/api/contracts", {
        "propertyId": contract_prop["id"],
        "landlordId": landlord["id"],
        "tenantId": tenant["id"],
        "startDate": "2026-07-01T00:00:00.000Z",
        "endDate": "2027-07-01T00:00:00.000Z",
        "durationMonths": 12,
        "mortgageAmount": 400000000,
        "rentAmount": 4000000,
        "paymentMethod": "CASH",
        "status": "ACTIVE"
    }, token=TOKENS.get("admin"))
    print(f"  CREATE contract: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
    created_contract = r["data"] if r["status"] == 200 else None
    if created_contract:
        print(f"    Code: {created_contract['code']}")
        
        # Verify property status was updated
        r = api_call("GET", f"/api/properties/{contract_prop['id']}", token=TOKENS.get("admin"))
        if r["status"] == 200:
            prop_status = r["data"].get("rentalInfo", {}).get("fileStatus", "N/A")
            print(f"    Property fileStatus after contract: {prop_status} -> {'[OK] RENTED_BY_US' if prop_status=='RENTED_BY_US' else '[FAIL]'}")

# ── TEST 7: CRUD - Followups ──
print("\n" + "=" * 60)
print("TEST 7: CRUD Operations - Followups")
print("=" * 60)

if req_customer:
    r = api_call("POST", "/api/followups", {
        "customerId": req_customer["id"],
        "type": "CALL",
        "description": "تست پیگیری",
        "dueDate": "2026-07-26T00:00:00.000Z"
    }, token=TOKENS.get("admin"))
    print(f"  CREATE followup: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

# ── TEST 8: CRUD - Contact Logs ──
print("\n" + "=" * 60)
print("TEST 8: CRUD Operations - Contact Logs")
print("=" * 60)

if req_customer:
    r = api_call("POST", "/api/contact-logs", {
        "customerId": req_customer["id"],
        "contactType": "OUTBOUND_CALL",
        "answered": True,
        "summary": "تست تماس",
        "result": "مشتری موافق"
    }, token=TOKENS.get("admin"))
    print(f"  CREATE contact log: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

# ── TEST 9: Dashboard ──
print("\n" + "=" * 60)
print("TEST 9: Dashboard")
print("=" * 60)

r = api_call("GET", "/api/dashboard", token=TOKENS.get("admin"))
print(f"  ADMIN dashboard: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
if r["status"] == 200:
    d = r["data"]
    print(f"    Stat cards count: {len(d.get('statCards',[]))}")
    print(f"    Lists count: {len(d.get('lists',{}))}")

# CONSULTANT dashboard - should only see own data
r_cons = api_call("GET", "/api/dashboard", token=TOKENS.get("consultant"))
print(f"  CONSULTANT dashboard: {r_cons['status']} -> {'[OK]' if r_cons['status']==200 else '[FAIL]'}")
if r_cons["status"] == 200 and r["status"] == 200:
    admin_total_rental = r["data"]["statCards"][0]["value"] if r["data"]["statCards"] else 0
    cons_total_rental = r_cons["data"]["statCards"][0]["value"] if r_cons["data"]["statCards"] else 0
    print(f"    ADMIN stat[0]: {admin_total_rental}, CONSULTANT stat[0]: {cons_total_rental}")
    if admin_total_rental == cons_total_rental:
        print(f"    [WARN]  BUG: CONSULTANT sees same stats as ADMIN (scope not applied)")

# ── TEST 10: Search ──
print("\n" + "=" * 60)
print("TEST 10: Smart Search")
print("=" * 60)

r = api_call("GET", "/api/search?q=آپارتمان+اجاره+منطقة+2", token=TOKENS.get("admin"))
print(f"  Search آپارتمان اجاره: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
if r["status"] == 200:
    print(f"    Filters: {list(r['data'].get('filters',{}).keys())}")

# ── TEST 11: Notifications ──
print("\n" + "=" * 60)
print("TEST 11: Notifications")
print("=" * 60)

r = api_call("GET", "/api/notifications?userId=cms0vzsdw0000stuzew8jo88n&pageSize=5", token=TOKENS.get("admin"))
print(f"  GET notifications: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
if r["status"] == 200:
    print(f"    Count: {len(r['data'].get('data',[]))}")

# ── TEST 12: Excel Export (Auth Check) ──
print("\n" + "=" * 60)
print("TEST 12: Excel Export Permission Check")
print("=" * 60)

# This is the CRITICAL bug check
r = api_call("GET", "/api/excel?module=properties&format=summary&listingType=rental", token=TOKENS.get("consultant"))
print(f"  CONSULTANT export (GET): {r['status']} -> {'[FAIL] BUG: should be 403' if r['status']==200 else '[OK] 403 blocked' if r['status']==403 else str(r['status'])}")

r = api_call("GET", "/api/excel?module=properties&format=summary&listingType=rental", token=TOKENS.get("viewer"))
print(f"  VIEWER export (GET): {r['status']} -> {'[FAIL] BUG: should be 403' if r['status']==200 else '[OK] 403 blocked' if r['status']==403 else str(r['status'])}")

r = api_call("POST", "/api/excel", {"module": "properties", "format": "summary", "listingType": "rental"}, token=TOKENS.get("consultant"))
print(f"  CONSULTANT export (POST): {r['status']} -> {'[FAIL] BUG: should be 403' if r['status']==200 else '[OK] 403 blocked' if r['status']==403 else str(r['status'])}")

# ── TEST 13: Consultant Scope Bypass ──
print("\n" + "=" * 60)
print("TEST 13: Consultant Scope Bypass Tests")
print("=" * 60)

# Try to access another consultant's data by direct ID
# First, find a property created by admin
r = api_call("GET", "/api/properties?pageSize=5", token=TOKENS.get("admin"))
admin_props = r["data"].get("data", []) if r["status"] == 200 else []
if admin_props:
    other_prop_id = admin_props[0]["id"]
    # Consultant tries to read this property by ID (not through list)
    r = api_call("GET", f"/api/properties/{other_prop_id}", token=TOKENS.get("consultant"))
    print(f"  CONSULTANT read other property by ID: {r['status']} -> {'[WARN]  BUG: accessible' if r['status']==200 else '[OK] blocked'}")

# ── TEST 14: Settings ──
print("\n" + "=" * 60)
print("TEST 14: Settings")
print("=" * 60)

r = api_call("GET", "/api/settings", token=TOKENS.get("admin"))
print(f"  ADMIN read settings: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

r = api_call("GET", "/api/settings", token=TOKENS.get("viewer"))
print(f"  VIEWER read settings: {r['status']} -> {'[OK] 403' if r['status']==403 else '[FAIL]'}")

# ── TEST 15: Users Management ──
print("\n" + "=" * 60)
print("TEST 15: Users Management RBAC")
print("=" * 60)

r = api_call("GET", "/api/users", token=TOKENS.get("admin"))
print(f"  ADMIN read users: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

r = api_call("GET", "/api/users", token=TOKENS.get("manager"))
print(f"  MANAGER read users: {r['status']} -> {'[OK] should be 200' if r['status']==200 else '[FAIL]'}")

r = api_call("GET", "/api/users", token=TOKENS.get("consultant"))
print(f"  CONSULTANT read users: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
if r["status"] == 200:
    cons_users = r["data"].get("data", [])
    print(f"    CONSULTANT sees {len(cons_users)} users -> {'[OK] only self' if len(cons_users)<=1 else '[WARN]  sees more than self'}")

r = api_call("POST", "/api/users", {"name": "Test User", "email": "test@test.ir", "password": "test123", "role": "VIEWER"}, token=TOKENS.get("consultant"))
print(f"  CONSULTANT create user: {r['status']} -> {'[OK] 403' if r['status"]==403 else '[FAIL]'}")

# ── TEST 16: Audit Logs ──
print("\n" + "=" * 60)
print("TEST 16: Audit Logs RBAC")
print("=" * 60)

r = api_call("GET", "/api/audit-logs", token=TOKENS.get("admin"))
print(f"  ADMIN read audit logs: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

r = api_call("GET", "/api/audit-logs", token=TOKENS.get("consultant"))
print(f"  CONSULTANT read audit logs: {r['status']} -> {'[OK] 403' if r['status']==403 else '[FAIL]'}")

# ── TEST 17: Duplicate Phone Check ──
print("\n" + "=" * 60)
print("TEST 17: Duplicate Phone Check")
print("=" * 60)

r = api_call("POST", "/api/customers", {
    "firstName": "تکرار", "lastName": "تست", "phonePrimary": "09121112233",  # Same phone as earlier test
    "source": "IN_PERSON"
}, token=TOKENS.get("admin"))
print(f"  Duplicate phone: {r['status']} -> {'[OK] 409' if r['status']==409 else '[FAIL] '+str(r['status'])}")

# ── TEST 18: Invalid Data ──
print("\n" + "=" * 60)
print("TEST 18: Invalid/Missing Data Validation")
print("=" * 60)

# Customer without required fields
r = api_call("POST", "/api/customers", {}, token=TOKENS.get("admin"))
print(f"  Empty customer create: {r['status']} -> {'[OK] 400' if r['status']==400 else '[FAIL] '+str(r['status'])}")

# Property without required fields
r = api_call("POST", "/api/properties", {}, token=TOKENS.get("admin"))
print(f"  Empty property create: {r['status']} -> {'[OK] 400' if r['status']==400 else '[FAIL] '+str(r['status'])}")

# Contract with invalid foreign keys
r = api_call("POST", "/api/contracts", {
    "propertyId": "nonexistent", "landlordId": "nonexistent", "tenantId": "nonexistent",
    "startDate": "2026-07-01", "endDate": "2027-07-01"
}, token=TOKENS.get("admin"))
print(f"  Invalid FK contract: {r['status']} -> {'[OK] 400' if r['status']==400 else '[FAIL] '+str(r['status'])}")

# ── TEST 19: Regions ──
print("\n" + "=" * 60)
print("TEST 19: Regions & Neighborhoods")
print("=" * 60)

r = api_call("GET", "/api/regions", token=TOKENS.get("admin"))
print(f"  GET regions: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")

# ── TEST 20: Followup Complete ──
print("\n" + "=" * 60)
print("TEST 20: Followup Completion Test")
print("=" * 60)

r = api_call("GET", "/api/followups?due=today&pageSize=5", token=TOKENS.get("admin"))
print(f"  GET today followups: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
followups = r["data"].get("data", []) if r["status"] == 200 else []
if followups:
    fid = followups[0]["id"]
    r = api_call("PUT", f"/api/followups/{fid}", {"completed": True}, token=TOKENS.get("admin"))
    print(f"  Complete followup: {r['status']} -> {'[OK]' if r['status']==200 else '[FAIL]'}")
    # Check completedAt was set
    if r["status"] == 200:
        completed_at = r["data"].get("completedAt")
        print(f"    completedAt: {completed_at} -> {'[WARN]  BUG: null (should be auto-set)' if not completed_at else '[OK]'}")

# ── SUMMARY ──
print("\n" + "=" * 60)
print("TEST SUMMARY")
print("=" * 60)
print(f"Tokens obtained for: {list(TOKENS.keys())}")
print("See detailed results above for each test section.")
