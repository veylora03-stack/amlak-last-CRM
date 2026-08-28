#!/usr/bin/env python3
"""
Phase 10: Fix common type error patterns in CRM components.
These errors appeared after replacing useState<any> with proper types.
"""

import re
import os

def fix_file(filepath):
    """Fix common type error patterns in a file."""
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    
    # Pattern 1: `const s = someState || {}` → `const s = someState || ({} as TypeName)`
    # Already fixed for dashboard.tsx
    
    # Pattern 2: `lists || {}` → `lists || ({} as DashboardLists)`
    content = content.replace(
        'const l = lists || {};',
        'const l = lists || ({} as DashboardLists);'
    )
    
    # Pattern 3: Fix possibly undefined followUps access
    # `contractDetail.followUps` → `(contractDetail.followUps || [])`
    # This is a common pattern that needs the optional array handled
    
    with open(filepath, 'w') as f:
        f.write(content)
    
    return content != original

# Fix specific files
files_to_fix = [
    '/home/z/my-project/src/components/crm/dashboard.tsx',
    '/home/z/my-project/src/components/crm/property-detail.tsx',
    '/home/z/my-project/src/components/crm/contracts.tsx',
    '/home/z/my-project/src/components/crm/customer-profile.tsx',
    '/home/z/my-project/src/components/crm/customers.tsx',
    '/home/z/my-project/src/components/crm/reports.tsx',
    '/home/z/my-project/src/components/crm/settings.tsx',
    '/home/z/my-project/src/components/crm/requirements.tsx',
    '/home/z/my-project/src/components/crm/rental-properties.tsx',
    '/home/z/my-project/src/components/crm/sale-properties.tsx',
    '/home/z/my-project/src/components/crm/users.tsx',
    '/home/z/my-project/src/components/crm/forms/customer-form.tsx',
    '/home/z/my-project/src/components/crm/forms/contract-form.tsx',
    '/home/z/my-project/src/components/crm/forms/requirement-form.tsx',
]

fixed = 0
for f in files_to_fix:
    if os.path.exists(f) and fix_file(f):
        fixed += 1
        print(f"  ✅ Fixed: {os.path.basename(f)}")

print(f"\n✅ Fixed {fixed} files")
