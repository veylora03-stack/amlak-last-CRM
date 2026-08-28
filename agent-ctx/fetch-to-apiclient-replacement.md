# Task: Replace raw `fetch()` with authenticated `apiFetch()` from '@/lib/api-client'

## Summary

All 10 CRM frontend component files have been updated to replace raw `fetch()` calls with authenticated API client functions from `@/lib/api-client`. Every `fetch('/api/...')` pattern has been transformed according to the specified rules.

## Files Updated

| # | File | Imports Added | Changes |
|---|------|---------------|---------|
| 1 | regions.tsx | apiGet, apiPost, apiPut, handleApiResponse | 5 fetch calls replaced (GET, 2 POST, 2 PUT) |
| 2 | users.tsx | apiGet, apiPost, apiPut, apiDelete, handleApiResponse | 5 fetch calls replaced (GET, POST/PUT conditional, PUT toggle, DELETE) |
| 3 | settings.tsx | apiGet, apiPut, handleApiResponse | 2 fetch calls replaced (GET, PUT) |
| 4 | exports.tsx | apiPost, isAuthError | 1 fetch POST replaced (blob download, uses isAuthError for 401 check) |
| 5 | audit-logs.tsx | apiGet, handleApiResponse | 2 fetch calls replaced (inline users GET, logs GET with params) |
| 6 | property-detail.tsx | apiGet, apiDelete, handleApiResponse | 6 fetch calls replaced (5 GETs, 1 DELETE) |
| 7 | group-actions.tsx | apiGet, apiPost, apiPut, apiDelete, handleApiResponse | 9 fetch calls replaced (users GET, 4 PUTs, 2 DELETEs, 1 POST, 1 inline PUT) |
| 8 | archive.tsx | apiGet, apiPut, apiDelete, handleApiResponse | 3 fetch calls replaced (GET, PUT restore, DELETE permanent) |
| 9 | smart-search.tsx | apiGet, handleApiResponse | 1 fetch GET replaced |
| 10 | reports.tsx | apiGet, handleApiResponse | 1 fetch GET replaced |

## Transformation Details

- **GET**: `fetch(url)` → `apiGet(url)` + `handleApiResponse(response)`
- **POST**: `fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)})` → `apiPost(url, payload)` + `handleApiResponse(response)`
- **PUT**: Similar pattern using `apiPut(url, payload)`
- **DELETE**: `fetch(url, {method:'DELETE'})` → `apiDelete(url)` + `handleApiResponse(response)`
- **Blob response** (exports.tsx): Uses `apiPost` for auth but handles response manually with `res.ok`/`res.blob()` instead of `handleApiResponse` (which parses JSON)
- **Inline .then() chains** (audit-logs.tsx, group-actions.tsx): `fetch('/api/users').then(r => r.json()).then(...)` → `apiGet('/api/users').then(r => handleApiResponse(r)).then(...)`

## Error Handling Changes

- Removed `headers: {'Content-Type': 'application/json'}` (apiFetch handles this)
- Removed `JSON.stringify(body)` (apiPost/apiPut handle this)
- Changed catch blocks from `catch {}` or `catch(e)` to `catch(e: any)` with `crmToast.error(e.message || crmMessages.serverError)` pattern
- `handleApiResponse` handles 401 (auto-logout), 403, and non-ok responses by throwing errors

## Verification

- Zero `fetch()` calls remain in all 10 files
- Zero `'Content-Type': 'application/json'` headers remain
- Only legitimate `JSON.stringify` remains (settings.tsx line 135 - for permissions form field)
- ESLint: No new errors introduced; pre-existing errors unchanged
- Dev server: Compiles successfully
