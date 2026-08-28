#!/usr/bin/env python3
"""
Phase 10: Replace useState<any> with proper types from crm-core.ts

This script performs systematic replacements of useState<any> and useState<any[]>
across CRM component files with properly typed alternatives.
"""

import re
import os

# Mapping: (filename, old_pattern) → new_pattern
# We'll do targeted replacements per file

REPLACEMENTS = {
    # ── customers.tsx ──
    'src/components/crm/customers.tsx': [
        ('useState<any[]>([])', 'useState<Customer[]>([])'),
        ('useState<any>({})', 'useState<CustomerFilters>({})'),
    ],
    # ── customer-profile.tsx ──
    'src/components/crm/customer-profile.tsx': [
        ('useState<any>(null)', 'useState<Customer | null>(null)'),
        ('useState<any[]>([])', None),  # Context-dependent, handle manually
    ],
    # ── requirements.tsx ──
    'src/components/crm/requirements.tsx': [
        ('const [requirements, setRequirements] = useState<any[]>([])', 'const [requirements, setRequirements] = useState<CustomerRequirement[]>([])'),
        ('const [filters, setFilters] = useState<any>({})', 'const [filters, setFilters] = useState<RequirementFilters>({})'),
        ('const [selectedReq, setSelectedReq] = useState<any>(null)', 'const [selectedReq, setSelectedReq] = useState<CustomerRequirement | null>(null)'),
        ('const [editReq, setEditReq] = useState<any>(null)', 'const [editReq, setEditReq] = useState<CustomerRequirement | null>(null)'),
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
        ('const [neighborhoods, setNeighborhoods] = useState<any[]>([])', 'const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([])'),
    ],
    # ── contracts.tsx ──
    'src/components/crm/contracts.tsx': [
        ('const [contracts, setContracts] = useState<any[]>([])', 'const [contracts, setContracts] = useState<RentalContract[]>([])'),
        ('const [filters, setFilters] = useState<any>({})', 'const [filters, setFilters] = useState<ContractFilters>({})'),
        ('const [contractDetail, setContractDetail] = useState<any>(null)', 'const [contractDetail, setContractDetail] = useState<RentalContract | null>(null)'),
        ('const [editContract, setEditContract] = useState<any>(null)', 'const [editContract, setEditContract] = useState<RentalContract | null>(null)'),
        ('const [properties, setProperties] = useState<any[]>([])', 'const [properties, setProperties] = useState<Property[]>([])'),
        ('const [consultants, setConsultants] = useState<any[]>([])', 'const [consultants, setConsultants] = useState<User[]>([])'),
    ],
    # ── regions.tsx ──
    'src/components/crm/regions.tsx': [
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
    ],
    # ── property-matches.tsx ──
    'src/components/crm/property-matches.tsx': [
        ('const [requirements, setRequirements] = useState<any[]>([])', 'const [requirements, setRequirements] = useState<CustomerRequirement[]>([])'),
        ('const [matches, setMatches] = useState<any[]>([])', 'const [matches, setMatches] = useState<PropertyMatch[]>([])'),
        ('const [customerSearchResults, setCustomerSearchResults] = useState<any[]>([])', 'const [customerSearchResults, setCustomerSearchResults] = useState<Customer[]>([])'),
        ('const [selectedCustomer, setSelectedCustomer] = useState<any>(null)', 'const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)'),
        ('const [customerRequirements, setCustomerRequirements] = useState<any[]>([])', 'const [customerRequirements, setCustomerRequirements] = useState<CustomerRequirement[]>([])'),
    ],
    # ── followups.tsx ──
    'src/components/crm/followups.tsx': [
        ('const [followups, setFollowups] = useState<any[]>([])', 'const [followups, setFollowups] = useState<FollowUp[]>([])'),
        ('const [editFollowup, setEditFollowup] = useState<any>(null)', 'const [editFollowup, setEditFollowup] = useState<FollowUp | null>(null)'),
    ],
    # ── property-detail.tsx ──
    'src/components/crm/property-detail.tsx': [
        ('const [property, setProperty] = useState<any>(null)', 'const [property, setProperty] = useState<Property | null>(null)'),
        ('const [contactLogs, setContactLogs] = useState<any[]>([])', 'const [contactLogs, setContactLogs] = useState<ContactLog[]>([])'),
        ('const [contracts, setContracts] = useState<any[]>([])', 'const [contracts, setContracts] = useState<RentalContract[]>([])'),
        ('const [statusHistory, setStatusHistory] = useState<any[]>([])', 'const [statusHistory, setStatusHistory] = useState<PropertyStatusHistory[]>([])'),
        ('const [matches, setMatches] = useState<any[]>([])', 'const [matches, setMatches] = useState<PropertyMatch[]>([])'),
    ],
    # ── rental-properties.tsx ──
    'src/components/crm/rental-properties.tsx': [
        ('const [properties, setProperties] = useState<any[]>([])', 'const [properties, setProperties] = useState<Property[]>([])'),
        ('const [filters, setFilters] = useState<any>({})', 'const [filters, setFilters] = useState<PropertyFilters>({})'),
        ('const [editProperty, setEditProperty] = useState<any>(null)', 'const [editProperty, setEditProperty] = useState<Property | null>(null)'),
        ('const [deleteProperty, setDeleteProperty] = useState<any>(null)', 'const [deleteProperty, setDeleteProperty] = useState<Property | null>(null)'),
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
        ('const [neighborhoods, setNeighborhoods] = useState<any[]>([])', 'const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([])'),
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
    ],
    # ── sale-properties.tsx ──
    'src/components/crm/sale-properties.tsx': [
        ('const [properties, setProperties] = useState<any[]>([])', 'const [properties, setProperties] = useState<Property[]>([])'),
        ('const [filters, setFilters] = useState<any>({})', 'const [filters, setFilters] = useState<PropertyFilters>({})'),
        ('const [editProperty, setEditProperty] = useState<any>(null)', 'const [editProperty, setEditProperty] = useState<Property | null>(null)'),
        ('const [deleteProperty, setDeleteProperty] = useState<any>(null)', 'const [deleteProperty, setDeleteProperty] = useState<Property | null>(null)'),
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
        ('const [neighborhoods, setNeighborhoods] = useState<any[]>([])', 'const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([])'),
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
    ],
    # ── group-actions.tsx ──
    'src/components/crm/group-actions.tsx': [
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
    ],
    # ── reports.tsx ──
    'src/components/crm/reports.tsx': [
        ('const [data, setData] = useState<any[]>([])', 'const [data, setData] = useState<Record<string, unknown>[]>([])'),
        ('const [dashboardData, setDashboardData] = useState<any>(null)', 'const [dashboardData, setDashboardData] = useState<Record<string, unknown> | null>(null)'),
    ],
    # ── settings.tsx ──
    'src/components/crm/settings.tsx': [
        ('const [form, setForm] = useState<any>({', 'const [form, setForm] = useState<SettingsFormData>({'),
    ],
    # ── contract-deadlines.tsx ──
    'src/components/crm/contract-deadlines.tsx': [
        ('const [data, setData] = useState<any[]>([])', 'const [data, setData] = useState<RentalContract[]>([])'),
        ('const [allContracts, setAllContracts] = useState<any[]>([])', 'const [allContracts, setAllContracts] = useState<RentalContract[]>([])'),
    ],
    # ── users.tsx ──
    'src/components/crm/users.tsx': [
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
        ('const [editUser, setEditUser] = useState<any>(null)', 'const [editUser, setEditUser] = useState<User | null>(null)'),
    ],
    # ── dashboard.tsx ──
    'src/components/crm/dashboard.tsx': [
        ('const [stats, setStats] = useState<any>(null)', 'const [stats, setStats] = useState<DashboardStats | null>(null)'),
        ('const [lists, setLists] = useState<any>(null)', 'const [lists, setLists] = useState<DashboardLists | null>(null)'),
    ],
    # ── audit-logs.tsx ──
    'src/components/crm/audit-logs.tsx': [
        ('const [logs, setLogs] = useState<any[]>([])', 'const [logs, setLogs] = useState<AuditLog[]>([])'),
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
    ],
    # ── archive.tsx ──
    'src/components/crm/archive.tsx': [
        ('const [items, setItems] = useState<any[]>([])', 'const [items, setItems] = useState<Record<string, unknown>[]>([])'),
    ],
    # ── smart-search.tsx ──
    'src/components/crm/smart-search.tsx': [
        ('const [chips, setChips] = useState<any[]>([])', 'const [chips, setChips] = useState<SearchChip[]>([])'),
    ],
    # ── Forms ──
    'src/components/crm/forms/sale-property-form.tsx': [
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
        ('const [neighborhoods, setNeighborhoods] = useState<any[]>([])', 'const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([])'),
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
        ('const [landlordResults, setLandlordResults] = useState<any[]>([])', 'const [landlordResults, setLandlordResults] = useState<Customer[]>([])'),
    ],
    'src/components/crm/forms/rental-property-form.tsx': [
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
        ('const [neighborhoods, setNeighborhoods] = useState<any[]>([])', 'const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([])'),
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
        ('const [customers, setCustomers] = useState<any[]>([])', 'const [customers, setCustomers] = useState<Customer[]>([])'),
    ],
    'src/components/crm/forms/customer-form.tsx': [
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
        ('const [phoneWarning, setPhoneWarning] = useState<any>(null)', 'const [phoneWarning, setPhoneWarning] = useState<string | null>(null)'),
    ],
    'src/components/crm/forms/requirement-form.tsx': [
        ('const [regions, setRegions] = useState<any[]>([])', 'const [regions, setRegions] = useState<Region[]>([])'),
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
        ('const [customerResults, setCustomerResults] = useState<any[]>([])', 'const [customerResults, setCustomerResults] = useState<Customer[]>([])'),
    ],
    'src/components/crm/forms/contact-log-form.tsx': [
        ('const [customerResults, setCustomerResults] = useState<any[]>([])', 'const [customerResults, setCustomerResults] = useState<Customer[]>([])'),
    ],
    'src/components/crm/forms/followup-form.tsx': [
        ('const [customerResults, setCustomerResults] = useState<any[]>([])', 'const [customerResults, setCustomerResults] = useState<Customer[]>([])'),
        ('const [contractResults, setContractResults] = useState<any[]>([])', 'const [contractResults, setContractResults] = useState<RentalContract[]>([])'),
    ],
    'src/components/crm/forms/contract-form.tsx': [
        ('const [users, setUsers] = useState<any[]>([])', 'const [users, setUsers] = useState<User[]>([])'),
        ('const [properties, setProperties] = useState<any[]>([])', 'const [properties, setProperties] = useState<Property[]>([])'),
        ('const [tenantResults, setTenantResults] = useState<any[]>([])', 'const [tenantResults, setTenantResults] = useState<Customer[]>([])'),
        ('const [requirementResults, setRequirementResults] = useState<any[]>([])', 'const [requirementResults, setRequirementResults] = useState<CustomerRequirement[]>([])'),
        ('const [selectedProperty, setSelectedProperty] = useState<any>(null)', 'const [selectedProperty, setSelectedProperty] = useState<Property | null>(null)'),
    ],
}

