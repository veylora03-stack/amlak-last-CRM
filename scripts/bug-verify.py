# -*- coding: utf-8 -*-
import json, urllib.request, urllib.error, sys, time

BASE = "http://localhost:3000"
T = {}

def api(m, p, d=None, tok=None):
    h = {"Content-Type": "application/json"}
    if tok: h["Authorization"] = "Bearer " + tok
    b = json.dumps(d).encode() if d else None
    req = urllib.request.Request(BASE+p, data=b, headers=h, method=m)
    try:
        r = urllib.request.urlopen(req, timeout=60)
        try: return {"s": r.status, "d": json.loads(r.read().decode())}
        except: return {"s": r.status, "d": {}}
    except urllib.error.HTTPError as e:
        bd = e.read().decode()
        try: return {"s": e.code, "d": json.loads(bd)}
        except: return {"s": e.code, "d": {"r": bd[:200]}}
    except Exception as ex:
        return {"s": 0, "d": {"e": str(ex)[:100]}}

def login(role, email, pw):
    r = api("POST", "/api/auth", {"email": email, "password": pw})
    if r["s"]==200 and "session" in r["d"]:
        T[role] = r["d"]["session"]["token"]
        print("  %s: OK" % role)
    else: print("  %s: FAIL (%s)" % (role, r["s"]))

print("="*50)
print("CRM BUG VERIFICATION TEST")
print("="*50)
print("\n[1] LOGIN")
login("A", "admin@crm.ir", "admin123")
login("C", "consultant1@crm.ir", "cons123")
login("V", "viewer@crm.ir", "view123")

print("\n[2] EXPORT RBAC (Critical Bug)")
r = api("GET", "/api/excel?module=properties&format=summary&listingType=rental", tok=T.get("V"))
print("  VIEWER export: %s -> %s" % (r["s"], "BUG-allowed" if r["s"]==200 else "blocked"))
r = api("GET", "/api/excel?module=properties&format=summary&listingType=rental", tok=T.get("C"))
print("  CONSULTANT export GET: %s -> %s" % (r["s"], "BUG-allowed" if r["s"]==200 else "blocked"))
r = api("POST", "/api/excel", {"module":"properties","format":"summary","listingType":"rental"}, tok=T.get("C"))
print("  CONSULTANT export POST: %s -> %s" % (r["s"], "BUG-allowed" if r["s"]==200 else "blocked"))

print("\n[3] CONSULTANT SCOPE")
r_a = api("GET", "/api/customers", tok=T.get("A"))
r_c = api("GET", "/api/customers", tok=T.get("C"))
a_tot = r_a["d"].get("total",-1) if r_a["s"]==200 else "ERR"
c_tot = r_c["d"].get("total",-1) if r_c["s"]==200 else "ERR"
print("  Admin=%s, Cons=%s -> %s" % (a_tot, c_tot, "BUG-same!" if a_tot==c_tot and a_tot>1 else "OK"))

print("\n[4] DASHBOARD SCOPE")
r_a = api("GET", "/api/dashboard", tok=T.get("A"))
r_c = api("GET", "/api/dashboard", tok=T.get("C"))
if r_a["s"]==200 and r_c["s"]==200:
    a0 = r_a["d"]["statCards"][0]["value"] if r_a["d"].get("statCards") else "?"
    c0 = r_c["d"]["statCards"][0]["value"] if r_c["d"].get("statCards") else "?"
    print("  Admin stat0=%s, Cons stat0=%s -> %s" % (a0, c0, "BUG-same!" if a0==c0 else "OK"))

print("\n[5] CONSULTANT READ OTHER PROPERTY BY ID")
r = api("GET", "/api/properties?pageSize=5", tok=T.get("A"))
props = r["d"].get("data",[]) if r["s"]==200 else []
if props:
    pid = props[0]["id"]
    r = api("GET", "/api/properties/"+pid, tok=T.get("C"))
    print("  CONSULTANT read other prop: %s -> %s" % (r["s"], "BUG-accessible" if r["s"]==200 else "OK-blocked"))

print("\n[6] FOLLOWUP COMPLETION BUG")
r = api("GET", "/api/followups?due=today&pageSize=5", tok=T.get("A"))
fus = r["d"].get("data",[]) if r["s"]==200 else []
if fus:
    fid = fus[0]["id"]
    r = api("PUT", "/api/followups/"+fid, {"completed":True}, tok=T.get("A"))
    ca = r["d"].get("completedAt") if r["s"]==200 else None
    print("  completedAt=%s -> %s" % (ca, "BUG-null" if not ca else "OK"))

print("\n[7] DUPLICATE PHONE + PII LEAK")
r = api("POST", "/api/customers", {"firstName":"Dup","lastName":"T","phonePrimary":"09121112235"}, tok=T.get("A"))
print("  Dup phone: %s" % r["s"])
if r["s"]==409 and r["d"].get("existingCustomer"):
    print("  BUG: Full customer PII leaked in 409!")

print("\n[8] VALIDATION")
r = api("POST", "/api/customers", {}, tok=T.get("A"))
print("  Empty body: %s (expect 400)" % r["s"])

print("\n[9] INVALID FK")
r = api("POST", "/api/contracts", {"propertyId":"fake","landlordId":"fake","tenantId":"fake","startDate":"2026-07-01","endDate":"2027-07-01"}, tok=T.get("A"))
print("  Invalid FK: %s (expect 400/500)" % r["s"])

print("\n[10] SETTINGS RBAC")
r = api("GET", "/api/settings", tok=T.get("V"))
print("  VIEWER settings: %s -> %s" % (r["s"], "OK-403" if r["s"]==403 else "BUG"))

print("\n[11] SEARCH+STATUS BUG")
r = api("GET", "/api/properties?search=apartment&status=AVAILABLE&listingType=rental", tok=T.get("A"))
t = r["d"].get("total",0) if r["s"]==200 else 0
print("  Search+status: total=%s" % t)

print("\n[12] USERS - CONSULTANT SCOPE")
r = api("GET", "/api/users", tok=T.get("C"))
if r["s"]==200:
    n = len(r["d"].get("data",[]))
    print("  CONSULTANT sees %s users -> %s" % (n, "BUG>1" if n>1 else "OK-self"))
    
print("\n[13] AUDIT LOGS RBAC")
r = api("GET", "/api/audit-logs", tok=T.get("C"))
print("  CONSULTANT audit-logs: %s -> %s" % (r["s"], "OK-403" if r["s"]==403 else "BUG"))

print("\n" + "="*50)
print("DONE")
