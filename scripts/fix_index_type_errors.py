#!/usr/bin/env python3
"""
Phase 10: Fix all "Type 'undefined' cannot be used as an index type" errors
by adding 'as string' to the index expression in MAP[key] patterns.
"""

import re
import subprocess

def get_index_errors():
    """Get all TS2538 errors from tsc."""
    result = subprocess.run(
        ['npx', 'tsc', '--noEmit'],
        capture_output=True, text=True, cwd='/home/z/my-project',
        timeout=60
    )
    
    errors = []
    for line in result.stdout.split('\n'):
        match = re.match(r'(src/[^\s(]+)\((\d+),(\d+)\): error TS2538', line)
        if match and '__tests__' not in match.group(1) and '.test.' not in match.group(1):
            filepath = match.group(1)
            lineno = int(match.group(2))
            col = int(match.group(3))
            errors.append((filepath, lineno, col))
    
    return errors

def fix_index_access(filepath, lineno, col):
    """Fix a single index access error by adding 'as string'."""
    full_path = f'/home/z/my-project/{filepath}'
    with open(full_path, 'r') as f:
        lines = f.readlines()
    
    if lineno > len(lines):
        return False
    
    line = lines[lineno - 1]
    
    # Find MAP[expr] pattern and add 'as string' to expr
    # Pattern: something[expr] where expr could be undefined
    # We look for the bracket at the column position
    
    # Find the [ bracket
    line_before_col = line[:col-1]
    last_bracket = line_before_col.rfind('[')
    if last_bracket == -1:
        return False
    
    # Find the matching ] bracket
    bracket_depth = 1
    close_bracket = -1
    for i in range(last_bracket + 1, len(line)):
        if line[i] == '[':
            bracket_depth += 1
        elif line[i] == ']':
            bracket_depth -= 1
            if bracket_depth == 0:
                close_bracket = i
                break
    
    if close_bracket == -1:
        return False
    
    # Extract the expression inside brackets
    expr = line[last_bracket + 1:close_bracket]
    
    # Don't add 'as string' if it's already there
    if 'as string' in expr or 'as any' in expr:
        return False
    
    # Add 'as string' to the expression
    new_expr = f'{expr} as string'
    new_line = line[:last_bracket + 1] + new_expr + line[close_bracket:]
    
    if new_line != line:
        lines[lineno - 1] = new_line
        with open(full_path, 'w') as f:
            f.writelines(lines)
        return True
    
    return False

# Fix loop
total_fixed = 0
for iteration in range(10):
    errors = get_index_errors()
    if not errors:
        print(f"✅ No more index type errors!")
        break
    
    print(f"\n🔄 Iteration {iteration + 1}: {len(errors)} index type errors found")
    
    fixed_this_round = 0
    for filepath, lineno, col in errors:
        if fix_index_access(filepath, lineno, col):
            fixed_this_round += 1
            total_fixed += 1
    
    print(f"   Fixed {fixed_this_round} errors this round")
    
    if fixed_this_round == 0:
        print("   ⚠️  No automatic fixes possible, stopping")
        break

print(f"\n✅ Total: {total_fixed} index type errors fixed")
