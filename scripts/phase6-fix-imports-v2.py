#!/usr/bin/env python3
"""
Phase 6 Fix v2: Properly fix broken imports in API route files.
The issue: import { createLogger } from '@/lib/logger' was inserted inside 
a multi-line import { ... } from '@/lib/api-helpers' block.

Strategy: 
1. Find multi-line import blocks that have broken inner imports
2. Remove the inner imports from the block
3. Add them as separate proper imports after the block
"""

import os, re

BASE = '/home/z/my-project/src'

def fix_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original = content
    
    # Pattern 1: Multi-line import block with broken inner imports
    # Example:
    # import {
    # import { createLogger } from '@/lib/logger';
    # import { ERRORS } from '@/lib/errors';
    # const log = createLogger('Settings');
    #   requirePermission,
    #   ...
    # } from '@/lib/api-helpers';
    
    # We need to find "import {\n" followed by inner import/log lines, then the rest of the block
    
    # Strategy: parse the file into tokens/lines and rebuild
    lines = content.split('\n')
    result_lines = []
    
    # First pass: collect all proper imports and find broken ones
    collected_imports = []  # (start_idx, end_idx, import_text)
    broken_inner_imports = []  # lines that are misplaced imports
    broken_log_consts = []  # misplaced const log = ...
    
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        
        # Detect broken pattern: "import {" followed by another "import" line
        if stripped == 'import {' or (stripped.startswith('import {') and not stripped.endswith('from')):
            # This starts a multi-line import - check if next lines are broken imports
            block_start = i
            block_lines = [line]
            j = i + 1
            
            # Collect broken imports inside this block
            inner_broken = []
            while j < len(lines):
                s = lines[j].strip()
                
                # Check for broken inner imports
                if s.startswith("import { createLogger } from '@/lib/logger';"):
                    inner_broken.append(lines[j])
                    j += 1
                    continue
                if s.startswith("import { ERRORS } from '@/lib/errors';"):
                    inner_broken.append(lines[j])
                    j += 1
                    continue
                
                # Check for broken const log line inside import block
                if s.startswith("const log = createLogger("):
                    inner_broken.append(lines[j])
                    j += 1
                    continue
                
                # Check for closing of import block
                if s.startswith('}') and 'from' in s and s.endswith(';'):
                    block_lines.append(lines[j])
                    j += 1
                    break
                
                # Normal member of import block
                block_lines.append(lines[j])
                j += 1
            
            # Rebuild: skip broken lines, add proper members
            if inner_broken:
                # Reconstruct the import block without broken lines
                clean_block = []
                clean_block.append(line)  # "import {" line
                
                for bl in block_lines[1:]:
                    bs = bl.strip()
                    # Skip the broken lines
                    if bs.startswith("import { createLogger }"):
                        broken_inner_imports.append("import { createLogger } from '@/lib/logger';")
                        continue
                    if bs.startswith("import { ERRORS }"):
                        broken_inner_imports.append("import { ERRORS } from '@/lib/errors';")
                        continue
                    if bs.startswith("const log = createLogger("):
                        broken_log_consts.append(bs)
                        continue
                    clean_block.append(bl)
                
                result_lines.extend(clean_block)
                
                # Add the broken imports as proper separate imports right after
                for bi in broken_inner_imports:
                    # Check if not already present elsewhere
                    if bi not in [rl.strip() for rl in result_lines]:
                        result_lines.append(bi)
                
                # Add log const after imports
                for lc in broken_log_consts:
                    result_lines.append(lc)
                
                broken_inner_imports = []
                broken_log_consts = []
            else:
                result_lines.extend(block_lines)
            
            i = j
            continue
        
        # Normal line
        result_lines.append(line)
        i += 1
    
    content = '\n'.join(result_lines)
    
    # Also ensure createLogger and ERRORS imports exist somewhere in the file
    # If they were removed but not re-added, add them
    if "from '@/lib/logger'" not in content and 'log.error(' in content or 'log.warn(' in content or 'log.info(' in content:
        # Need to add createLogger import
        # Find last import line
        last_import = -1
        for idx, line in enumerate(content.split('\n')):
            stripped = line.strip()
            if stripped.startswith('import ') and stripped.endswith(';'):
                last_import = idx
        
        lines = content.split('\n')
        lines.insert(last_import + 1, "import { createLogger } from '@/lib/logger';")
        content = '\n'.join(lines)
    
    if "from '@/lib/errors'" not in content and 'ERRORS.' in content:
        last_import = -1
        for idx, line in enumerate(content.split('\n')):
            stripped = line.strip()
            if stripped.startswith('import ') and stripped.endswith(';'):
                last_import = idx
        
        lines = content.split('\n')
        lines.insert(last_import + 1, "import { ERRORS } from '@/lib/errors';")
        content = '\n'.join(lines)
    
    # Also ensure "const log = createLogger(...)" exists
    if 'const log = createLogger(' not in content and ('log.error(' in content or 'log.warn(' in content):
        # Need to add log const after imports
        last_import = -1
        for idx, line in enumerate(content.split('\n')):
            stripped = line.strip()
            if stripped.startswith('import ') and stripped.endswith(';'):
                last_import = idx
        
        # Determine module name from filepath
        parts = filepath.replace(BASE + '/', '').split('/')
        if 'dashboard' in parts:
            module_name = 'Dashboard'
        elif 'settings' in parts:
            module_name = 'Settings'
        elif 'regions' in parts:
            module_name = 'Regions'
        elif 'customers' in parts:
            module_name = 'Customer' if '[id]' in parts else 'Customers'
        elif 'properties' in parts:
            module_name = 'Property' if '[id]' in parts else 'Properties'
        elif 'contracts' in parts:
            module_name = 'Contract' if '[id]' in parts else 'Contracts'
        elif 'requirements' in parts:
            module_name = 'Requirement' if '[id]' in parts else 'Requirements'
        elif 'followups' in parts:
            module_name = 'Followup' if '[id]' in parts else 'Followups'
        elif 'users' in parts:
            module_name = 'User' if '[id]' in parts else 'Users'
        elif 'contact-logs' in parts:
            module_name = 'ContactLog' if '[id]' in parts else 'ContactLogs'
        elif 'notifications' in parts:
            module_name = 'Notifications'
        elif 'search' in parts:
            module_name = 'Search'
        elif 'excel' in parts:
            module_name = 'Excel'
        elif 'matches' in parts:
            module_name = 'Match'
        elif 'attachments' in parts:
            module_name = 'Attachments'
        elif 'audit-logs' in parts:
            module_name = 'AuditLogs'
        else:
            module_name = 'API'
        
        lines = content.split('\n')
        lines.insert(last_import + 1, f"const log = createLogger('{module_name}');")
        content = '\n'.join(lines)
    
    # Replace any remaining console.error/warn with log.error/warn
    content = re.sub(r"console\.error\(", "log.error(", content)
    content = re.sub(r"console\.warn\(", "log.warn(", content)
    
    # Replace hardcoded error messages with ERRORS constants
    replacements = {
        "errorResponse('خطا در دریافت لیست مناطق', 500)": "errorResponse(ERRORS.REGION_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد منطقه/محله', 500)": "errorResponse(ERRORS.REGION_CREATE_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی منطقه/محله', 500)": "errorResponse(ERRORS.REGION_UPDATE_ERROR, 500)",
        "errorResponse('خطا در دریافت تنظیمات', 500)": "errorResponse(ERRORS.SETTINGS_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی تنظیمات', 500)": "errorResponse(ERRORS.SETTINGS_UPDATE_ERROR, 500)",
        "errorResponse('خطا در جستجو', 500)": "errorResponse(ERRORS.SEARCH_ERROR, 500)",
        "errorResponse('خطا در دریافت اعلان‌ها', 500)": "errorResponse(ERRORS.NOTIFICATION_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی اعلان', 500)": "errorResponse(ERRORS.NOTIFICATION_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف اعلان', 500)": "errorResponse(ERRORS.NOTIFICATION_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت تطابق', 500)": "errorResponse(ERRORS.MATCH_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی تطابق', 500)": "errorResponse(ERRORS.MATCH_UPDATE_ERROR, 500)",
        "errorResponse('خطا در دریافت داده‌های داشبورد', 500)": "errorResponse(ERRORS.DASHBOARD_ERROR, 500)",
        "errorResponse('خطا در دریافت لیست تماس‌ها', 500)": "errorResponse(ERRORS.CONTACT_LOG_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد تماس', 500)": "errorResponse(ERRORS.CONTACT_LOG_CREATE_ERROR, 500)",
        "errorResponse('خطا در دریافت لیست قراردادها', 500)": "errorResponse(ERRORS.CONTRACT_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد قرارداد', 500)": "errorResponse(ERRORS.CONTRACT_CREATE_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی قرارداد', 500)": "errorResponse(ERRORS.CONTRACT_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف قرارداد', 500)": "errorResponse(ERRORS.CONTRACT_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت لیست املاک', 500)": "errorResponse(ERRORS.PROPERTY_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد ملک', 500)": "errorResponse(ERRORS.PROPERTY_CREATE_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی ملک', 500)": "errorResponse(ERRORS.PROPERTY_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف ملک', 500)": "errorResponse(ERRORS.PROPERTY_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت لیست مشتریان', 500)": "errorResponse(ERRORS.CUSTOMER_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد مشتری', 500)": "errorResponse(ERRORS.CUSTOMER_CREATE_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی مشتری', 500)": "errorResponse(ERRORS.CUSTOMER_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف مشتری', 500)": "errorResponse(ERRORS.CUSTOMER_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت لیست نیازها', 500)": "errorResponse(ERRORS.REQUIREMENT_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد نیاز', 500)": "errorResponse(ERRORS.REQUIREMENT_CREATE_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی نیاز', 500)": "errorResponse(ERRORS.REQUIREMENT_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف نیاز', 500)": "errorResponse(ERRORS.REQUIREMENT_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت لاگ فعالیت', 500)": "errorResponse(ERRORS.AUDIT_LOG_GET_ERROR, 500)",
        "errorResponse('خطا در دریافت لیست کاربران', 500)": "errorResponse(ERRORS.USER_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد کاربر', 500)": "errorResponse(ERRORS.USER_CREATE_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی کاربر', 500)": "errorResponse(ERRORS.USER_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف کاربر', 500)": "errorResponse(ERRORS.USER_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت لیست پیگیری‌ها', 500)": "errorResponse(ERRORS.FOLLOWUP_GET_ERROR, 500)",
        "errorResponse('خطا در ایجاد پیگیری', 500)": "errorResponse(ERRORS.FOLLOWUP_CREATE_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی پیگیری', 500)": "errorResponse(ERRORS.FOLLOWUP_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف پیگیری', 500)": "errorResponse(ERRORS.FOLLOWUP_DELETE_ERROR, 500)",
        "errorResponse('خطا در خروجی اکسل', 500)": "errorResponse(ERRORS.EXPORT_ERROR, 500)",
        "errorResponse('خطا در دریافت تاریخچه وضعیت', 500)": "errorResponse(ERRORS.STATUS_HISTORY_ERROR, 500)",
    }
    
    for old, new in replacements.items():
        content = content.replace(old, new)
    
    if content != original:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        return True
    return False

