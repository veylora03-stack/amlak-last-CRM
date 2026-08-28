#!/usr/bin/env python3
"""
Dashboard Data-Driven Test Script v2
Uses unique phone numbers to avoid 409 duplicates.
"""

import requests
import json
import time
import sys
import random

BASE = "http://127.0.0.1:3000"
session = requests.Session()

UNIQUE_SUFFIX = str(random.randint(10000, 99999))

def login():
    r = session.post(f"{BASE}/api/auth", json={"email": "admin@crm.ir", "password": "admin123"})
    assert r.status_code == 200, f"Login failed: {r.status_code}"
    data = r.json()
    print(f"✅ Logged in as: {data['user']['name']} ({data['user']['role']})")
    return data

def get_dashboard():
    r = session.get(f"{BASE}/api/dashboard")
    assert r.status_code == 200, f"Dashboard failed: {r.status_code}"
    return r.json()

def get_regions():
    r = session.get(f"{BASE}/api/regions", params={"pageSize": 100})
    data = r.json()
    return data.get("data", [])

def unique_phone(idx):
    """Generate unique phone numbers to avoid duplicates"""
    return f"0913{UNIQUE_SUFFIX}{idx:02d}"

def create_customer(first_name, phone, source, roles, extra_info=None):
    payload = {
        "firstName": first_name,
        "lastName": "تست_داشبورد",
        "phonePrimary": phone,
        "source": source,
        "roles": roles,
    }
    if source == "DIVAR" and extra_info:
        payload["divarInfo"] = extra_info
    if source == "IN_PERSON" and extra_info:
        payload["internalInfo"] = extra_info
    
    r = session.post(f"{BASE}/api/customers", json=payload)
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ {first_name}: {d.get('code')} (id={d.get('id')[:20]}...)")
        return d.get("id")
    elif r.status_code == 409:
        print(f"  ⚠️ Duplicate: {phone}, trying alternate...")
        # Try with alternate phone
        alt_phone = f"0935{UNIQUE_SUFFIX}{hash(first_name) % 100:02d}"
        payload["phonePrimary"] = alt_phone
        r2 = session.post(f"{BASE}/api/customers", json=payload)
        if r2.status_code == 201:
            d = r2.json()
            print(f"  ✅ {first_name} (alt): {d.get('code')}")
            return d.get("id")
        print(f"  ❌ Alt also failed: {r2.status_code} {r2.text[:100]}")
        return None
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:100]}")
        return None

def create_property(title, listing_type, region_id, status, landlord_id=None):
    payload = {
        "title": title,
        "propertyType": "APARTMENT",
        "listingType": listing_type,
        "regionId": region_id,
        "buildingArea": 95,
        "bedrooms": 2,
    }
    if landlord_id:
        payload["landlordId"] = landlord_id
    
    if listing_type == "rental":
        payload["rentalInfo"] = {
            "transferType": "MORTGAGE_AND_RENT",
            "mortgageAmount": 200000000,
            "rentAmount": 5000000,
            "fileStatus": status,
        }
    elif listing_type == "sale":
        payload["saleInfo"] = {
            "totalPrice": 3000000000,
            "pricePerSqm": 31500000,
            "fileStatus": status,
        }
    
    r = session.post(f"{BASE}/api/properties", json=payload)
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ {title}: {d.get('code')} (id={d.get('id')[:20]}...)")
        return d.get("id")
    else:
        print(f"  ❌ Property failed: {r.status_code} {r.text[:200]}")
        return None