# Types that need to be imported per file
TYPE_IMPORTS = {
    'Customer': 'crm-core',
    'CustomerRequirement': 'crm-core',
    'RentalContract': 'crm-core',
    'Property': 'crm-core',
    'PropertyMatch': 'crm-core',
    'PropertyStatusHistory': 'crm-core',
    'ContactLog': 'crm-core',
    'FollowUp': 'crm-core',
    'User': 'crm-core',
    'Region': 'crm-core',
    'Neighborhood': 'crm-core',
    'AuditLog': 'crm-core',
    'SearchChip': 'crm-core',
    'SettingsFormData': 'crm-core',
    'DashboardStats': 'crm-core',
    'DashboardLists': 'crm-core',
    'PropertyFilters': 'crm-core',
    'CustomerFilters': 'crm-core',
    'ContractFilters': 'crm-core',
    'RequirementFilters': 'crm-core',
    'FollowUpFilters': 'crm-core',
}


def find_used_types(content: str) -> set:
    """Find which crm-core types are referenced in the content."""
    used = set()
    for type_name in TYPE_IMPORTS:
        # Check for type usage (as type annotation, not just substring)
        patterns = [
            f'{type_name}[]',  # Array type
            f'{type_name} |',  # Union type
            f'| {type_name}',  # Union type
            f'<{type_name}',   # Generic type
            f': {type_name}',  # Type annotation
            f'= {type_name}',  # Type assignment (less common)
        ]
        for pattern in patterns:
            if pattern in content:
                used.add(type_name)
                break
    return used


