#!/usr/bin/env python3
"""Fix all TypeScript strict build errors in reports.tsx:
- Replace chartData.X.slice( with (chartData.X ?? []).slice(
- Replace chartData.X.reduce( with (chartData.X ?? []).reduce(
- Replace chartData.X.find( with (chartData.X ?? []).find(
- Replace chartData.X.some( with (chartData.X ?? []).some(
- Replace chartData.X.every( with (chartData.X ?? []).every(
- Replace chartData.X.length with (chartData.X ?? []).length (where not already ?? 0)
"""
import re

filepath = '/home/z/my-project/src/components/crm/reports.tsx'

with open(filepath, 'r') as f:
    content = f.read()

# Pattern: chartData.SOMETHING.method( where method is slice, reduce, find, some, every, sort, flatMap
methods = ['slice', 'reduce', 'find', 'some', 'every', 'sort', 'flatMap', 'includes', 'indexOf', 'join']
for method in methods:
    pattern = f'chartData\\.(\w+)\\.{method}\\('
    replacement = f'(chartData.\\1 ?? []).{method}('
    content = re.sub(pattern, replacement, content)

with open(filepath, 'w') as f:
    f.write(content)

print("Fixed TypeScript strict build errors in reports.tsx (additional methods)")
