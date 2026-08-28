# -*- coding: utf-8 -*-
"""CRM Comprehensive Test Suite - Tests CRUD, RBAC, Auth, Exports, etc."""
import json, urllib.request, urllib.parse, urllib.error, sys

BASE_URL = "http://localhost:3000"
TOKENS = {}

def api(method, path, data=None, token=None):
    url = BASE_URL + path
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        resp = urllib.request.urlopen(req, timeout=30)
        try:
            return {"s": resp.status, "d": json.loads(resp.read().decode())}
        except:
            return {"s": resp.status, "d": {}}
    except urllib.error.HTTPError as e:
        b = e.read().decode()
        try:
            return {"s": e.code, "d": json.loads(b)}
        except:
            return {"s": e.code, "d": {"raw": b[:200]}}
    except Exception as ex:
        return {"s": 0, "d": {"error": str(ex)}}

def check(desc, result, expected):
    status = result["s"]
    ok = "OK" if status == expected else "BUG(got " + str(status) + ")"
    print("  " + desc + ": " + str(status) + " -> " + ok)
    return status == expected

def login(role, email, pw):
    r = api("POST", "/api/auth", {"email": email, "password": pw})
    if r["s"] == 200 and "session" in r["d"]:
        TOKENS[role] = r["d"]["session"]["token"]
        return True
    print("  Login FAILED for " + role + ": " + str(r))
    return False

print("=" * 60)
print("CRM COMPREHENSIVE TEST SUITE")
print("=" * 60)

print("\n[1] LOGIN ALL ROLES")
login("admin", "admin@crm.ir", "admin123")
login("manager", "manager@crm.ir", "manager123")
login("cons", "consultant@crm.ir", "cons123")
login("viewer", "viewer@crm.ir", "view123")
for k, v in TOKENS.items():
    print("  " + k + ": token=" + v[:25] + "...")

print("\n[2] AUTH - Unauthenticated Access")
check("No-auth GET /api/customers", api("GET", "/api/customers"), 401)
check("No-auth GET /api/dashboard", api("GET", "/api/dashboard"), 401)
check("No-auth GET /api/excel", api("GET", "/api/excel?module=properties&format=summary"), 401)
check("No-auth GET /api/properties", api("GET", "/api/properties"), 401)

print("\n[3] RBAC - Permission Checks")
check("VIEWER create customer", api("POST", "/api/customers", {"firstName":"T","lastName":"V","phonePrimary":"09199999999"}, token=TOKENS.get("viewer")), 403)
r_cons_create = api("POST", "/api/customers", {"firstName":"TC","lastName":"C","phonePrimary":"09198888888","source":"IN_PERSON","roles":["TENANT"]}, token=TOKENS.get("cons"))
check("CONSULTANT create customer", r_cons_create, 200)
cons_customer_id = r_cons_create["d"]["id"] if r_cons_create["s"] == 200 else None

check("VIEWER read customers", api("GET", "/api/customers", token=TOKENS.get("viewer")), 200)
r_cons_list = api("GET", "/api/customers", token=TOKENS.get("cons"))
r_admin_list = api("GET", "/api/customers", token=TOKENS.get("admin"))
cons_total = r_cons_list["d"].get("total", -1) if r_cons_list["s"] == 200 else "ERR"
admin_total = r_admin_list["d"].get("total", -1) if r_admin_list["s"] == 200 else "ERR"
print("  CONSULTANT total: " + str(cons_total) + ", ADMIN total: " + str(admin_total))
if cons_total == admin_total and cons_total > 1:
    print("  [WARN] CONSULTANT sees same total as ADMIN - scope may be broken")

print("\n[4] EXPORT RBAC - Critical Bug Check")
r_view_export = api("GET", "/api/excel?module=properties&format=summary&listingType=rental", token=TOKENS.get("viewer"))
if r_view_export["s"] == 200:
    print("  [BUG] VIEWER can export excel - should be 403!")
else:
    print("  VIEWER export blocked: " + str(r_view_export["s"]) + " -> OK")

r_cons_export = api("GET", "/api/excel?module=properties&format=summary&listingType=rental", token=TOKENS.get("cons"))
if r_cons_export["s"] == 200:
    print("  [BUG] CONSULTANT can export excel - should be 403!")