def add_imports(content: str, types: set) -> str:
    """Add type imports from @/types/crm-core if not already present."""
    if not types:
        return content
    
    # Check if crm-core import already exists
    if '@/types/crm-core' in content:
        # Add to existing import
        import_match = re.search(r"import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+['\"]@/types/crm-core['\"]", content)
        if import_match:
            existing_types = {t.strip() for t in import_match.group(1).split(',')}
            new_types = types - existing_types
            if new_types:
                all_types = sorted(existing_types | new_types)
                old_import = import_match.group(0)
                new_import = f"import type {{ {', '.join(all_types)} }} from '@/types/crm-core'"
                content = content.replace(old_import, new_import)
            return content
    
    # Find the last import line to add after
    import_lines = []
    other_lines = []
    in_imports = True
    
    lines = content.split('\n')
    last_import_idx = -1
    for i, line in enumerate(lines):
        if line.startswith('import ') or line.startswith('import{'):
            last_import_idx = i
        elif last_import_idx >= 0 and not line.strip().startswith('from') and not line.strip().startswith('}'):
            break
    
    type_list = sorted(types)
    import_line = f"import type {{ {', '.join(type_list)} }} from '@/types/crm-core';"
    
    if last_import_idx >= 0:
        lines.insert(last_import_idx + 1, import_line)
    else:
        lines.insert(0, import_line)
    
    return '\n'.join(lines)


