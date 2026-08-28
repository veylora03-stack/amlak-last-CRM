#!/usr/bin/env python3
"""
Phase 6 Architecture: Replace all console.error/warn in backend API routes with structured logger.
Also integrate ERRORS dictionary for consistent error messages.
Also integrate cache.ts for settings, regions, and dashboard.
"""

import os, re, sys

BASE = '/home/z/my-project/src'

# ── Map of route file → logger module name ──
ROUTE_LOGGER_MAP = {
    'app/api/regions/route.ts': 'Regions',
    'app/api/settings/route.ts': 'Settings',
    'app/api/search/route.ts': 'Search',
    'app/api/notifications/route.ts': 'Notifications',
    'app/api/matches/[id]/route.ts': 'Match',
    'app/api/dashboard/route.ts': 'Dashboard',
    'app/api/contact-logs/[id]/route.ts': 'ContactLog',
    'app/api/contact-logs/route.ts': 'ContactLogs',
    'app/api/contracts/deadlines/route.ts': 'ContractDeadlines',
    'app/api/contracts/[id]/route.ts': 'Contract',
    'app/api/contracts/route.ts': 'Contracts',
    'app/api/properties/[id]/status-history/route.ts': 'PropertyStatusHistory',
    'app/api/properties/[id]/route.ts': 'Property',
    'app/api/properties/route.ts': 'Properties',
    'app/api/customers/[id]/route.ts': 'Customer',
    'app/api/customers/route.ts': 'Customers',
    'app/api/requirements/[id]/matches/route.ts': 'RequirementMatches',
    'app/api/requirements/[id]/route.ts': 'Requirement',
    'app/api/requirements/route.ts': 'Requirements',
    'app/api/attachments/route.ts': 'Attachments',
    'app/api/audit-logs/route.ts': 'AuditLogs',
    'app/api/users/[id]/route.ts': 'User',
    'app/api/users/route.ts': 'Users',
    'app/api/followups/[id]/route.ts': 'Followup',
    'app/api/followups/route.ts': 'Followups',
    'app/api/excel/route.ts': 'Excel',
}

