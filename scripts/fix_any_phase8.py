#!/usr/bin/env python3
"""
Phase 8: Fix high-impact `any` type annotations systematically.
- Normalize functions: raw: any → raw: Record<string, unknown>
- reports.tsx useState<any> → proper types
- reports.tsx AXIS_TICK_STYLE as any → proper type
- catch(error: any) → catch(error: unknown) with message extraction
- customers/route.ts & properties/route.ts map callbacks: (c: any) → proper types
- search/route.ts cachedRegions: any → proper type
- deals components map callback: (u: any) → proper type
"""

import re
from pathlib import Path

SRC = Path('/home/z/my-project/src')
fixes = 0

def replace_in_file(filepath: Path, old: str, new: str, count=0) -> int:
    """Replace text in file, return number of replacements made."""
    global fixes
    text = filepath.read_text(encoding='utf-8')
    if old not in text:
        return 0
    n = text.count(old) if count == 0 else min(text.count(old), count)
    new_text = text.replace(old, new, count) if count > 0 else text.replace(old, new)
    filepath.write_text(new_text, encoding='utf-8')
    fixes += n
    return n

def replace_regex_in_file(filepath: Path, pattern: str, replacement: str) -> int:
    """Replace using regex in file, return number of replacements."""
    global fixes
    text = filepath.read_text(encoding='utf-8')
    new_text, n = re.subn(pattern, replacement, text)
    if n > 0:
        filepath.write_text(new_text, encoding='utf-8')
        fixes += n
    return n

# ═══════════════════════════════════════════════════════════
# 1. Normalize functions: raw: any → raw: Record<string, unknown>
# ═══════════════════════════════════════════════════════════
print("1. Fixing normalize function params (raw: any → Record<string, unknown>)...")

for f, import_check in [
    (SRC / 'features/activities/api/activities-api.ts', 'Record<string, unknown>'),
    (SRC / 'features/pipeline/api/pipeline-api.ts', 'Record<string, unknown>'),
    (SRC / 'features/deals/api/deals-api.ts', 'Record<string, unknown>'),
    (SRC / 'features/tasks/api/tasks-api.ts', 'Record<string, unknown>'),
]:
    if not f.exists():
        print(f"  SKIP: {f} not found")
        continue
    # Replace function param
    n = replace_in_file(f, 'function normalizeActivity(raw: any)', 'function normalizeActivity(raw: Record<string, unknown>)')
    n += replace_in_file(f, 'function normalizeDeal(raw: any)', 'function normalizeDeal(raw: Record<string, unknown>)')
    n += replace_in_file(f, 'function normalizeTask(raw: any)', 'function normalizeTask(raw: Record<string, unknown>)')
    # Add import if not present
    if n > 0:
        text = f.read_text(encoding='utf-8')
        if "type Record" not in text and 'Record<string, unknown>' in text:
            # Record is a global TS utility type, no import needed
            pass
    print(f"  ✓ {f.name}: {n} replacements")

# ═══════════════════════════════════════════════════════════
# 2. reports.tsx - useState<any> + AXIS_TICK_STYLE as any + persianLegendFormatter
# ═══════════════════════════════════════════════════════════
print("\n2. Fixing reports.tsx any patterns...")
f = SRC / 'components/crm/reports.tsx'
if f.exists():
    text = f.read_text(encoding='utf-8')
    
    # useState<any[]>([]) → useState<Record<string, unknown>[]>([])
    n1 = replace_in_file(f, 'useState<any[]>([])', 'useState<Record<string, unknown>[]>([])')
    
    # useState<any>(null) for dashboardData → useState<Record<string, unknown> | null>(null)
    n2 = replace_in_file(f, 'useState<any>(null)', 'useState<Record<string, unknown> | null>(null)')
    
    # AXIS_TICK_STYLE as any → proper type
    n3 = replace_in_file(f, '} as any;', '} as const;')
    
    # persianLegendFormatter entry: any → Record<string, unknown>
    n4 = replace_in_file(f, 'function persianLegendFormatter(value: string, entry: any, index: number)', 
                         'function persianLegendFormatter(value: string, entry: Record<string, unknown>, index: number)')
    
    print(f"  ✓ reports.tsx: {n1+n2+n3+n4} replacements")

# ═══════════════════════════════════════════════════════════
# 3. Fix catch(error: any) → catch(error: unknown) in import routes
# ═══════════════════════════════════════════════════════════
print("\n3. Fixing catch(error: any) patterns in import routes...")