else:
    print("  CONSULTANT export blocked: " + str(r_cons_export["s"]) + " -> OK")

r_cons_post_export = api("POST", "/api/excel", {"module":"properties","format":"summary","listingType":"rental"}, token=TOKENS.get("cons"))
if r_cons_post_export["s"] == 200:
    print("  [BUG] CONSULTANT POST export allowed - should be 403!")
else:
    print("  CONSULTANT POST export blocked: " + str(r_cons_post_export["s"]) + " -> OK")

print("\n[5] CRUD - Customers")
r = api("POST", "/api/customers", {"firstName":"Ali","lastName":"Mohammadi","phonePrimary":"09121112233","source":"DIVAR","roles":["LANDLORD"],"divarInfo":{"divarAdCode":"t123","divarAdTitle":"Test Apt"}}, token=TOKENS.get("admin"))
check("CREATE customer", r, 200)
cust_id = r["d"]["id"] if r["s"] == 200 else None
if cust_id:
    check("READ single customer", api("GET", "/api/customers/" + cust_id, token=TOKENS.get("admin")), 200)
    check("UPDATE customer", api("PUT", "/api/customers/" + cust_id, {"firstName":"Alireza","importance":3}, token=TOKENS.get("admin")), 200)
    check("DELETE customer (soft)", api("DELETE", "/api/customers/" + cust_id, token=TOKENS.get("admin")), 200)

print("\n[6] CRUD - Properties")
r = api("GET", "/api/regions", token=TOKENS.get("admin"))
regions = r["d"].get("data", r["d"]) if r["s"] == 200 else []
region_id = regions[0]["id"] if regions else None
print("  Region count: " + str(len(regions)) + ", First ID: " + str(region_id))

r = api("POST", "/api/properties", {"title":"Test Rental","propertyType":"APARTMENT","listingType":"rental","regionId":region_id,"buildingArea":100,"bedrooms":2,"floor":3,"totalFloors":6,"hasParking":True,"hasElevator":True,"rentalInfo":{"transferType":"MORTGAGE_AND_RENT","mortgageAmount":500000000,"rentAmount":5000000,"fileStatus":"AVAILABLE"}}, token=TOKENS.get("admin"))
check("CREATE rental property", r, 200)
prop_id = r["d"]["id"] if r["s"] == 200 else None

r = api("POST", "/api/properties", {"title":"Test Sale","propertyType":"APARTMENT","listingType":"sale","regionId":region_id,"buildingArea":80,"bedrooms":1,"saleInfo":{"totalPrice":2000000000,"fileStatus":"AVAILABLE"}}, token=TOKENS.get("admin"))
check("CREATE sale property", r, 200)

if prop_id:
    check("READ single property", api("GET", "/api/properties/" + prop_id, token=TOKENS.get("admin")), 200)
    check("UPDATE property", api("PUT", "/api/properties/" + prop_id, {"title":"Updated Title"}, token=TOKENS.get("admin")), 200)

print("\n[7] CRUD - Requirements")
r = api("POST", "/api/customers", {"firstName":"Reza","lastName":"Ahmadi","phonePrimary":"09123334455","source":"IN_PERSON","roles":["TENANT"]}, token=TOKENS.get("admin"))
req_cust = r["d"]["id"] if r["s"] == 200 else None
if req_cust:
    r = api("POST", "/api/requirements", {"customerId":req_cust,"requirementType":"RENT","propertyType":"APARTMENT","minArea":80,"maxArea":120,"minBedrooms":2,"maxBedrooms":3,"minMortgage":300000000,"maxMortgage":600000000,"minRent":3000000,"maxRent":8000000,"selectedRegions":[region_id] if region_id else [],"urgency":7,"deadline":"2026-09-01T00:00:00.000Z"}, token=TOKENS.get("admin"))
    check("CREATE requirement", r, 200)
    req_id = r["d"]["id"] if r["s"] == 200 else None
    if req_id:
        r = api("GET", "/api/requirements/" + req_id + "/matches", token=TOKENS.get("admin"))
        check("GET matches", r, 200)
        match_count = len(r["d"].get("matches", r["d"].get("data", []))) if r["s"] == 200 else 0
        print("  Match count: " + str(match_count))