# ── Map of console.error message → ERRORS constant ──
ERROR_MAP = {
    "'Regions GET error:'": 'ERRORS.REGION_GET_ERROR',
    "'Regions POST error:'": 'ERRORS.REGION_CREATE_ERROR',
    "'Regions PUT error:'": 'ERRORS.REGION_UPDATE_ERROR',
    "'Settings GET error:'": 'ERRORS.SETTINGS_GET_ERROR',
    "'Settings PUT error:'": 'ERRORS.SETTINGS_UPDATE_ERROR',
    "'Search GET error:'": 'ERRORS.SEARCH_ERROR',
    "'Notifications GET error:'": 'ERRORS.NOTIFICATION_GET_ERROR',
    "'Notifications PUT error:'": 'ERRORS.NOTIFICATION_UPDATE_ERROR',
    "'Notifications DELETE error:'": 'ERRORS.NOTIFICATION_DELETE_ERROR',
    "'Match GET error:'": 'ERRORS.MATCH_GET_ERROR',
    "'Match PATCH error:'": 'ERRORS.MATCH_UPDATE_ERROR',
    "'Dashboard error:'": 'ERRORS.DASHBOARD_ERROR',
    "'ContactLog GET error:'": 'ERRORS.CONTACT_LOG_GET_ERROR',
    "'ContactLog PUT error:'": 'ERRORS.CONTACT_LOG_UPDATE_ERROR',
    "'ContactLog DELETE error:'": 'ERRORS.CONTACT_LOG_DELETE_ERROR',
    "'Contact logs GET error:'": 'ERRORS.CONTACT_LOG_GET_ERROR',
    "'Contact logs POST error:'": 'ERRORS.CONTACT_LOG_CREATE_ERROR',
    "'Contract deadlines GET error:'": 'ERRORS.CONTRACT_GET_ERROR',
    "'Contract GET error:'": 'ERRORS.CONTRACT_GET_ERROR',
    "'Contract PUT error:'": 'ERRORS.CONTRACT_UPDATE_ERROR',
    "'Contract DELETE error:'": 'ERRORS.CONTRACT_DELETE_ERROR',
    "'Contracts GET error:'": 'ERRORS.CONTRACT_GET_ERROR',
    "'Contracts POST error:'": 'ERRORS.CONTRACT_CREATE_ERROR',
    "'Property GET error:'": 'ERRORS.PROPERTY_GET_ERROR',
    "'Property PUT error:'": 'ERRORS.PROPERTY_UPDATE_ERROR',
    "'Property DELETE error:'": 'ERRORS.PROPERTY_DELETE_ERROR',
    "'Properties GET error:'": 'ERRORS.PROPERTY_GET_ERROR',
    "'Properties POST error:'": 'ERRORS.PROPERTY_CREATE_ERROR',
    "'Customer GET error:'": 'ERRORS.CUSTOMER_GET_ERROR',
    "'Customer PUT error:'": 'ERRORS.CUSTOMER_UPDATE_ERROR',
    "'Customer DELETE error:'": 'ERRORS.CUSTOMER_DELETE_ERROR',
    "'Customers GET error:'": 'ERRORS.CUSTOMER_GET_ERROR',
    "'Customers POST error:'": 'ERRORS.CUSTOMER_CREATE_ERROR',
    "'Requirement matches GET error:'": 'ERRORS.REQUIREMENT_GET_ERROR',
    "'Requirement GET error:'": 'ERRORS.REQUIREMENT_GET_ERROR',
    "'Requirement PUT error:'": 'ERRORS.REQUIREMENT_UPDATE_ERROR',
    "'Requirement DELETE error:'": 'ERRORS.REQUIREMENT_DELETE_ERROR',
    "'Requirements GET error:'": 'ERRORS.REQUIREMENT_GET_ERROR',
    "'Requirements POST error:'": 'ERRORS.REQUIREMENT_CREATE_ERROR',
    "'Attachments GET error:'": 'ERRORS.CRUD_GET_ERROR(\'پیوست\')',
    "'Attachments POST error:'": 'ERRORS.CRUD_CREATE_ERROR(\'پیوست\')',
    "'Attachments DELETE error:'": 'ERRORS.CRUD_DELETE_ERROR(\'پیوست\')',
    "'Audit logs GET error:'": 'ERRORS.AUDIT_LOG_GET_ERROR',
    "'User GET error:'": 'ERRORS.USER_GET_ERROR',
    "'User PUT error:'": 'ERRORS.USER_UPDATE_ERROR',
    "'User DELETE error:'": 'ERRORS.USER_DELETE_ERROR',
    "'Users GET error:'": 'ERRORS.USER_GET_ERROR',
    "'Users POST error:'": 'ERRORS.USER_CREATE_ERROR',
    "'Followup GET error:'": 'ERRORS.FOLLOWUP_GET_ERROR',
    "'Followup PUT error:'": 'ERRORS.FOLLOWUP_UPDATE_ERROR',
    "'Followup DELETE error:'": 'ERRORS.FOLLOWUP_DELETE_ERROR',
    "'Followups GET error:'": 'ERRORS.FOLLOWUP_GET_ERROR',
    "'Followups POST error:'": 'ERRORS.FOLLOWUP_CREATE_ERROR',
    "'Excel export error:'": 'ERRORS.EXPORT_ERROR',
    "'Status history error:'": 'ERRORS.STATUS_HISTORY_ERROR',
}

# ── Specific error message replacements ──
MSG_REPLACEMENTS = {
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
    # Auth route specific
    "errorResponse('تعداد درخواست‌های ورود بیش از حد مجاز است. لطفاً ۱۵ دقیقه دیگر تلاش کنید', 429)": "errorResponse(ERRORS.AUTH_RATE_LIMITED, 429)",
    "errorResponse('ایمیل و رمز عبور الزامی است', 400)": "errorResponse(ERRORS.AUTH_EMAIL_PASSWORD_REQUIRED, 400)",
    "errorResponse('اطلاعات ورود اشتباه است', 401)": "errorResponse(ERRORS.AUTH_INVALID_CREDENTIALS, 401)",
    "errorResponse('این حساب کاربری غیرفعال شده است', 403)": "errorResponse(ERRORS.AUTH_ACCOUNT_INACTIVE, 403)",
    "errorResponse('خطا در ورود به سیستم', 500)": "errorResponse(ERRORS.CRUD_GET_ERROR('ورود'), 500)",
}

