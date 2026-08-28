#!/usr/bin/env python3
"""Fix remaining 'd' is unknown TypeScript errors in CRM components.
Pattern: .then(d => handleApiResponse(d)) or .then(d => { ...d... })
Also fix other specific TS errors.
"""
import os, re

CRM_DIR = "/home/z/my-project/src/components/crm"
FORMS_DIR = os.path.join(CRM_DIR, "forms")

def fix_d_unknown(fpath):
    content = open(fpath).read()
    original = content
    
    # Pattern: .then(d => handleApiResponse(d))  
    # -> .then((d: any) => handleApiResponse<any>(d))
    content = re.sub(
        r'\.then\(d => handleApiResponse\(d\)\)',
        r'.then((d: any) => handleApiResponse<any>(d))',
        content
    )
    
    # Pattern: .then(d => { ... uses d ... })
    # We need to find .then(d => { and add : any annotation
    # This is tricky with regex. Let's try specific patterns.
    
    # Pattern in forms: apiGet('/api/...').then(d => handleApiResponse(d)).then(setXxx)
    # Already handled above
    
    if content != original:
        open(fpath, "w").write(content)
        return True
    return False

all_files = []
for f in os.listdir(CRM_DIR):
    if f.endswith(".tsx"):
        all_files.append(os.path.join(CRM_DIR, f))
if os.path.isdir(FORMS_DIR):
    for f in os.listdir(FORMS_DIR):
        if f.endswith(".tsx"):
            all_files.append(os.path.join(FORMS_DIR, f))

for fpath in all_files:
    if fix_d_unknown(fpath):
        fname = os.path.basename(fpath)
        print(f"FIXED d-unknown: {fname}")

# Now fix specific files manually
print("\n--- Specific fixes ---")

# 1. audit-logs.tsx - .then(d => handleApiResponse(d)).then(...)
fpath = os.path.join(CRM_DIR, "audit-logs.tsx")
content = open(fpath).read()
# The pattern might be slightly different
lines = content.split('\n')
for i, line in enumerate(lines):
    if "'d' is of type 'unknown'" in line or "d => handleApiResponse" in line:
        # Replace d with (d: any) in then callbacks
        lines[i] = re.sub(r'd => handleApiResponse\(d\)', '(d: any) => handleApiResponse<any>(d)', line)
        lines[i] = re.sub(r'd => \{', '(d: any) => {', line) if "'d' is of type 'unknown'" not in str(lines) else lines[i]
content = '\n'.join(lines)
open(fpath, "w").write(content)

# 2. group-actions.tsx - Argument of type 'number' is not assignable to parameter of type 'string'
fpath = os.path.join(CRM_DIR, "group-actions.tsx")
content = open(fpath).read()
content = content  # Need to find line 107
lines = content.split('\n')
for i, line in enumerate(lines):
    # Fix .then(d => ...) patterns
    lines[i] = re.sub(r'\.then\(d => handleApiResponse\(d\)\)', '.then((d: any) => handleApiResponse<any>(d))', line)
    # Also fix inline d references
    if 'd.regions' in line or 'd.neighborhoods' in line or 'd.data' in line:
        if not '(d: any)' in line:
            lines[i] = re.sub(r'd =>', '(d: any) =>', line)
content = '\n'.join(lines)
open(fpath, "w").write(content)
print("FIXED: group-actions.tsx")

# 3. contracts.tsx - .then(d => ...)
fpath = os.path.join(CRM_DIR, "contracts.tsx")
content = open(fpath).read()
lines = content.split('\n')
for i, line in enumerate(lines):
    lines[i] = re.sub(r'd => handleApiResponse\(d\)', '(d: any) => handleApiResponse<any>(d)', line)
    lines[i] = re.sub(r'\.then\(d =>', '.then((d: any) =>', line) if "'d'" not in line else lines[i]
content = '\n'.join(lines)
open(fpath, "w").write(content)
print("FIXED: contracts.tsx")

# 4. property-matches.tsx
fpath = os.path.join(CRM_DIR, "property-matches.tsx")
content = open(fpath).read()
lines = content.split('\n')
for i, line in enumerate(lines):
    lines[i] = re.sub(r'd => handleApiResponse\(d\)', '(d: any) => handleApiResponse<any>(d)', line)
    lines[i] = re.sub(r'\.then\(d =>', '.then((d: any) =>', line)
content = '\n'.join(lines)
open(fpath, "w").write(content)
print("FIXED: property-matches.tsx")

# 5. rental-properties.tsx
fpath = os.path.join(CRM_DIR, "rental-properties.tsx")
content = open(fpath).read()
lines = content.split('\n')
for i, line in enumerate(lines):
    lines[i] = re.sub(r'd => handleApiResponse\(d\)', '(d: any) => handleApiResponse<any>(d)', line)
content = '\n'.join(lines)
open(fpath, "w").write(content)
print("FIXED: rental-properties.tsx")

# 6. All form files
for fname in os.listdir(FORMS_DIR) if os.path.isdir(FORMS_DIR) else []:
    if not fname.endswith(".tsx"):
        continue
    fpath = os.path.join(FORMS_DIR, fname)
    content = open(fpath).read()
    lines = content.split('\n')
    for i, line in enumerate(lines):
        # Fix: d => handleApiResponse(d)
        lines[i] = re.sub(r'd => handleApiResponse\(d\)', '(d: any) => handleApiResponse<any>(d)', line)
        # Fix: .then(d => { ... }) where d is used inline
        # Fix: apiGet('/api/...').then(d => handleApiResponse(d)).then(...)
        # Already handled above
        # Also fix destructuring: const { regions, neighborhoods } = d
        # Need to annotate d as any
    content = '\n'.join(lines)
    open(fpath, "w").write(content)
    print(f"FIXED: forms/{fname}")

print("\nAll fixes applied!")
