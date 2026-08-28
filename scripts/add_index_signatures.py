#!/usr/bin/env python3
"""
Phase 10 follow-up: Add index signatures [key: string]: unknown to entity types
in crm-core.ts to allow flexible property access while still providing
type information for known fields.
"""

import re

filepath = '/home/z/my-project/src/types/crm-core.ts'

with open(filepath, 'r') as f:
    content = f.read()

# Add index signature to entity interfaces that need flexible access
# We add it before the closing } of each interface

interfaces_to_patch = [
    'Customer',
    'Property', 
    'RentalContract',
    'CustomerRequirement',
    'ContactLog',
    'FollowUp',
    'User',
    'Region',
    'Neighborhood',
    'AuditLog',
    'Notification',
    'PropertyMatch',
    'DivarCustomerInfo',
    'InternalCustomerInfo',
    'RentalInfo',
    'SaleInfo',
    'PropertyStatusHistory',
    'DashboardLists',
    'SettingsFormData',
]

for iface in interfaces_to_patch:
    # Find the interface and add index signature before its closing brace
    # Pattern: export interface Name { ... }
    pattern = rf'(export interface {iface} \{{[^}}]*)\n\}}'
    
    def add_index_sig(match):
        body = match.group(1)
        # Don't add if already has index signature
        if '[key: string]' in body:
            return match.group(0)
        return body + '\n  [key: string]: unknown; // Allow flexible property access from API responses\n}'
    
    content = re.sub(pattern, add_index_sig, content, flags=re.DOTALL)

with open(filepath, 'w') as f:
    f.write(content)

print("✅ Added index signatures to entity interfaces")
