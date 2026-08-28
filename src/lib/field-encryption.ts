// ── Field-Level Encryption Utilities ──
// Handles encryption/decryption of specific sensitive fields on Customer and Property records.
// Uses the isEncrypted() check to avoid double-encrypting already-encrypted data,
// which handles the migration case where existing data is unencrypted.

import { encryptField, decryptField, isEncrypted, hashField } from './encryption';

// ── Type-safe interfaces for encryption functions ──

interface CustomerInput {
  phonePrimary?: string | null;
  phoneSecondary?: string | null;
  nationalId?: string | null;
  nationalIdHash?: string | null;
  phoneHash?: string | null;
  [key: string]: unknown;
}

type CustomerOutput = CustomerInput & { phoneHash?: string; nationalIdHash?: string };

interface PropertyInput {
  internalNotes?: string | null;
  [key: string]: unknown;
}

/**
 * Normalize a phone number: strip all non-digit characters.
 * Used to generate consistent hashes regardless of formatting.
 */
function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

// ── Customer Fields ──

/**
 * Encrypt sensitive fields on a customer object before saving to the database.
 * Encrypts: phonePrimary, phoneSecondary, nationalId
 * Generates phoneHash from normalized raw phone BEFORE encryption.
 * Generates nationalIdHash from raw nationalId BEFORE encryption.
 * Only encrypts if the value is not already encrypted (migration-safe).
 */
export function encryptCustomerFields(customer: CustomerInput): CustomerOutput;
export function encryptCustomerFields(customer: CustomerInput | null): CustomerOutput | null;
export function encryptCustomerFields(customer: CustomerInput | null): CustomerOutput | null {
  if (!customer) return null;

  const encrypted = { ...customer } as CustomerOutput;

  // Generate phoneHash from normalized raw phone BEFORE encryption
  if (encrypted.phonePrimary && !isEncrypted(encrypted.phonePrimary)) {
    const normalized = normalizePhone(encrypted.phonePrimary);
    if (normalized) {
      encrypted.phoneHash = hashField(normalized);
    }
    encrypted.phonePrimary = encryptField(encrypted.phonePrimary);
  }

  if (encrypted.phoneSecondary && !isEncrypted(encrypted.phoneSecondary)) {
    encrypted.phoneSecondary = encryptField(encrypted.phoneSecondary);
  }

  // Encrypt nationalId and generate nationalIdHash BEFORE encryption
  // C7 FIX: nationalId is PII and must be encrypted at rest, just like phone numbers
  if (encrypted.nationalId && !isEncrypted(encrypted.nationalId)) {
    encrypted.nationalIdHash = hashField(encrypted.nationalId);
    encrypted.nationalId = encryptField(encrypted.nationalId);
  } else if (encrypted.nationalId && !encrypted.nationalIdHash) {
    // Already encrypted but hash missing (shouldn't happen, but defensive)
    // We can't hash an encrypted value, so skip hash generation
  }

  return encrypted;
}

/**
 * Decrypt sensitive fields on a customer object after reading from the database.
 * Decrypts: phonePrimary, phoneSecondary, nationalId
 * SECURITY: Also removes phoneHash and nationalIdHash from the response
 * to prevent exposure of hash values to the client.
 */
export function decryptCustomerFields(customer: CustomerInput): CustomerInput;
export function decryptCustomerFields(customer: CustomerInput | null): CustomerInput | null;
export function decryptCustomerFields(customer: CustomerInput | null): CustomerInput | null {
  if (!customer) return null;

  const decrypted = { ...customer } as CustomerInput;

  if (decrypted.phonePrimary != null) {
    decrypted.phonePrimary = decryptField(decrypted.phonePrimary);
  }
  if (decrypted.phoneSecondary != null) {
    decrypted.phoneSecondary = decryptField(decrypted.phoneSecondary);
  }

  // C7 FIX: Decrypt nationalId (it's encrypted at rest like phone numbers)
  if (decrypted.nationalId != null) {
    decrypted.nationalId = decryptField(decrypted.nationalId);
  }

  // ── SECURITY FIX: Never expose hash fields to client ──
  // phoneHash and nationalIdHash are used for server-side deduplication only
  delete decrypted.phoneHash;
  delete decrypted.nationalIdHash;

  return decrypted;
}

// ── C1/C2/C12/C17 FIX: Deep decryption + hash removal for related entities ──
// When Customer or Lead appear as nested relations (e.g., contract.landlord, property.customer),
// their phonePrimary field is encrypted at rest and hash fields (phoneHash, nationalIdHash) are exposed.
// This helper walks the response tree and applies decrypt + hash removal to all customer/lead objects.

/**
 * Recursively walk an object tree and decrypt + sanitize all Customer and Lead related entities.
 * - Decrypts phonePrimary, phoneSecondary, nationalId on Customer objects
 * - Decrypts phonePrimary, phoneSecondary on Lead objects
 * - Removes phoneHash and nationalIdHash from all objects (never expose to client)
 * - Handles arrays and nested objects
 */
export function decryptRelatedEntities<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;
  if (obj instanceof Date) return obj;

  if (Array.isArray(obj)) {
    return obj.map(item => decryptRelatedEntities(item)) as T;
  }

  const record = obj as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(record)) {
    // Always remove hash fields — they should never be exposed to the client
    if (key === 'phoneHash' || key === 'nationalIdHash') {
      continue; // skip — don't include in response
    }

    // Decrypt known encrypted fields
    if (key === 'phonePrimary' && typeof value === 'string' && value !== '') {
      result[key] = decryptField(value);
    } else if (key === 'phoneSecondary' && typeof value === 'string' && value !== '') {
      result[key] = decryptField(value);
    } else if (key === 'nationalId' && typeof value === 'string' && value !== '') {
      result[key] = decryptField(value);
    } else if (typeof value === 'object' && value !== null) {
      // Recurse into nested objects/arrays
      result[key] = decryptRelatedEntities(value);
    } else {
      result[key] = value;
    }
  }

  return result as T;
}

// ── Property Fields ──

/**
 * Encrypt sensitive fields on a property object before saving to the database.
 * Encrypts: internalNotes
 * Only encrypts if the value is not already encrypted (migration-safe).
 */
export function encryptPropertyFields(property: PropertyInput): PropertyInput;
export function encryptPropertyFields(property: PropertyInput | null): PropertyInput | null;
export function encryptPropertyFields(property: PropertyInput | null): PropertyInput | null {
  if (!property) return null;

  const encrypted = { ...property } as PropertyInput;

  if (encrypted.internalNotes && !isEncrypted(encrypted.internalNotes)) {
    encrypted.internalNotes = encryptField(encrypted.internalNotes);
  }

  return encrypted;
}

/**
 * Decrypt sensitive fields on a property object after reading from the database.
 * Decrypts: internalNotes
 */
export function decryptPropertyFields(property: PropertyInput): PropertyInput;
export function decryptPropertyFields(property: PropertyInput | null): PropertyInput | null;
export function decryptPropertyFields(property: PropertyInput | null): PropertyInput | null {
  if (!property) return null;

  const decrypted = { ...property } as PropertyInput;

  if (decrypted.internalNotes != null) {
    decrypted.internalNotes = decryptField(decrypted.internalNotes);
  }

  return decrypted;
}