def process_file(filepath, logger_name):
    """Process a single route file to add logger + ERRORS imports and replace console.* calls."""
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original = content
    
    # ── Step 1: Add imports for createLogger and ERRORS ──
    # Check if they're already imported
    has_logger_import = "createLogger" in content and "from '@/lib/logger'" in content
    has_errors_import = "ERRORS" in content and "from '@/lib/errors'" in content
    
    # Find the last import line
    import_lines = []
    other_lines = []
    in_imports = True
    for line in content.split('\n'):
        stripped = line.strip()
        if in_imports:
            if stripped.startswith('import ') or stripped == '':
                import_lines.append(line)
            else:
                in_imports = False
                other_lines.append(line)
        else:
            other_lines.append(line)
    
    # Add logger import if not present
    if not has_logger_import:
        import_lines.append(f"import {{ createLogger }} from '@/lib/logger';")
    
    # Add ERRORS import if not present
    if not has_errors_import:
        import_lines.append(f"import {{ ERRORS }} from '@/lib/errors';")
    
    # Add logger instance creation after imports
    logger_line = f"const log = createLogger('{logger_name}');"
    if f"const log = createLogger(" not in content:
        # Insert logger declaration right after imports, before first function/export
        other_text = '\n'.join(other_lines)
        # Find first non-empty, non-comment line in other_lines
        insert_pos = 0
        for i, line in enumerate(other_lines):
            stripped = line.strip()
            if stripped and not stripped.startswith('//') and not stripped.startswith('/*'):
                insert_pos = i
                break
        other_lines.insert(insert_pos, logger_line)
    
    content = '\n'.join(import_lines) + '\n' + '\n'.join(other_lines)
    
    # ── Step 2: Replace console.error calls with log.error ──
    # Pattern: console.error('Some error:', error) → log.error('Some error:', error)
    # Pattern: console.error('Some error:', error) → log.error('Some error:', error)
    content = re.sub(
        r"console\.error\(",
        "log.error(",
        content
    )
    
    # ── Step 3: Replace console.warn calls with log.warn ──
    content = re.sub(
        r"console\.warn\(",
        "log.warn(",
        content
    )
    
    # ── Step 4: Replace error message strings with ERRORS constants ──
    for old_msg, new_msg in MSG_REPLACEMENTS.items():
        content = content.replace(old_msg, new_msg)
    
    # ── Step 5: Replace hardcoded Persian error strings that match ERRORS constants ──
    # Generic replacements for common patterns in catch blocks
    # We already handle these in MSG_REPLACEMENTS
    
    if content != original:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        return True
    return False

# ── Process all route files ──
changed_files = []
for rel_path, logger_name in ROUTE_LOGGER_MAP.items():
    filepath = os.path.join(BASE, rel_path)
    if os.path.exists(filepath):
        if process_file(filepath, logger_name):
            changed_files.append(rel_path)
            print(f"✅ Updated: {rel_path}")
        else:
            print(f"⏭️  No changes: {rel_path}")
    else:
        print(f"❌ Not found: {filepath}")

# ── Also update lib files ──
lib_files = {
    'lib/audit.ts': 'Audit',
    'lib/api-helpers.ts': 'APIHelpers',
}

for rel_path, logger_name in lib_files.items():
    filepath = os.path.join(BASE, rel_path)
    if os.path.exists(filepath):
        if process_file(filepath, logger_name):
            changed_files.append(rel_path)
            print(f"✅ Updated: {rel_path}")
        else:
            print(f"⏭️  No changes: {rel_path}")

print(f"\nTotal files changed: {len(changed_files)}")
print("Changed files:", changed_files)
