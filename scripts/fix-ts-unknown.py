#!/usr/bin/env python3
"""Fix TypeScript 'unknown' type errors in CRM components.
1. useShallow(s => ...) -> useShallow((s: CRMStore) => ...)
2. handleApiResponse without type -> add type annotation or cast
"""
import os, re

CRM_DIR = "/home/z/my-project/src/components/crm"

# Files that need useShallow type fix
USESHALLOW_FILES = [
    "crm-app.tsx", "customers.tsx", "sale-properties.tsx",
    "rental-properties.tsx", "contracts.tsx", "requirements.tsx",
]

for fname in USESHALLOW_FILES:
    fpath = os.path.join(CRM_DIR, fname)
    if not os.path.exists(fpath):
        print(f"SKIP: {fpath} not found")
        continue
    content = open(fpath).read()
    # Fix: useShallow(s => ...) -> useShallow((s: any) => ...)
    # Use 'any' instead of CRMStore to avoid needing to import the type
    content = content.replace("useShallow(s =>", "useShallow((s: any) =>")
    # Also fix (s: any) in multi-line patterns where s appears on same line
    # Pattern: s => ({ ...s.selectedItems, ... })
    # This should now work since s is typed as any
    
    open(fpath, "w").write(content)
    print(f"FIXED useShallow: {fname}")

# Fix handleApiResponse unknown type issues
# Pattern: const data = await handleApiResponse(await apiGet(...));
# -> const data = await handleApiResponse<any>(await apiGet(...));
# Pattern: const data: any = ...
# Pattern: .then(r => handleApiResponse(r)).then(setRegions)
# -> .then(r => handleApiResponse<any>(r)).then(setRegions as any)

ALL_CRM_FILES = [f for f in os.listdir(CRM_DIR) if f.endswith(".tsx")]
FORMS_DIR = os.path.join(CRM_DIR, "forms")
ALL_FORM_FILES = [f for f in os.listdir(FORMS_DIR) if f.endswith(".tsx")] if os.path.isdir(FORMS_DIR) else []

def fix_unknown_types(fpath):
    content = open(fpath).read()
    original = content
    
    # Fix: const data = await handleApiResponse(await apiGet(...)
    # -> const data: any = await handleApiResponse(await apiGet(...)
    content = re.sub(
        r'const (\w+) = await handleApiResponse\(',
        r'const \1: any = await handleApiResponse(',
        content
    )
    
    # Fix: .then(r => handleApiResponse(r)).then(setXxx)
    # -> .then(r => handleApiResponse<any>(r)).then(setXxx as any)
    content = re.sub(
        r'\.then\(r => handleApiResponse\(r\)\)\.then\((\w+)\)',
        r'.then(r => handleApiResponse<any>(r)).then(\1 as any)',
        content
    )
    
    # Fix: .then(handleApiResponse).then(setXxx)
    # -> .then(r => handleApiResponse<any>(r)).then(setXxx as any)
    content = re.sub(
        r'\.then\(handleApiResponse\)\.then\((\w+)\)',
        r'.then(r => handleApiResponse<any>(r)).then(\1 as any)',
        content
    )
    
    # Fix: const data = handleApiResponse(await apiGet(...))
    # (non-async context, unlikely but safe to fix)
    # -> const data: any = handleApiResponse(await apiGet(...))
    
    # Fix: destructured unknown from apiGet results
    # Pattern: const { xxx, yyy } = await handleApiResponse(await apiGet(...))
    # -> const { xxx, yyy }: any = await handleApiResponse(await apiGet(...))
    content = re.sub(
        r'const \{([^}]+)\} = await handleApiResponse\(',
        r'const {\1}: any = await handleApiResponse(',
        content
    )
    
    # Fix: const [xxxData, yyyData] = await Promise.all([...handleApiResponse()])
    # -> const [xxxData, yyyData]: any[] = ...
    # Actually, simpler: just annotate each destructured var
    # Pattern: const xxxData = await handleApiResponse(...)
    # Already handled above
    
    # Fix: .then(d => handleApiResponse(d))  
    # -> .then(d => handleApiResponse<any>(d))
    content = re.sub(
        r'\.then\(d => handleApiResponse\(d\)\)',
        r'.then(d => handleApiResponse<any>(d))',
        content
    )
    
    if content != original:
        open(fpath, "w").write(content)
        return True
    return False

for fname in ALL_CRM_FILES:
    fpath = os.path.join(CRM_DIR, fname)
    if fix_unknown_types(fpath):
        print(f"FIXED unknown types: {fname}")

for fname in ALL_FORM_FILES:
    fpath = os.path.join(FORMS_DIR, fname)
    if fix_unknown_types(fpath):
        print(f"FIXED unknown types: forms/{fname}")

print("\nDone!")
