#!/usr/bin/env python3
"""
Phase 6 Fix: Repair broken import sections in all API route files.
The previous script incorrectly inserted new imports inside multi-line destructured imports.
This script properly restructures the imports.
"""

import os, re

BASE = '/home/z/my-project/src'

def fix_file(filepath):
    """Fix broken import structure in a file."""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # The pattern that broke: "import {\nimport { createLogger }..."
    # or: "import {\nconst log = createLogger('...');\n  ..."
    
    # Step 1: Find and remove the incorrectly placed import/createLogger lines
    # that are inside a multi-line import block
    
    lines = content.split('\n')
    fixed_lines = []
    in_multiline_import = False
    import_open_line = -1
    
    # Collect misplaced lines
    misplaced_logger_import = False
    misplaced_errors_import = False
    misplaced_log_const = None
    
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        
        # Check if this is a start of multi-line import: "import {"
        if stripped.startswith('import {') and not stripped.endswith('} from'):
            in_multiline_import = True
            import_open_line = i
            fixed_lines.append(line)
            i += 1
            continue
        
        # Check if inside a multi-line import block
        if in_multiline_import:
            # Check if the closing "}" line
            if stripped.startswith('}') and 'from' in stripped:
                in_multiline_import = False
                fixed_lines.append(line)
                i += 1
                continue
            
            # Check for misplaced imports that were inserted inside the block
            if "import { createLogger } from '@/lib/logger'" in stripped:
                misplaced_logger_import = True
                i += 1
                continue  # skip this misplaced line
            
            if "import { ERRORS } from '@/lib/errors'" in stripped:
                misplaced_errors_import = True
                i += 1
                continue  # skip this misplaced line
            
            # Check for misplaced "const log = createLogger('...');"
            if stripped.startswith("const log = createLogger("):
                misplaced_log_const = stripped
                i += 1
                continue  # skip this misplaced line
            
            # Normal import member line
            fixed_lines.append(line)
            i += 1
            continue
        
        # Outside multiline import
        fixed_lines.append(line)
        i += 1
    
    # Now we have clean content without misplaced lines
    # Step 2: Add the imports and log const at the proper location (after all imports)
    content = '\n'.join(fixed_lines)
    
    # Check if createLogger and ERRORS are already properly imported
    has_logger = "from '@/lib/logger'" in content
    has_errors = "from '@/lib/errors'" in content
    has_log_const = "const log = createLogger(" in content
    
    # Find the last import line position
    last_import_idx = -1
    lines = content.split('\n')
    for idx, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith('import ') and not stripped.startswith('import type'):
            # Check if it's a complete single-line import
            if stripped.endswith(';'):
                last_import_idx = idx
            # Or closing of multi-line import
            elif stripped.startswith('}') and 'from' in stripped and stripped.endswith(';'):
                last_import_idx = idx
    
    # Insert new imports after the last import line
    insert_lines = []
    if misplaced_logger_import and not has_logger:
        insert_lines.append("import { createLogger } from '@/lib/logger';")
    if misplaced_errors_import and not has_errors:
        insert_lines.append("import { ERRORS } from '@/lib/errors';")
    
    # Insert log const
    if misplaced_log_const and not has_log_const:
        # Add an empty line before log const if there are import lines to add
        if insert_lines:
            insert_lines.append('')
        insert_lines.append(misplaced_log_const)
    
    if insert_lines:
        # Find appropriate position: after all imports
        # Add after last_import_idx + 1
        for offset, new_line in enumerate(insert_lines):
            lines.insert(last_import_idx + 1 + offset, new_line)
        
        content = '\n'.join(lines)
    
    # Step 3: Also replace console.error/warn with log.error/warn (might still have some)
    content = re.sub(r"console\.error\(", "log.error(", content)
    content = re.sub(r"console\.warn\(", "log.warn(", content)
    
    # Step 4: Replace hardcoded error messages with ERRORS constants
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
        "errorResponse('خطا در دریافت تماس', 500)": "errorResponse(ERRORS.CONTACT_LOG_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی تماس', 500)": "errorResponse(ERRORS.CONTACT_LOG_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف تماس', 500)": "errorResponse(ERRORS.CONTACT_LOG_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت قرارداد', 500)": "errorResponse(ERRORS.CONTRACT_GET_ERROR, 500)",
        "errorResponse('خطا در دریافت پیگیری', 500)": "errorResponse(ERRORS.FOLLOWUP_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی پیگیری', 500)": "errorResponse(ERRORS.FOLLOWUP_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف پیگیری', 500)": "errorResponse(ERRORS.FOLLOWUP_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت ملک', 500)": "errorResponse(ERRORS.PROPERTY_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی ملک', 500)": "errorResponse(ERRORS.PROPERTY_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف ملک', 500)": "errorResponse(ERRORS.PROPERTY_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت مشتری', 500)": "errorResponse(ERRORS.CUSTOMER_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی مشتری', 500)": "errorResponse(ERRORS.CUSTOMER_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف مشتری', 500)": "errorResponse(ERRORS.CUSTOMER_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت نیاز', 500)": "errorResponse(ERRORS.REQUIREMENT_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی نیاز', 500)": "errorResponse(ERRORS.REQUIREMENT_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف نیاز', 500)": "errorResponse(ERRORS.REQUIREMENT_DELETE_ERROR, 500)",
        "errorResponse('خطا در دریافت کاربر', 500)": "errorResponse(ERRORS.USER_GET_ERROR, 500)",
        "errorResponse('خطا در به‌روزرسانی کاربر', 500)": "errorResponse(ERRORS.USER_UPDATE_ERROR, 500)",
        "errorResponse('خطا در حذف کاربر', 500)": "errorResponse(ERRORS.USER_DELETE_ERROR, 500)",
    }
    
    for old, new in replacements.items():
        content = content.replace(old, new)
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    
    return True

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
        fix_file(filepath)
        changed += 1
        print(f"✅ Fixed: {rel_path}")
    else:
        print(f"❌ Not found: {filepath}")

print(f"\nTotal files fixed: {changed}")
