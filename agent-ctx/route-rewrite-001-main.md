# Task: Rewrite Three CRM API Route Files with Comprehensive Fixes

## Task ID: route-rewrite-001
## Agent: main

## Work Summary

Successfully rewrote all three property API route files with all 14 required fixes:

### Files Modified
1. `/home/z/my-project/src/app/api/properties/route.ts`
2. `/home/z/my-project/src/app/api/properties/[id]/route.ts`
3. `/home/z/my-project/src/app/api/properties/[id]/status-history/route.ts`

### Fixes Applied

| # | Fix | Files |
|---|-----|-------|
| 1 | AUTH: Added `requirePermission` checks at start of every handler (GET→PROPERTY_READ, POST→PROPERTY_CREATE, PUT→PROPERTY_UPDATE, DELETE→PROPERTY_DELETE) | All 3 |
| 2 | AUDIT: Used `createAuditLog` + `AUDIT_ACTIONS` instead of raw `db.auditLog.create` | routes 1 & 2 |
| 3 | userId FROM SESSION: Audit logs and createdById/consultantId defaults use session userId | routes 1 & 2 |
| 4 | STATUS FILTER FIX: When status is provided without listingType, uses OR to match both rental and sale properties | route 1 |
| 5 | BigInt FILTER FIX: Uses `parseBigIntFilter()` — returns undefined for invalid input (skips filter), never defaults to BigInt(0) | route 1 |
| 6 | CODE GENERATION: Uses `generateNextCode('P-', 'property')` instead of manual code calculation | route 1 |
| 7 | DOUBLE-READ FIX: Removed redundant second `findUnique` reads for rental/sale info status comparison — uses values from initial fetch | route 2 |
| 8 | UPSERT pattern: Uses Prisma `upsert` for rental/sale info updates instead of find+update/create | route 2 |
| 9 | changedBy FROM SESSION: Status history `changedBy` uses session userId, not `body.changedBy` | route 2 |
| 10 | CONSULTANT SCOPE: In GET list, CONSULTANT role only sees their own properties | route 1 |
| 11 | FOREIGN KEY VALIDATION: Validates regionId, neighborhoodId, landlordId, consultantId exist before creating | route 1 |
| 12 | Auto-match: Wrapped in try/catch (non-blocking), logs error but still returns created property | route 1 |
| 13 | Status-history route: Added pagination + property existence/deletion check | route 3 |
| 14 | Required fields validation in POST: Validates title, propertyType, regionId, AND listingType | route 1 |

### Dev Server Status
Dev server running successfully, no compilation errors in route files.
Lint errors exist in other pre-existing files (dashboard.tsx, jalali-date-picker.tsx) — not in route files.