def process_file(filepath: str, replacements: list) -> int:
    """Process a single file with the given replacements."""
    full_path = os.path.join('/home/z/my-project', filepath)
    
    with open(full_path, 'r') as f:
        content = f.read()
    
    original_content = content
    modified = 0
    
    for old, new in replacements:
        if new is None:
            continue  # Skip manual-only replacements
        if old in content:
            content = content.replace(old, new, 1)  # Replace first occurrence only
            modified += 1
            print(f"  ✅ {filepath}: {old[:60]}... → {new[:60]}...")
    
    if modified > 0:
        # Find used types and add imports
        used_types = find_used_types(content)
        # Only add types that weren't in the original
        original_types = find_used_types(original_content)
        new_types = used_types - original_types
        
        if new_types:
            content = add_imports(content, new_types)
        
        with open(full_path, 'w') as f:
            f.write(content)
    
    return modified


if __name__ == '__main__':
    total = 0
    for filepath, replacements in REPLACEMENTS.items():
        full_path = os.path.join('/home/z/my-project', filepath)
        if not os.path.exists(full_path):
            print(f"  ⚠️  Skipping {filepath}: file not found")
            continue
        count = process_file(filepath, replacements)
        total += count
    
    print(f"\n✅ Total: {total} useState<any> replacements made")