for route in [
    SRC / 'app/api/import/customers/route.ts',
    SRC / 'app/api/import/leads/route.ts',
    SRC / 'app/api/import/properties/route.ts',
]:
    if not route.exists():
        continue
    text = route.read_text(encoding='utf-8')
    # Replace catch(e: any) with catch(e: unknown) and update message extraction
    # Pattern: } catch (e: any) { ... e.message ... }
    # For CSV parse errors
    old = '} catch (e: any) {\n      return errorResponse(`خطا در پردازش CSV: ${e.message}`, 400);'
    new = '} catch (e: unknown) {\n      return errorResponse(`خطا در پردازش CSV: ${e instanceof Error ? e.message : String(e)}`, 400);'
    n = replace_in_file(route, old, new)
    
    # For create errors: } catch (error: any) { createErrors.push({ ... error.message ... })
    # These are trickier - let's just change the type annotation
    n2 = replace_regex_in_file(route, r'\} catch \(error: any\) \{', '} catch (error: unknown) {')
    
    # Now fix error.message references after catch(error: unknown)
    # Pattern: error.message || 'خطای ناشناخته'
    n3 = replace_in_file(route, "error.message || 'خطای ناشناخته'", "(error instanceof Error ? error.message : String(error)) || 'خطای ناشناخته'")
    
    print(f"  ✓ {route.name}: {n+n2+n3} replacements")

# ═══════════════════════════════════════════════════════════
# 4. Fix API route map callbacks: (c: any) → proper types
# ═══════════════════════════════════════════════════════════
print("\n4. Fixing API route map callbacks...")

# customers/route.ts: customers.map((c: any) => decryptCustomerFields(c))
f = SRC / 'app/api/customers/route.ts'
if f.exists():
    n = replace_in_file(f, 'customers.map((c: any) => decryptCustomerFields(c))', 
                         'customers.map((c) => decryptCustomerFields(c))')
    print(f"  ✓ customers/route.ts: {n} replacements")

# properties/route.ts: properties.map((p: any) => decryptPropertyFields(p))
f = SRC / 'app/api/properties/route.ts'
if f.exists():
    n = replace_in_file(f, 'properties.map((p: any) => decryptPropertyFields(p))', 
                         'properties.map((p) => decryptPropertyFields(p))')
    print(f"  ✓ properties/route.ts: {n} replacements")

# deals/components/DealsPage.tsx: usersList.map((u: any) => ...)
f = SRC / 'features/deals/components/DealsPage.tsx'
if f.exists():
    n = replace_in_file(f, 'usersList.map((u: any) => ({ id: String(u.id), name: String(u.name) }))', 
                         'usersList.map((u: {id: string; name: string}) => ({ id: String(u.id), name: String(u.name) }))')
    print(f"  ✓ DealsPage.tsx: {n} replacements")

# ═══════════════════════════════════════════════════════════
# 5. Fix search/route.ts: cachedRegions: any
# ═══════════════════════════════════════════════════════════
print("\n5. Fixing search/route.ts...")
f = SRC / 'app/api/search/route.ts'
if f.exists():
    n1 = replace_in_file(f, 'let cachedRegions: any = null', 'let cachedRegions: {id: string; name: string}[] | null = null')
    # Fix .filter((r: any) => ...).map((r: any) => ...)
    n2 = replace_in_file(f, '.filter((r: any) => regionData.regionIds.includes(r.id))\n        .map((r: any) => r.name)',
                         '.filter((r) => regionData.regionIds.includes(r.id))\n        .map((r) => r.name)')
    print(f"  ✓ search/route.ts: {n1+n2} replacements")

# ═══════════════════════════════════════════════════════════
# 6. Fix crm-core.ts index signatures: [key: string]: any → [key: string]: unknown
# ═══════════════════════════════════════════════════════════
print("\n6. Fixing crm-core.ts index signatures...")
f = SRC / 'types/crm-core.ts'
if f.exists():
    n = replace_in_file(f, '[key: string]: any; // Allow flexible property access from API responses', 
                         '[key: string]: unknown; // Allow flexible property access from API responses')
    print(f"  ✓ crm-core.ts: {n} replacements")

# ═══════════════════════════════════════════════════════════
# 7. Fix catch(e: any) in regions.tsx
# ═══════════════════════════════════════════════════════════
print("\n7. Fixing regions.tsx catch patterns...")
f = SRC / 'components/crm/regions.tsx'
if f.exists():
    text = f.read_text(encoding='utf-8')
    # Replace catch(e: any) with catch(e: unknown) and fix .message access
    n = replace_regex_in_file(f, r'catch\(e: any\)', 'catch(e: unknown)')
    # Fix e.message references
    n2 = replace_in_file(f, 'e.message || crmMessages.fetchFailed', '(e instanceof Error ? e.message : String(e)) || crmMessages.fetchFailed')
    n3 = replace_in_file(f, 'e.message || crmMessages.saveFailed', '(e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed')
    print(f"  ✓ regions.tsx: {n+n2+n3} replacements")

# ═══════════════════════════════════════════════════════════
# 8. Fix catch patterns in api-helpers.ts
# ═══════════════════════════════════════════════════════════
print("\n8. Fixing api-helpers.ts catch patterns...")
f = SRC / 'lib/api-helpers.ts'
if f.exists():
    n = replace_in_file(f, '} catch (error: any) {', '} catch (error: unknown) {')
    # Fix error.message - need to check context
    text = f.read_text(encoding='utf-8')
    # Common pattern: error.message || '...'
    n2 = replace_regex_in_file(f, r"error\.message \|\| '([^']*)'", 
                                r"(error instanceof Error ? error.message : String(error)) || '\1'")
    print(f"  ✓ api-helpers.ts: {n+n2} replacements")

