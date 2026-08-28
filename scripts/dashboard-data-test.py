#!/usr/bin/env python3
"""
Dashboard Data-Driven Test Script
Tests that dashboard stats update when real data is entered via APIs.

Steps:
1. Login → get session cookie
2. Get initial dashboard snapshot
3. Create various data via APIs (customers, properties, requirements, contracts, followups)
4. Wait 12 seconds (for cache TTL to expire — TTL set to 10s)
5. Get second dashboard snapshot
6. Compare and report changes
7. Verify changes match expected deltas
"""

import requests
import json
import time
import sys

BASE = "http://127.0.0.1:3000"
COOKIE_FILE = None  # we'll use a session object

session = requests.Session()

def login():
    r = session.post(f"{BASE}/api/auth", json={
        "email": "admin@crm.ir",
        "password": "admin123"
    })
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    data = r.json()
    print(f"✅ Logged in as: {data['user']['name']} ({data['user']['role']})")
    return data

def get_dashboard():
    r = session.get(f"{BASE}/api/dashboard")
    assert r.status_code == 200, f"Dashboard GET failed: {r.status_code} {r.text}"
    return r.json()

def get_regions():
    r = session.get(f"{BASE}/api/regions", params={"pageSize": 100})
    assert r.status_code == 200, f"Regions GET failed: {r.status_code} {r.text}"
    data = r.json()
    return data.get("data", [])