print("\n[8] CRUD - Contracts")
r_landlord = api("POST", "/api/customers", {"firstName":"Landlord","lastName":"Test","phonePrimary":"09125556677","source":"IN_PERSON","roles":["LANDLORD"]}, token=TOKENS.get("admin"))
r_tenant = api("POST", "/api/customers", {"firstName":"Tenant","lastName":"Test","phonePrimary":"09126667788","source":"IN_PERSON","roles":["TENANT"]}, token=TOKENS.get("admin"))
landlord_id = r_landlord["d"]["id"] if r_landlord["s"] == 200 else None
tenant_id = r_tenant["d"]["id"] if r_tenant["s"] == 200 else None

r_prop = api("POST", "/api/properties", {"title":"Contract Prop","propertyType":"APARTMENT","listingType":"rental","regionId":region_id,"buildingArea":90,"bedrooms":2,"landlordId":landlord_id,"rentalInfo":{"transferType":"MORTGAGE_AND_RENT","mortgageAmount":400000000,"rentAmount":4000000,"fileStatus":"AVAILABLE"}}, token=TOKENS.get("admin"))
contract_prop_id = r_prop["d"]["id"] if r_prop["s"] == 200 else None

if landlord_id and tenant_id and contract_prop_id:
    r = api("POST", "/api/contracts", {"propertyId":contract_prop_id,"landlordId":landlord_id,"tenantId":tenant_id,"startDate":"2026-07-01T00:00:00.000Z","endDate":"2027-07-01T00:00:00.000Z","durationMonths":12,"mortgageAmount":400000000,"rentAmount":4000000,"paymentMethod":"CASH","status":"ACTIVE"}, token=TOKENS.get("admin"))
    check("CREATE contract", r, 200)
    contract_id = r["d"]["id"] if r["s"] == 200 else None
    if contract_id:
        # Verify property status was updated to RENTED_BY_US
        r_prop_check = api("GET", "/api/properties/" + contract_prop_id, token=TOKENS.get("admin"))
        if r_prop_check["s"] == 200:
            p_status = r_prop_check["d"].get("rentalInfo", {}).get("fileStatus", "N/A")
            print("  Property status after contract: " + p_status + (" -> OK" if p_status == "RENTED_BY_US" else " -> BUG"))

print("\n[9] CRUD - Followups & Contact Logs")
if req_cust:
    r = api("POST", "/api/followups", {"customerId":req_cust,"type":"CALL","description":"Test followup","dueDate":"2026-07-26T00:00:00.000Z"}, token=TOKENS.get("admin"))
    check("CREATE followup", r, 200)
    followup_id = r["d"]["id"] if r["s"] == 200 else None
    if followup_id:
        # Test completing followup - BUG: completedAt should be auto-set
        r = api("PUT", "/api/followups/" + followup_id, {"completed":True}, token=TOKENS.get("admin"))
        check("COMPLETE followup", r, 200)
        if r["s"] == 200:
            completed_at = r["d"].get("completedAt")
            if completed_at:
                print("  completedAt auto-set: OK")
            else:
                print("  [BUG] completedAt is NULL - should be auto-set on completion!")

    r = api("POST", "/api/contact-logs", {"customerId":req_cust,"contactType":"OUTBOUND_CALL","answered":True,"summary":"Test call","result":"OK"}, token=TOKENS.get("admin"))
    check("CREATE contact log", r, 200)

print("\n[10] Dashboard")
r_adm = api("GET", "/api/dashboard", token=TOKENS.get("admin"))
check("ADMIN dashboard", r_adm, 200)
r_cons_dash = api("GET", "/api/dashboard", token=TOKENS.get("cons"))
check("CONSULTANT dashboard", r_cons_dash, 200)
if r_adm["s"] == 200 and r_cons_dash["s"] == 200:
    adm_cards = r_adm["d"].get("statCards", [])
    cons_cards = r_cons_dash["d"].get("statCards", [])
    if adm_cards and cons_cards:
        print("  ADMIN stat[0]: " + str(adm_cards[0].get("value")) + ", CONS stat[0]: " + str(cons_cards[0].get("value")))
        if adm_cards[0].get("value") == cons_cards[0].get("value"):
            print("  [BUG] CONSULTANT sees same stats as ADMIN - scope not applied")