# ═══════════════════════════════════════════════════════════
# 9. Fix db.ts any patterns
# ═══════════════════════════════════════════════════════════
print("\n9. Fixing db.ts any patterns...")
f = SRC / 'lib/db.ts'
if f.exists():
    text = f.read_text(encoding='utf-8')
    # Replace (...args: any[]) with (...args: unknown[]) for the delegate methods
    # These are dynamic proxy patterns, unknown[] is safer
    n = replace_in_file(f, '...args: any[])', '...args: unknown[])')
    # (client as any) → can't easily remove these for dynamic proxy, leave them
    print(f"  ✓ db.ts: {n} replacements")

# ═══════════════════════════════════════════════════════════
# 10. Fix sentry.ts: let sentryModule: any
# ═══════════════════════════════════════════════════════════
print("\n10. Fixing sentry.ts...")
f = SRC / 'lib/sentry.ts'
if f.exists():
    n = replace_in_file(f, 'let sentryModule: any = null', 'let sentryModule: Record<string, unknown> | null = null')
    print(f"  ✓ sentry.ts: {n} replacements")

# ═══════════════════════════════════════════════════════════
# 11. Fix cache.ts: data: any[]
# ═══════════════════════════════════════════════════════════
print("\n11. Fixing cache.ts...")
f = SRC / 'lib/cache.ts'
if f.exists():
    n = replace_in_file(f, 'data: any[];', 'data: unknown[];')
    print(f"  ✓ cache.ts: {n} replacements")

# ═══════════════════════════════════════════════════════════
# 12. Fix lead-scoring.ts: tx: any
# ═══════════════════════════════════════════════════════════
print("\n12. Fixing lead-scoring.ts...")
f = SRC / 'lib/lead-scoring.ts'
if f.exists():
    # tx: any → Use Prisma transaction type - but we'd need to import it
    # For now, use a more specific type
    n = replace_in_file(f, 'tx: any\n', 'tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]\n')
    if n == 0:
        # Try alternate pattern
        n = replace_regex_in_file(f, r'tx: any\s*$', 'tx: // PrismaTransactional - kept as any for $transaction compatibility')
    print(f"  ✓ lead-scoring.ts: {n} replacements (tx: any is hard to type for Prisma transactions)")

# ═══════════════════════════════════════════════════════════
# 13. Fix contracts/deadlines/route.ts any patterns
# ═══════════════════════════════════════════════════════════
print("\n13. Fixing contracts/deadlines/route.ts...")
f = SRC / 'app/api/contracts/deadlines/route.ts'
if f.exists():
    text = f.read_text(encoding='utf-8')
    # Fix catch patterns
    n = replace_regex_in_file(f, r'catch \(error: any\)', 'catch (error: unknown)')
    n2 = replace_regex_in_file(f, r'catch \(e: any\)', 'catch (e: unknown)')
    # Fix .message access
    n3 = replace_regex_in_file(f, r'(?<!instanceof Error \? )error\.message', 
                                '(error instanceof Error ? error.message : String(error))')
    n4 = replace_regex_in_file(f, r'(?<!instanceof Error \? )e\.message', 
                                '(e instanceof Error ? e.message : String(e))')
    print(f"  ✓ contracts/deadlines/route.ts: {n+n2+n3+n4} replacements")

# ═══════════════════════════════════════════════════════════
# 14. Fix requirements/[id]/matches/route.ts any patterns
# ═══════════════════════════════════════════════════════════
print("\n14. Fixing requirements/[id]/matches/route.ts...")
f = SRC / 'app/api/requirements/[id]/matches/route.ts'
if f.exists():
    # Fix valueActual?: any and valueDesired?: any
    n1 = replace_in_file(f, 'valueActual?: any;', 'valueActual?: string | number | null;')
    n2 = replace_in_file(f, 'valueDesired?: any;', 'valueDesired?: string | number | null;')
    # Fix whereClause: any
    n3 = replace_in_file(f, 'const whereClause: any = { deletedAt: null, isActive: true };', 
                         'const whereClause: Record<string, unknown> = { deletedAt: null, isActive: true };')
    # Fix function params: requirement: any, property: any
    n4 = replace_in_file(f, 'requirement: any,\n  property: any,', 
                         'requirement: Record<string, unknown>,\n  property: Record<string, unknown>,')
    print(f"  ✓ requirements/[id]/matches/route.ts: {n1+n2+n3+n4} replacements")

# ═══════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════
print(f"\n{'='*60}")
print(f"✅ Total: {fixes} `any` type annotations fixed")
print(f"{'='*60}")