def create_customer_divar_uncontacted(region_id):
    """Create a DIVAR customer that hasn't been contacted yet.
    This should increase: divarCustomers, uncontactedCustomers"""
    r = session.post(f"{BASE}/api/customers", json={
        "firstName": "test_divar_uncontacted",
        "lastName": "تست",
        "phonePrimary": "09131112233",
        "source": "DIVAR",
        "roles": ["RENT_REQUESTER"],
        "divarInfo": {
            "divarAdTitle": "آپارتمان ۳ خوابه خagdی",
            "contacted": False,  # NOT contacted
            "divarAdCode": "DIVAR-TEST-001"
        }
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created divar uncontacted customer: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    elif r.status_code == 409:
        print(f"  ⚠️ Duplicate phone for divar customer, skipping")
        return None
    else:
        print(f"  ❌ Failed to create divar customer: {r.status_code} {r.text[:200]}")
        return None

def create_customer_internal(region_id):
    """Create an IN_PERSON (internal) customer.
    This should increase: internalCustomers"""
    r = session.post(f"{BASE}/api/customers", json={
        "firstName": "test_internal_customer",
        "lastName": "تست",
        "phonePrimary": "09131112244",
        "source": "IN_PERSON",
        "roles": ["BUYER"],
        "internalInfo": {
            "visitReason": "خرید آپارتمان",
            "visitResult": "در جستجو",
            "visitDate": "1404/05/05"
        }
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created internal customer: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    elif r.status_code == 409:
        print(f"  ⚠️ Duplicate phone for internal customer, skipping")
        return None
    else:
        print(f"  ❌ Failed to create internal customer: {r.status_code} {r.text[:200]}")
        return None

def create_customer_landlord(region_id):
    """Create a landlord customer for rental property + contract.
    Source: DIRECT_CALL, roles: LANDLORD"""
    r = session.post(f"{BASE}/api/customers", json={
        "firstName": "test_landlord_near_end",
        "lastName": "تست",
        "phonePrimary": "09131112255",
        "source": "DIRECT_CALL",
        "roles": ["LANDLORD"],
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created landlord customer: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    elif r.status_code == 409:
        print(f"  ⚠️ Duplicate phone, skipping")
        return None
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def create_customer_tenant(region_id):
    """Create a tenant customer for contract.
    Source: CUSTOMER_REFERRAL, roles: TENANT"""
    r = session.post(f"{BASE}/api/customers", json={
        "firstName": "test_tenant_near_end",
        "lastName": "تست",
        "phonePrimary": "09131112266",
        "source": "CUSTOMER_REFERRAL",
        "roles": ["TENANT"],
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created tenant customer: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    elif r.status_code == 409:
        print(f"  ⚠️ Duplicate phone, skipping")
        return None
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def create_rental_property(region_id):
    """Create a rental property.
    This should increase: totalRental, availableRental"""
    r = session.post(f"{BASE}/api/properties", json={
        "title": "آپارتمان تست اجاره",
        "propertyType": "APARTMENT",
        "listingType": "rental",
        "regionId": region_id,
        "buildingArea": 120,
        "bedrooms": 3,
        "rentalInfo": {
            "transferType": "MORTGAGE_AND_RENT",
            "mortgageAmount": 200000000,
            "rentAmount": 5000000,
            "fileStatus": "AVAILABLE"
        }
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created rental property: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    else:
        print(f"  ❌ Failed to create rental property: {r.status_code} {r.text[:200]}")
        return None

def create_sale_property(region_id):
    """Create a sale property.
    This should increase: totalSale, availableSale"""
    r = session.post(f"{BASE}/api/properties", json={
        "title": "آپارتمان تست فروش",
        "propertyType": "APARTMENT",
        "listingType": "sale",
        "regionId": region_id,
        "buildingArea": 95,
        "bedrooms": 2,
        "saleInfo": {
            "totalPrice": 3000000000,
            "pricePerSqm": 31500000,
            "fileStatus": "AVAILABLE"
        }
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created sale property: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    else:
        print(f"  ❌ Failed to create sale property: {r.status_code} {r.text[:200]}")
        return None

def create_rental_property_rented(region_id, landlord_id):
    """Create a rental property with RENTED_BY_OTHERS status.
    This should increase: totalRental, rentedByOthers"""
    r = session.post(f"{BASE}/api/properties", json={
        "title": "آپارتمان تست اجاره‌رفته سایرین",
        "propertyType": "APARTMENT",
        "listingType": "rental",
        "regionId": region_id,
        "buildingArea": 80,
        "bedrooms": 2,
        "landlordId": landlord_id,
        "rentalInfo": {
            "transferType": "MORTGAGE_AND_RENT",
            "mortgageAmount": 150000000,
            "rentAmount": 4000000,
            "fileStatus": "RENTED_BY_OTHERS"
        }
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created rented-by-others property: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def create_sale_property_sold(region_id):
    """Create a sale property with SOLD_BY_OTHERS status.
    This should increase: totalSale, soldProperties"""
    r = session.post(f"{BASE}/api/properties", json={
        "title": "آپارتمان تست فروخته‌شده",
        "propertyType": "APARTMENT",
        "listingType": "sale",
        "regionId": region_id,
        "buildingArea": 85,
        "bedrooms": 2,
        "saleInfo": {
            "totalPrice": 2500000000,
            "pricePerSqm": 29000000,
            "fileStatus": "SOLD_BY_OTHERS"
        }
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created sold property: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def create_requirement(customer_id, region_id):
    """Create a NEW unreviewed requirement with urgency >= 3.
    This should increase: unreviewedRequirements, urgentRequirements"""
    r = session.post(f"{BASE}/api/requirements", json={
        "customerId": customer_id,
        "requirementType": "RENT",
        "propertyType": "APARTMENT",
        "urgency": 4,  # HIGH urgency
        "status": "NEW",  # unreviewed
        "minArea": 80,
        "maxArea": 150,
        "minMortgage": 100000000,
        "maxMortgage": 300000000,
        "minRent": 3000000,
        "maxRent": 8000000,
        "regions": [region_id],
        "description": "درخواست تست فوری"
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created urgent requirement: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def create_contract_near_end(property_id, landlord_id, tenant_id):
    """Create a contract that ends within 1 month (near-end).
    This should increase: contractsNearEnd, contractsLessThanOneMonth list"""
    # End date = 15 days from now (well within 1 month)
    from datetime import datetime, timedelta
    now = datetime.utcnow()
    start_date = now - timedelta(days=350)  # started ~350 days ago
    end_date = now + timedelta(days=15)  # ends in 15 days
    
    r = session.post(f"{BASE}/api/contracts", json={
        "propertyId": property_id,
        "landlordId": landlord_id,
        "tenantId": tenant_id,
        "startDate": start_date.isoformat(),
        "endDate": end_date.isoformat(),
        "durationMonths": 12,
        "mortgageAmount": 200000000,
        "rentAmount": 5000000,
        "status": "ACTIVE"
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created near-end contract: {d.get('code', 'N/A')} (id={d.get('id','N/A')})")
        return d.get("id")
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def create_followup_overdue(customer_id):
    """Create an overdue followup (dueDate in the past).
    This should increase: overdueFollowups count"""
    r = session.post(f"{BASE}/api/followups", json={
        "customerId": customer_id,
        "type": "تماس مشتری",
        "description": "پیگیری تست عقب‌افتاده",
        "dueDate": "2026-07-20T09:00:00Z",  # past date (yesterday-ish in UTC context)
        "completed": False
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created overdue followup: id={d.get('id','N/A')}")
        return d.get("id")
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def create_followup_today(customer_id):
    """Create a followup due today.
    This should increase: followupsToday count"""
    from datetime import datetime
    today_str = datetime.utcnow().isoformat()
    r = session.post(f"{BASE}/api/followups", json={
        "customerId": customer_id,
        "type": "پیگیری مشتری",
        "description": "پیگیری تست امروز",
        "dueDate": today_str,
        "completed": False
    })
    if r.status_code == 201:
        d = r.json()
        print(f"  ✅ Created today followup: id={d.get('id','N/A')}")
        return d.get("id")
    else:
        print(f"  ❌ Failed: {r.status_code} {r.text[:200]}")
        return None

def compare_snapshots(snap1, snap2):
    """Compare two dashboard snapshots and print differences."""
    print("\n" + "="*60)
    print("📊 DASHBOARD DATA COMPARISON — Snapshot 1 vs Snapshot 2")
    print("="*60)
    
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
        print("\n✅ STAT CARD CHANGES DETECTED:")
        print(f"  {'Key':<30} {'Before':>8} {'After':>8} {'Delta':>8}")
        print(f"  {'-'*30} {'-'*8} {'-'*8} {'-'*8}")
        for key, old, new, delta in changes:
            delta_str = f"+{delta}" if delta > 0 else str(delta)
            print(f"  {key:<30} {old:>8} {new:>8} {delta_str:>8}")
    else:
        print("\n❌ NO CHANGES DETECTED in stat cards — this is a problem!")
    
    # Customer acquisition changes
    acq1 = snap1.get("customers", {}).get("acquisition", {})
    acq2 = snap2.get("customers", {}).get("acquisition", {})
    
    print("\n📈 CUSTOMER ACQUISITION CHANGES:")
    for typ in ["rental", "sale"]:
        a1 = acq1.get(typ, {})
        a2 = acq2.get(typ, {})
        print(f"\n  {typ.upper()}:")
        for k in ["divar", "nonDivar", "total", "divarPercent", "nonDivarPercent"]:
            v1 = a1.get(k, 0)
            v2 = a2.get(k, 0)
            if v1 != v2:
                print(f"    {k}: {v1} → {v2} (Δ={v2-v1})")
            else:
                print(f"    {k}: {v1} (no change)")
    
    # List changes
    lists1 = snap1.get("lists", {})
    lists2 = snap2.get("lists", {})
    
    print("\n📋 LIST CHANGES (item count):")
    for key in lists2:
        old_len = len(lists1.get(key, []))
        new_len = len(lists2.get(key, []))
        if old_len != new_len:
            print(f"  {key}: {old_len} → {new_len} items (Δ={new_len-old_len})")
        else:
            print(f"  {key}: {old_len} items (no change)")
    
    # Property status changes
    props1 = snap1.get("properties", {})
    props2 = snap2.get("properties", {})
    
    print("\n🏠 PROPERTY STATUS CHANGES:")
    for k in ["rentalStatuses", "saleStatuses"]:
        s1 = {item["status"]: item["count"] for item in props1.get(k, [])}
        s2 = {item["status"]: item["count"] for item in props2.get(k, [])}
        print(f"\n  {k}:")
        all_statuses = sorted(set(list(s1.keys()) + list(s2.keys())))
        for st in all_statuses:
            v1 = s1.get(st, 0)
            v2 = s2.get(st, 0)
            if v1 != v2:
                print(f"    {st}: {v1} → {v2} (Δ={v2-v1})")
            else:
                print(f"    {st}: {v1} (no change)")
    
    return changes

def verify_expected_changes(changes):
    """Verify that the detected changes match our expectations."""
    print("\n" + "="*60)
    print("🔍 EXPECTED VS ACTUAL CHANGE VERIFICATION")
    print("="*60)
    
    # Build expected deltas based on what we actually created
    expected = {
        "totalRental": "+2",      # 1 AVAILABLE + 1 RENTED_BY_OTHERS
        "availableRental": "+1",  # 1 AVAILABLE rental
        "rentedByOthers": "+1",   # 1 RENTED_BY_OTHERS
        "totalSale": "+2",       # 1 AVAILABLE + 1 SOLD_BY_OTHERS
        "availableSale": "+1",   # 1 AVAILABLE sale
        "soldProperties": "+1",  # 1 SOLD_BY_OTHERS
        "divarCustomers": "+1",  # 1 divar uncontacted
        "internalCustomers": "+1", # 1 IN_PERSON
        "uncontactedCustomers": "+1", # 1 divar uncontacted
        "unreviewedRequirements": "+1", # 1 NEW requirement
        "urgentRequirements": "+1", # 1 urgency=4
        "contractsNearEnd": "+1",  # 1 near-end contract
        "followupsToday": "+1",    # 1 today followup
        # "overdueFollowups" is not in statCards but in followups.overdue
    }
    
    all_ok = True
    for key, exp_delta_str in expected.items():
        found = False
        for (k, old, new, delta) in changes:
            if k == key:
                exp_delta = int(exp_delta_str)
                if delta >= exp_delta:  # >= because existing data might already have some
                    print(f"  ✅ {key}: expected Δ≥{exp_delta_str}, actual Δ={delta}")
                else:
                    print(f"  ❌ {key}: expected Δ≥{exp_delta_str}, actual Δ={delta} — MISMATCH!")
                    all_ok = False
                found = True
                break
        if not found:
            # Key might not have changed — check if it was already covered
            print(f"  ⚠️ {key}: no change detected (expected Δ≥{exp_delta_str})")
            all_ok = False
    
    # Check overdueFollowups in followups section
    print("\n  Additional checks (followups section):")
    # This needs to be checked separately since it's not in statCards
    
    return all_ok

# ========================
# MAIN TEST EXECUTION
# ========================

print("="*60)
print("🧪 DASHBOARD DATA-DRIVEN TEST")
print("="*60)

# Step 1: Login
print("\n📝 Step 1: Login...")
login_data = login()
admin_id = login_data["user"]["id"]

# Step 2: Get regions (needed for property/requirement creation)
print("\n📝 Step 2: Get regions...")
regions = get_regions()
if not regions:
    print("❌ No regions found! Can't create properties.")
    sys.exit(1)
region_id = regions[0]["id"]
print(f"  Using region: {regions[0]['name']} (id={region_id})")

# Step 3: Get initial dashboard snapshot
print("\n📝 Step 3: Get initial dashboard snapshot...")
snap1 = get_dashboard()
sc1 = snap1.get("statCards", {})
print("  Initial stat cards:")
for k, v in sc1.items():
    print(f"    {k}: {v}")

# Step 4: Create data
print("\n📝 Step 4: Creating new data via APIs...")

# 4a: DIVAR uncontacted customer → divarCustomers +1, uncontactedCustomers +1
print("\n  4a: Creating DIVAR uncontacted customer...")
divar_cust_id = create_customer_divar_uncontacted(region_id)

# 4b: Internal customer → internalCustomers +1
print("\n  4b: Creating IN_PERSON customer...")
internal_cust_id = create_customer_internal(region_id)

# 4c: Landlord customer (for property + contract)
print("\n  4c: Creating LANDLORD customer...")
landlord_id = create_customer_landlord(region_id)

# 4d: Tenant customer (for contract)
print("\n  4d: Creating TENANT customer...")
tenant_id = create_customer_tenant(region_id)

# 4e: Rental property (AVAILABLE) → totalRental +1, availableRental +1
print("\n  4e: Creating AVAILABLE rental property...")
rental_prop_id = create_rental_property(region_id)

# 4f: Sale property (AVAILABLE) → totalSale +1, availableSale +1
print("\n  4f: Creating AVAILABLE sale property...")
sale_prop_id = create_sale_property(region_id)

# 4g: Rental property (RENTED_BY_OTHERS) → totalRental +1, rentedByOthers +1
print("\n  4g: Creating RENTED_BY_OTHERS property...")
rented_prop_id = None
if landlord_id:
    rented_prop_id = create_rental_property_rented(region_id, landlord_id)

# 4h: Sale property (SOLD_BY_OTHERS) → totalSale +1, soldProperties +1
print("\n  4h: Creating SOLD_BY_OTHERS property...")
sold_prop_id = create_sale_property_sold(region_id)

# 4i: Requirement (NEW, urgency=4) → unreviewedRequirements +1, urgentRequirements +1
print("\n  4i: Creating NEW urgent requirement...")
req_id = None
if internal_cust_id:
    req_id = create_requirement(internal_cust_id, region_id)

# 4j: Contract near-end → contractsNearEnd +1
print("\n  4j: Creating near-end contract...")
contract_id = None
if rental_prop_id and landlord_id and tenant_id:
    contract_id = create_contract_near_end(rental_prop_id, landlord_id, tenant_id)

# 4k: Overdue followup → overdueFollowups +1
print("\n  4k: Creating overdue followup...")
if divar_cust_id:
    create_followup_overdue(divar_cust_id)

# 4l: Today followup → followupsToday +1
print("\n  4l: Creating today followup...")
if internal_cust_id:
    create_followup_today(internal_cust_id)

# Step 5: Wait for cache TTL to expire (10s TTL + 2s margin)
print("\n📝 Step 5: Waiting 12 seconds for cache TTL to expire...")
for i in range(12):
    time.sleep(1)
    if i % 3 == 0:
        print(f"  ... {i+1}s")

# Step 6: Get second dashboard snapshot
print("\n📝 Step 6: Get second dashboard snapshot...")
snap2 = get_dashboard()
sc2 = snap2.get("statCards", {})
print("  New stat cards:")
for k, v in sc2.items():
    print(f"    {k}: {v}")

# Step 7: Compare snapshots
print("\n📝 Step 7: Comparing snapshots...")
changes = compare_snapshots(snap1, snap2)

# Step 8: Verify expected changes
print("\n📝 Step 8: Verifying expected changes...")
result = verify_expected_changes(changes)

# Also check followups section specifically
fo1 = snap1.get("followups", {})
fo2 = snap2.get("followups", {})
print(f"\n  followups.overdue: {fo1.get('overdue', 0)} → {fo2.get('overdue', 0)}")
print(f"  followups.today: {fo1.get('today', 0)} → {fo2.get('today', 0)}")

# Summary
print("\n" + "="*60)
if result:
    print("✅ ALL TESTS PASSED — Dashboard correctly updates with new data!")
else:
    print("❌ SOME TESTS FAILED — Dashboard may not be updating correctly!")
print("="*60)

sys.exit(0 if result else 1)
