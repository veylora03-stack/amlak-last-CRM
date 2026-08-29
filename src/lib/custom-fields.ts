/**
 * Custom manual property entries — shared between forms, API routes and views.
 *
 * SQLite (via Prisma) has no Json scalar, so custom entries are stored as JSON
 * strings in nullable String columns on the Property model:
 *
 *   customAmenities   → CustomNamedItem[]   امکانات دستی با توضیحات
 *   amenityNotes      → Record<string,string> توضیحات امکانات استاندارد (کلید = hasParking ...)
 *   customSpecs       → CustomSpec[]        مشخصات ساختمان دستی
 *   customFeatures    → CustomNamedItem[]   ویژگی‌های تجهیزات دستی با توضیحات
 *   customFinancials  → CustomFinancial[]   موارد مالی دستی
 *   customRestrictions→ string[]            محدودیت‌های دستی
 */

export interface CustomNamedItem {
  name: string;
  description?: string;
}

export interface CustomSpec {
  name: string;
  value: string;
}

export interface CustomFinancial {
  name: string;
  amount?: string; // digits-only string (تومان) — optional
}

export type AmenityNotes = Record<string, string>;

/** All custom JSON fields on the Property model */
export const CUSTOM_PROPERTY_FIELDS = [
  'customAmenities',
  'amenityNotes',
  'customSpecs',
  'customFeatures',
  'customFinancials',
  'customRestrictions',
] as const;

export type CustomPropertyField = (typeof CUSTOM_PROPERTY_FIELDS)[number];

/**
 * Normalize a client-supplied value into a validated JSON string (or null).
 * Accepts arrays/objects (JSON.stringify) or already-serialized JSON strings.
 * Returns null for empty/invalid input so the API never stores malformed JSON.
 */
export function toJsonString(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') {
    const t = value.trim();
    if (!t) return null;
    try {
      JSON.parse(t);
      return t;
    } catch {
      return null;
    }
  }
  if (typeof value === 'object') {
    // Drop empty arrays/objects — no need to store "{}"/"[]"
    if (Array.isArray(value) && value.length === 0) return null;
    if (!Array.isArray(value) && Object.keys(value as object).length === 0) return null;
    return JSON.stringify(value);
  }
  return null;
}

/** Safely parse a stored/serialized JSON value with a fallback. */
export function parseJsonField<T>(raw: unknown, fallback: T): T {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'object') return raw as T;
  if (typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

/** Sanitize a custom item list coming from the client: trim names, drop empties. */
export function sanitizeNamedItems(raw: unknown): CustomNamedItem[] {
  const list = parseJsonField<CustomNamedItem[]>(raw, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter(it => it && typeof it === 'object')
    .map(it => ({
      name: String(it.name || '').trim(),
      description: String(it.description || '').trim() || undefined,
    }))
    .filter(it => it.name);
}

export function sanitizeSpecs(raw: unknown): CustomSpec[] {
  const list = parseJsonField<CustomSpec[]>(raw, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter(it => it && typeof it === 'object')
    .map(it => ({ name: String(it.name || '').trim(), value: String(it.value || '').trim() }))
    .filter(it => it.name && it.value);
}

export function sanitizeFinancials(raw: unknown): CustomFinancial[] {
  const list = parseJsonField<CustomFinancial[]>(raw, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter(it => it && typeof it === 'object')
    .map(it => ({
      name: String(it.name || '').trim(),
      amount: String(it.amount || '').replace(/[^\d]/g, '') || undefined,
    }))
    .filter(it => it.name);
}

export function sanitizeStringList(raw: unknown): string[] {
  const list = parseJsonField<string[]>(raw, []);
  if (!Array.isArray(list)) return [];
  return list.map(s => String(s || '').trim()).filter(Boolean);
}

/** Notes map: keep only non-empty string values with valid keys. */
export function sanitizeAmenityNotes(raw: unknown): AmenityNotes {
  const map = parseJsonField<AmenityNotes>(raw, {});
  if (!map || typeof map !== 'object' || Array.isArray(map)) return {};
  const out: AmenityNotes = {};
  for (const [k, v] of Object.entries(map)) {
    const val = String(v ?? '').trim();
    if (val && /^[a-zA-Z]+$/.test(k)) out[k] = val;
  }
  return out;
}

/** Serialize to storage: null for empty collections, JSON string otherwise. */
function toStorage(v: unknown): string | null {
  if (Array.isArray(v)) return v.length ? JSON.stringify(v) : null;
  if (v && typeof v === 'object') return Object.keys(v).length ? JSON.stringify(v) : null;
  return null;
}

/**
 * Normalize + sanitize ANY of the custom property fields by name.
 * Used by the API routes so malformed client payloads can never reach the DB.
 */
export function sanitizeCustomFieldValue(field: CustomPropertyField, value: unknown): string | null {
  switch (field) {
    case 'customAmenities':
    case 'customFeatures':
      return toStorage(sanitizeNamedItems(value));
    case 'customSpecs':
      return toStorage(sanitizeSpecs(value));
    case 'customFinancials':
      return toStorage(sanitizeFinancials(value));
    case 'customRestrictions':
      return toStorage(sanitizeStringList(value));
    case 'amenityNotes':
      return toStorage(sanitizeAmenityNotes(value));
    default:
      return null;
  }
}
