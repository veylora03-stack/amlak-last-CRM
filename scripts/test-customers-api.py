#!/usr/bin/env python3
"""Test customers API endpoints"""
import json
import subprocess
import sys
import time
import http.client

BASE = '127.0.0.1'
PORT = 3000

def req(method, path, body=None, headers=None):
    conn = http.client.HTTPConnection(BASE, PORT, timeout=10)
    h = headers or {}
    if body:
        h['Content-Type'] = 'application/json'
        conn.request(method, path, json.dumps(body), h)
    else:
        conn.request(method, path, None, h)
    resp = conn.getresponse()
    data = resp.read().decode()
    conn.close()
    return resp.status, data

def test():
    print("=== Customer API Test ===")
    
    # Login
    status, data = req('POST', '/api/auth', {'email': 'admin@crm.ir', 'password': 'admin123'})
    if status != 200:
        print(f"Login failed: {status}")
        return False
    login = json.loads(data)
    token = login['session']['token']
    print(f"1. Login: OK (role: {login['user']['role']})")
    
    auth = {'Authorization': f'Bearer {token}'}
    
    # All customers
    status, data = req('GET', '/api/customers?page=1&pageSize=3&sortBy=createdAt&sortOrder=desc', headers=auth)
    if status != 200:
        print(f"Customers failed: {status}")
        return False
    d = json.loads(data)
    print(f"2. All customers: {d.get('total')} total, {len(d.get('data',[]))} items")
    
    # Divar customers
    status, data = req('GET', '/api/customers?page=1&pageSize=3&source=DIVAR&sortBy=createdAt&sortOrder=desc', headers=auth)
    if status != 200:
        print(f"Divar failed: {status}")
        return False
    d = json.loads(data)
    print(f"3. Divar customers: {d.get('total')} total, {len(d.get('data',[]))} items")
    
    # Internal customers
    status, data = req('GET', '/api/customers?page=1&pageSize=3&source=IN_PERSON&sortBy=createdAt&sortOrder=desc', headers=auth)
    if status != 200:
        print(f"Internal failed: {status}")
        return False
    d = json.loads(data)
    print(f"4. Internal customers: {d.get('total')} total, {len(d.get('data',[]))} items")
    
    # Search
    status, data = req('GET', '/api/customers?page=1&pageSize=3&search=تست&sortBy=createdAt&sortOrder=desc', headers=auth)
    if status != 200:
        print(f"Search failed: {status}")
        return False
    d = json.loads(data)
    print(f"5. Search results: {d.get('total')} total")
    
    # Regions
    status, data = req('GET', '/api/regions', headers=auth)
    if status != 200:
        print(f"Regions failed: {status}")
        return False
    d = json.loads(data)
    regions = d if isinstance(d, list) else d.get('data', [])
    print(f"6. Regions: {len(regions)} items")
    
    # Create divar customer
    status, data = req('POST', '/api/customers', {
        'firstName': 'تست_نهایی',
        'lastName': 'دیوار',
        'phonePrimary': '09359998888',
        'source': 'DIVAR',
        'importance': 3,
        'roles': ['LANDLORD'],
        'divarInfo': {
            'divarAdCode': 'FINAL-TEST',
            'divarAdTitle': 'آپارتمان نهایی',
            'contacted': False
        }
    }, auth)
    if status != 201:
        print(f"Create failed: {status}")
        return False
    d = json.loads(data)
    print(f"7. Created: {d.get('code')} {d.get('fullName')}, source: {d.get('source',{}).get('source')}")
    
    # Customer detail
    cust_id = d.get('id')
    status, data = req('GET', f'/api/customers/{cust_id}', headers=auth)
    if status != 200:
        print(f"Detail failed: {status}")
        return False
    d = json.loads(data)
    print(f"8. Detail: {d.get('fullName')}, divarInfo: {'yes' if d.get('divarInfo') else 'no'}")
    
    print("=== All tests PASSED ===")
    return True

if __name__ == '__main__':
    success = test()
    sys.exit(0 if success else 1)
