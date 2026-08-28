#!/usr/bin/env python3
"""
Phase 8: Add onDelete/onUpdate cascade behavior to all Prisma @relation annotations.

Strategy:
- Optional FK (nullable) → onDelete: SetNull, onUpdate: Cascade
- Required FK + child "owned" by parent → onDelete: Cascade, onUpdate: Cascade  
- Required FK + reference data (Region, Neighborhood) → onDelete: Restrict, onUpdate: Cascade
- All → onUpdate: Cascade
"""

import re
import sys

# Define the cascade strategy for each relation
# Format: (model_name, field_name) → (onDelete, onUpdate)
# We'll use patterns to match the FK field and its nullability

CASCADE_DECISIONS = {
    # ── Customer ──
    ("Customer", "createdById"): ("SetNull", "Cascade"),     # User? optional
    ("Customer", "regionId"): ("SetNull", "Cascade"),         # Region? optional
    
    # ── Customer sub-entities (owned, cascade on customer delete) ──
    ("CustomerRole", "customerId"): ("Cascade", "Cascade"),
    ("CustomerTag", "customerId"): ("Cascade", "Cascade"),
    ("CustomerSourceRecord", "customerId"): ("Cascade", "Cascade"),
    ("DivarCustomerInfo", "customerId"): ("Cascade", "Cascade"),
    ("DivarCustomerInfo", "consultantId"): ("SetNull", "Cascade"),  # User? optional
    ("InternalCustomerInfo", "customerId"): ("Cascade", "Cascade"),
    ("InternalCustomerInfo", "consultantId"): ("SetNull", "Cascade"),  # User? optional
    
    # ── ContactLog ──
    ("ContactLog", "customerId"): ("Cascade", "Cascade"),
    ("ContactLog", "userId"): ("SetNull", "Cascade"),         # User? optional
    
    # ── FollowUp (all optional FKs) ──
    ("FollowUp", "customerId"): ("SetNull", "Cascade"),
    ("FollowUp", "contractId"): ("SetNull", "Cascade"),
    ("FollowUp", "propertyId"): ("SetNull", "Cascade"),
    ("FollowUp", "userId"): ("SetNull", "Cascade"),
    
    # ── Property ──
    ("Property", "regionId"): ("Restrict", "Cascade"),        # Region required - don't delete region with properties
    ("Property", "neighborhoodId"): ("SetNull", "Cascade"),   # Neighborhood? optional
    ("Property", "landlordId"): ("SetNull", "Cascade"),       # Customer? optional
    ("Property", "consultantId"): ("SetNull", "Cascade"),     # User? optional
    ("Property", "createdById"): ("SetNull", "Cascade"),      # User? optional
    
    # ── Property sub-entities (owned, cascade on property delete) ──
    ("RentalInfo", "propertyId"): ("Cascade", "Cascade"),
    ("SaleInfo", "propertyId"): ("Cascade", "Cascade"),
    ("PropertyStatusHistory", "propertyId"): ("Cascade", "Cascade"),
    ("PropertyStatusHistory", "changedBy"): ("SetNull", "Cascade"),  # User? optional
    
    # ── CustomerRequirement ──
    ("CustomerRequirement", "customerId"): ("Cascade", "Cascade"),
    ("CustomerRequirement", "reviewerId"): ("SetNull", "Cascade"),   # User? optional
    ("CustomerRequirement", "consultantId"): ("SetNull", "Cascade"), # User? optional
    
    # ── Requirement sub-entities (owned, cascade on requirement delete) ──
    ("RequirementRegion", "requirementId"): ("Cascade", "Cascade"),
    ("RequirementRegion", "regionId"): ("Restrict", "Cascade"),      # Region - reference data
    ("RequirementNeighborhood", "requirementId"): ("Cascade", "Cascade"),
    ("RequirementNeighborhood", "neighborhoodId"): ("Restrict", "Cascade"), # Neighborhood - reference data
    ("RequirementAmenity", "requirementId"): ("Cascade", "Cascade"),
    
    # ── PropertyMatch ──
    ("PropertyMatch", "requirementId"): ("Cascade", "Cascade"),
    ("PropertyMatch", "propertyId"): ("Cascade", "Cascade"),
    
    # ── RentalContract ──
    ("RentalContract", "propertyId"): ("Cascade", "Cascade"),
    ("RentalContract", "landlordId"): ("Cascade", "Cascade"),
    ("RentalContract", "tenantId"): ("Cascade", "Cascade"),
    ("RentalContract", "consultantId"): ("SetNull", "Cascade"),     # User? optional
    ("RentalContract", "requirementId"): ("SetNull", "Cascade"),    # CustomerRequirement? optional
    ("RentalContract", "createdById"): ("SetNull", "Cascade"),      # User? optional
    ("RentalContract", "replacementContractId"): ("SetNull", "Cascade"),  # RentalContract? optional
    
    # ── Notification ──
    ("Notification", "userId"): ("Cascade", "Cascade"),       # Owned by user
    
    # ── Attachment (all optional) ──
    ("Attachment", "customerId"): ("SetNull", "Cascade"),
    ("Attachment", "propertyId"): ("SetNull", "Cascade"),
    ("Attachment", "contractId"): ("SetNull", "Cascade"),
    ("Attachment", "contactLogId"): ("SetNull", "Cascade"),
    
    # ── AuditLog ──
    ("AuditLog", "userId"): ("Cascade", "Cascade"),           # Delete audit logs with user
    
    # ── SavedFilter ──
    ("SavedFilter", "userId"): ("Cascade", "Cascade"),        # Owned by user
    
    # ── Neighborhood ──
    ("Neighborhood", "regionId"): ("Cascade", "Cascade"),     # Delete neighborhoods with region
    
    # ── Lead ──
    ("Lead", "regionId"): ("SetNull", "Cascade"),             # Region? optional
    ("Lead", "assignedUserId"): ("SetNull", "Cascade"),       # User? optional
    ("Lead", "customerId"): ("SetNull", "Cascade"),           # Customer? optional
    
    # ── Lead sub-entities ──
    ("LeadTag", "leadId"): ("Cascade", "Cascade"),
    ("LeadScoreHistory", "leadId"): ("Cascade", "Cascade"),
    
    # ── Deal ──
    ("Deal", "leadId"): ("SetNull", "Cascade"),               # Lead? optional
    ("Deal", "customerId"): ("SetNull", "Cascade"),           # Customer? optional
    ("Deal", "propertyId"): ("SetNull", "Cascade"),           # Property? optional
    ("Deal", "assignedUserId"): ("SetNull", "Cascade"),       # User? optional
    
    # ── DealStageHistory ──
    ("DealStageHistory", "dealId"): ("Cascade", "Cascade"),
    ("DealStageHistory", "changedBy"): ("SetNull", "Cascade"),  # User? optional
    
    # ── Activity ──
    ("Activity", "userId"): ("Cascade", "Cascade"),           # User required - cascade
    ("Activity", "leadId"): ("SetNull", "Cascade"),
    ("Activity", "dealId"): ("SetNull", "Cascade"),
    ("Activity", "customerId"): ("SetNull", "Cascade"),
    ("Activity", "propertyId"): ("SetNull", "Cascade"),
    
    # ── Task ──
    ("Task", "assignedUserId"): ("SetNull", "Cascade"),
    ("Task", "createdById"): ("SetNull", "Cascade"),
    ("Task", "leadId"): ("SetNull", "Cascade"),
    ("Task", "dealId"): ("SetNull", "Cascade"),
    ("Task", "customerId"): ("SetNull", "Cascade"),
    ("Task", "propertyId"): ("SetNull", "Cascade"),
    
    # ── Automation sub-entities (owned by rule) ──
    ("AutomationTrigger", "ruleId"): ("Cascade", "Cascade"),
    ("AutomationAction", "ruleId"): ("Cascade", "Cascade"),
    ("AutomationExecutionLog", "ruleId"): ("Cascade", "Cascade"),
}