# Process all route files
route_files = [
    'app/api/regions/route.ts',
    'app/api/settings/route.ts',
    'app/api/search/route.ts',
    'app/api/notifications/route.ts',
    'app/api/matches/[id]/route.ts',
    'app/api/dashboard/route.ts',
    'app/api/contact-logs/[id]/route.ts',
    'app/api/contact-logs/route.ts',
    'app/api/contracts/deadlines/route.ts',
    'app/api/contracts/[id]/route.ts',
    'app/api/contracts/route.ts',
    'app/api/properties/[id]/status-history/route.ts',
    'app/api/properties/[id]/route.ts',
    'app/api/properties/route.ts',
    'app/api/customers/[id]/route.ts',
    'app/api/customers/route.ts',
    'app/api/requirements/[id]/matches/route.ts',
    'app/api/requirements/[id]/route.ts',
    'app/api/requirements/route.ts',
    'app/api/attachments/route.ts',
    'app/api/audit-logs/route.ts',
    'app/api/users/[id]/route.ts',
    'app/api/users/route.ts',
    'app/api/followups/[id]/route.ts',
    'app/api/followups/route.ts',
    'app/api/excel/route.ts',
]

changed = 0
for rel_path in route_files:
    filepath = os.path.join(BASE, rel_path)
    if os.path.exists(filepath):
        if fix_file(filepath):
            changed += 1
            print(f"✅ Fixed: {rel_path}")
        else:
            print(f"⏭️  No changes needed: {rel_path}")
    else:
        print(f"❌ Not found: {filepath}")

print(f"\nTotal files fixed: {changed}")