print("\n[11] Smart Search")
r = api("GET", "/api/search?q=apartment+rental+region+2", token=TOKENS.get("admin"))
check("Search query", r, 200)
if r["s"] == 200:
    filters = r["d"].get("filters", {})
    print("  Filter keys: " + str(list(filters.keys())))

print("\n[12] Consultant Scope Bypass")
# Consultant accessing property by ID that belongs to admin
r = api("GET", "/api/properties?pageSize=5", token=TOKENS.get("admin"))
admin_props = r["d"].get("data", []) if r["s"] == 200 else []
if admin_props:
    other_prop = admin_props[0]["id"]
    r = api("GET", "/api/properties/" + other_prop, token=TOKENS.get("cons"))
    if r["s"] == 200:
        print("  [BUG] CONSULTANT can read other consultant property by ID!")
    else:
        print("  CONSULTANT blocked from other property: " + str(r["s"]) + " -> OK")

print("\n[13] Settings RBAC")
check("ADMIN read settings", api("GET", "/api/settings", token=TOKENS.get("admin")), 200)
check("VIEWER read settings", api("GET", "/api/settings", token=TOKENS.get("viewer")), 403)

print("\n[14] Users RBAC")
check("ADMIN read users", api("GET", "/api/users", token=TOKENS.get("admin")), 200)
r_cons_users = api("GET", "/api/users", token=TOKENS.get("cons"))
check("CONSULTANT read users", r_cons_users, 200)
if r_cons_users["s"] == 200:
    user_count = len(r_cons_users["d"].get("data", []))
    print("  CONSULTANT sees " + str(user_count) + " users")
    if user_count > 1:
        print("  [WARN] CONSULTANT sees more than self")
check("CONSULTANT create user", api("POST", "/api/users", {"name":"T","email":"t@t.ir","password":"t123","role":"VIEWER"}, token=TOKENS.get("cons")), 403)

print("\n[15] Audit Logs RBAC")
check("ADMIN read audit-logs", api("GET", "/api/audit-logs", token=TOKENS.get("admin")), 200)
check("CONSULTANT read audit-logs", api("GET", "/api/audit-logs", token=TOKENS.get("cons")), 403)

print("\n[16] Duplicate Phone")
r = api("POST", "/api/customers", {"firstName":"Dup","lastName":"Test","phonePrimary":"09121112233","source":"IN_PERSON"}, token=TOKENS.get("admin"))
if r["s"] == 409:
    print("  Duplicate phone blocked: 409 -> OK")
    # Check if PII is leaked
    if r["d"].get("existingCustomer"):
        print("  [BUG] Full customer data leaked in 409 response!")
else:
    print("  Duplicate phone: " + str(r["s"]) + " -> unexpected")

print("\n[17] Validation - Missing Required Fields")
check("Empty customer POST", api("POST", "/api/customers", {}, token=TOKENS.get("admin")), 400)
check("Empty property POST", api("POST", "/api/properties", {}, token=TOKENS.get("admin")), 400)
r = api("POST", "/api/contracts", {"propertyId":"nonexistent","landlordId":"x","tenantId":"y","startDate":"2026-07-01","endDate":"2027-07-01"}, token=TOKENS.get("admin"))
if r["s"] in [400, 500]:
    print("  Invalid FK contract: " + str(r["s"]) + " -> error returned")
else:
    print("  Invalid FK contract: " + str(r["s"]) + " -> [BUG] should return 400")

print("\n[18] Notifications")
r = api("GET", "/api/notifications?pageSize=5", token=TOKENS.get("admin"))
check("GET notifications", r, 200)
if r["s"] == 200:
    print("  Count: " + str(len(r["d"].get("data", []))))

print("\n[19] Contract Deadlines")
r = api("GET", "/api/contracts/deadlines?months=3", token=TOKENS.get("admin"))
check("GET deadlines", r, 200)
if r["s"] == 200:
    dl = r["d"].get("data", r["d"].get("deadlines", []))
    print("  Deadline count: " + str(len(dl)))

print("\n" + "=" * 60)
print("TEST SUMMARY - Key findings:")
print("=" * 60)