def process_schema(filepath):
    """Process a Prisma schema file and add onDelete/onUpdate to all @relation annotations."""
    
    with open(filepath, 'r') as f:
        lines = f.readlines()
    
    current_model = None
    modified_count = 0
    output_lines = []
    
    for i, line in enumerate(lines):
        stripped = line.strip()
        
        # Track current model
        model_match = re.match(r'^model\s+(\w+)\s*\{', stripped)
        if model_match:
            current_model = model_match.group(1)
            output_lines.append(line)
            continue
        
        # Check for @relation annotation
        if '@relation' in stripped and current_model:
            # Parse the @relation to extract field references
            # We need to find which FK field this relation uses
            
            # Extract fields: [fieldId] from the relation
            fields_match = re.search(r'fields:\s*\[(\w+)\]', stripped)
            if fields_match:
                fk_field = fields_match.group(1)
                key = (current_model, fk_field)
                
                if key in CASCADE_DECISIONS:
                    on_delete, on_update = CASCADE_DECISIONS[key]
                    cascade_str = f", onDelete: {on_delete}, onUpdate: {on_update}"
                    
                    # Check if onDelete already exists
                    if 'onDelete' not in stripped:
                        # Add cascade info after references: [id]
                        # Handle both named and unnamed relations
                        
                        # Pattern: @relation("Name", fields: [...], references: [...])
                        # or: @relation(fields: [...], references: [...])
                        
                        # Find the closing ) of @relation and insert before it
                        relation_match = re.search(r'(@relation\([^)]*\))', stripped)
                        if relation_match:
                            old_relation = relation_match.group(1)
                            # Remove the closing ) and add cascade info
                            new_relation = old_relation[:-1] + cascade_str + ')'
                            new_line = line.replace(old_relation, new_relation)
                            output_lines.append(new_line)
                            modified_count += 1
                            print(f"  ✅ {current_model}.{fk_field} → onDelete: {on_delete}, onUpdate: {on_update}")
                            continue
            
        output_lines.append(line)
    
    # Write back
    with open(filepath, 'w') as f:
        f.writelines(output_lines)
    
    return modified_count


if __name__ == '__main__':
    schema_files = [
        '/home/z/my-project/prisma/schema.prisma',
        '/home/z/my-project/prisma/schema.production.prisma',
    ]
    
    total = 0
    for filepath in schema_files:
        print(f"\n📄 Processing: {filepath}")
        count = process_schema(filepath)
        total += count
        print(f"  Modified {count} relations")
    
    print(f"\n✅ Total: {total} relations updated across {len(schema_files)} schema files")
