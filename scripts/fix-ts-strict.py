#!/usr/bin/env python3
"""Fix TypeScript strict build errors in reports.tsx:
- Replace chartData.X.map( with (chartData.X ?? []).map(
- Replace chartData.X.filter( with (chartData.X ?? []).filter(
"""
import re

filepath = '/home/z/my-project/src/components/crm/reports.tsx'

with open(filepath, 'r') as f:
    content = f.read()

# Pattern: chartData.SOMETHING.map( or .filter( or .forEach( where SOMETHING doesn't have ?.
# Replace: (chartData.SOMETHING ?? []).map(
pattern = r'chartData\.(\w+)\.(map|filter|forEach)\('
replacement = r'(chartData.\1 ?? []).\2('

# Only apply if not already fixed (no ?? already present)
# First pass: fix ones without ?.
new_content = re.sub(pattern, replacement, content)

with open(filepath, 'w') as f:
    f.write(new_content)

print("Fixed TypeScript strict build errors in reports.tsx")