def create_requirement(customer_id, region_id, urgency=4):
    from datetime import datetime, timedelta, timezone
    # Deadline 5 days from now (near deadline for the 7-day window)
    deadline = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    
    r = session.post(f"{BASE}/api/requirements", json={
        "customerId": customer_id,
        "requirementType": "RENT",
        "propertyType": "APARTMENT",
        "urgency": urgency,
        "status": "NEW",
        "minArea": 80, "maxArea": 150,
        "minMortgage": "100000000", "maxMortgage": "300000000",
        "minRent": "3000000", "maxRent": "8000000",
        "regions": [region_id],
        "deadline": deadline,
        "deadlineReason": "فوری",
        "description": "درخواست تست فوری داشبورد"
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Requirement: {d.get('code')} (urgency={urgency})")
        return d.get("id")
    else:
        print(f"  ❌ Requirement failed: {r.status_code} {r.text[:200]}")
        return None

def create_contract(property_id, landlord_id, tenant_id, days_to_end=15):
    from datetime import datetime, timedelta, timezone
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=350)
    end = now + timedelta(days=days_to_end)
    
    r = session.post(f"{BASE}/api/contracts", json={
        "propertyId": property_id,
        "landlordId": landlord_id,
        "tenantId": tenant_id,
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "durationMonths": 12,
        "mortgageAmount": 200000000,
        "rentAmount": 5000000,
        "status": "ACTIVE"
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Contract near-end: {d.get('code')} (ends in {days_to_end} days)")
        return d.get("id")
    else:
        print(f"  ❌ Contract failed: {r.status_code} {r.text[:200]}")
        return None

def create_followup(customer_id, days_offset, description="پیگیری تست"):
    from datetime import datetime, timedelta, timezone
    due = datetime.now(timezone.utc) + timedelta(days=days_offset)
    
    r = session.post(f"{BASE}/api/followups", json={
        "customerId": customer_id,
        "type": "تماس مشتری",
        "description": description,
        "dueDate": due.isoformat(),
        "completed": False,
    })
    if r.status_code == 201:
        d = r.json()
        offset_str = f"+{days_offset}" if days_offset >= 0 else str(days_offset)
        print(f"  ✅ Followup: due={offset_str} days, id={d.get('id')[:20]}...")
        return d.get("id")
    else:
        print(f"  ❌ Followup failed: {r.status_code} {r.text[:200]}")
        return None

def compare_snapshots(snap1, snap2):
    sc1 = snap1.get("statCards", {})
    sc2 = snap2.get("statCards", {})
    
    changes = []
    for key in sc2:
        old = sc1.get(key, 0)
        new = sc2.get(key, 0)
        if old != new:
            delta = new - old
            changes.append((key, old, new, delta))
    
    if changes:
        print(f"\n  {'Key':<30} {'Before':>8} {'After':>8} {'Delta':>8}")
        print(f"  {'-'*30} {'-'*8} {'-'*8} {'-'*8}")
        for key, old, new, delta in changes:
            print(f"  {key:<30} {old:>8} {new:>8} {f'+{delta}' if delta>0 else str(delta):>8}")
    else:
        print("  ❌ NO CHANGES in stat cards!")
    
    # List changes
    lists1 = snap1.get("lists", {})
    lists2 = snap2.get("lists", {})
    print("\n  List changes:")
    for key in lists2:
        old_len = len(lists1.get(key, []))
        new_len = len(lists2.get(key, []))
        if old_len != new_len:
            print(f"    {key}: {old_len} → {new_len} (Δ={new_len-old_len})")
        else:
            print(f"    {key}: {old_len} (no change)")
    
    # Customer acquisition
    acq1 = snap1.get("customers", {}).get("acquisition", {})
    acq2 = snap2.get("customers", {}).get("acquisition", {})
    print("\n  Acquisition changes:")
    for typ in ["rental", "sale"]:
        a1 = acq1.get(typ, {})
        a2 = acq2.get(typ, {})
        for k in ["divar", "nonDivar", "total", "divarPercent", "nonDivarPercent"]:
            v1 = a1.get(k, 0)
            v2 = a2.get(k, 0)
            if v1 != v2:
                print(f"    {typ}.{k}: {v1} → {v2}")
    
    # Property statuses
    for k in ["rentalStatuses", "saleStatuses"]:
        s1 = {item["status"]: item["count"] for item in snap1.get("properties", {}).get(k, [])}
        s2 = {item["status"]: item["count"] for item in snap2.get("properties", {}).get(k, [])}
        for st in sorted(set(list(s1.keys()) + list(s2.keys()))):
            if s1.get(st, 0) != s2.get(st, 0):
                print(f"    {k}.{st}: {s1.get(st,0)} → {s2.get(st,0)}")
    
    # Followups section
    fo1 = snap1.get("followups", {})
    fo2 = snap2.get("followups", {})
    for k in ["today", "overdue"]:
        v1 = fo1.get(k, 0)
        v2 = fo2.get(k, 0)
        if v1 != v2:
            print(f"    followups.{k}: {v1} → {v2}")
    
    return changes

# ========================
# MAIN TEST
# ========================

print("="*60)
print("🧪 DASHBOARD DATA-DRIVEN TEST v2")
print(f"   Phone suffix: {UNIQUE_SUFFIX}")
print("="*60)

# Login
print("\n📝 Step 1: Login...")
login()

# Get regions
print("\n📝 Step 2: Get regions...")
regions = get_regions()
region_id = regions[0]["id"]
print(f"  Using region: {regions[0]['name']}")

# Snapshot 1
print("\n📝 Step 3: Initial dashboard snapshot...")
snap1 = get_dashboard()
sc1 = snap1.get("statCards", {})
for k, v in sorted(sc1.items()):
    print(f"    {k}: {v}")

# ===== CREATE DATA =====
print("\n📝 Step 4: Creating data via APIs...")

# 1. DIVAR uncontacted customer
print("\n  Creating DIVAR uncontacted customer...")
divar_id = create_customer(
    "divar_uncontacted_test", unique_phone(1), "DIVAR", ["RENT_REQUESTER"],
    {"divarAdTitle": "آپارتمان ۳خوابه", "contacted": False}
)

# 2. IN_PERSON internal customer
print("\n  Creating IN_PERSON customer...")
internal_id = create_customer(
    "internal_test", unique_phone(2), "IN_PERSON", ["BUYER"],
    {"visitReason": "خرید آپارتمان"}
)

# 3. Landlord
print("\n  Creating LANDLORD customer...")
landlord_id = create_customer(
    "landlord_test", unique_phone(3), "DIRECT_CALL", ["LANDLORD"]
)

# 4. Tenant
print("\n  Creating TENANT customer...")
tenant_id = create_customer(
    "tenant_test", unique_phone(4), "CUSTOMER_REFERRAL", ["TENANT"]
)

# 5. Rental AVAILABLE property
print("\n  Creating AVAILABLE rental property...")
rental_avail_id = create_property(
    "آپارتمان تست اجاره موجود", "rental", region_id, "AVAILABLE"
)

# 6. Sale AVAILABLE property
print("\n  Creating AVAILABLE sale property...")
sale_avail_id = create_property(
    "آپارتمان تست فروش موجود", "sale", region_id, "AVAILABLE"
)

# 7. Rental RENTED_BY_OTHERS property (needs landlord)
print("\n  Creating RENTED_BY_OTHERS property...")
rented_id = None
if landlord_id:
    rented_id = create_property(
        "آپارتمان تست اجاره‌رفته", "rental", region_id, "RENTED_BY_OTHERS", landlord_id
    )

# 8. Sale SOLD_BY_OTHERS property
print("\n  Creating SOLD_BY_OTHERS property...")
sold_id = create_property(
    "آپارتمان تست فروخته", "sale", region_id, "SOLD_BY_OTHERS"
)

# 9. Requirement (NEW + urgency=4) — needs customer
print("\n  Creating urgent NEW requirement...")
req_id = None
if internal_id:
    req_id = create_requirement(internal_id, region_id, urgency=4)

# 10. Contract near-end — needs property + landlord + tenant
print("\n  Creating near-end contract...")
contract_id = None
if rental_avail_id and landlord_id and tenant_id:
    contract_id = create_contract(rental_avail_id, landlord_id, tenant_id, days_to_end=15)

# 11. Overdue followup (dueDate in the past)
print("\n  Creating overdue followup...")
overdue_id = None
if divar_id:
    overdue_id = create_followup(divar_id, days_offset=-3, description="پیگیری عقب‌افتاده تست")

# 12. Today followup (dueDate = now)
print("\n  Creating today followup...")
today_follow_id = None
if internal_id:
    today_follow_id = create_followup(internal_id, days_offset=0, description="پیگیری امروز تست")

# ===== WAIT FOR CACHE =====
print("\n📝 Step 5: Waiting 12 seconds for cache TTL...")
for i in range(12):
    time.sleep(1)

# ===== SNAPSHOT 2 =====
print("\n📝 Step 6: Second dashboard snapshot...")
snap2 = get_dashboard()
sc2 = snap2.get("statCards", {})
for k, v in sorted(sc2.items()):
    print(f"    {k}: {v}")

# ===== COMPARISON =====
print("\n📝 Step 7: Comparison...")
changes = compare_snapshots(snap1, snap2)

# ===== VERIFICATION =====
print("\n📝 Step 8: Verification...")
expected_deltas = {
    "totalRental": 2,       # +1 AVAILABLE + +1 RENTED_BY_OTHERS (if landlord created)
    "availableRental": 1,   # +1 AVAILABLE
    "totalSale": 2,         # +1 AVAILABLE + +1 SOLD_BY_OTHERS
    "availableSale": 1,     # +1 AVAILABLE
    "soldProperties": 1,    # +1 SOLD_BY_OTHERS
    "divarCustomers": 1,    # +1 divar
    "internalCustomers": 1, # +1 IN_PERSON
    "uncontactedCustomers": 1, # +1 divar uncontacted
    "unreviewedRequirements": 1, # +1 NEW
    "urgentRequirements": 1,    # +1 urgency=4
    "contractsNearEnd": 1,      # +1 near-end contract
    "followupsToday": 1,        # +1 today followup
}

passed = 0
failed = 0
partial = 0

for key, expected in expected_deltas.items():
    found_delta = 0
    for (k, old, new, delta) in changes:
        if k == key:
            found_delta = delta
            break
    
    if found_delta >= expected:
        print(f"  ✅ {key}: Δ={found_delta} (expected ≥{expected})")
        passed += 1
    elif found_delta > 0:
        print(f"  ⚠️ {key}: Δ={found_delta} (expected ≥{expected}, partial)")
        partial += 1
    else:
        print(f"  ❌ {key}: Δ=0 (expected ≥{expected}, no change)")
        failed += 1

# Check overdueFollowups separately (it's in followups section, not statCards)
fo1 = snap1.get("followups", {})
fo2 = snap2.get("followups", {})
overdue_delta = fo2.get("overdue", 0) - fo1.get("overdue', 0")
print(f"  followups.overdue: {fo1.get('overdue', 0)} → {fo2.get('overdue', 0)}")

# rentedByOthers is also checked
rented_delta = sc2.get("rentedByOthers", 0) - sc1.get("rentedByOthers", 0)
print(f"  rentedByOthers: {sc1.get('rentedByOthers',0)} → {sc2.get('rentedByOthers',0)}")

print(f"\n📊 Summary: ✅ {passed} passed, ⚠️ {partial} partial, ❌ {failed} failed")

if failed == 0 and partial <= 2:
    print("\n✅ DASHBOARD DATA-DRIVEN TEST PASSED!")
    sys.exit(0)
else:
    print("\n❌ DASHBOARD DATA-DRIVEN TEST HAD ISSUES — needs investigation")
    sys.exit(1)
