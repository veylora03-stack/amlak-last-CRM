// ── Field-level encryption for sensitive data ──
// Uses AES-256-GCM for encrypting sensitive fields like national IDs,
// phone numbers, and financial data at rest.
// The ENCRYPTION_KEY is loaded from the environment (must be 64 hex chars = 32 bytes).

import crypto from 'crypto';
import { createLogger } from '@/lib/logger';
const log = createLogger('Encryption');

// ── ENCRYPTION_KEY validation ──
const ENCRYPTION_KEY_RAW = process.env.ENCRYPTION_KEY || '';
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32; // 256 bits

function validateKey(key: string): Buffer {
  if (!key) {
    throw new Error('ENCRYPTION_KEY is not set. Encrypted fields cannot be processed.');
  }
  const buf = Buffer.from(key, 'hex');
  if (buf.length !== KEY_LENGTH) {
    throw new Error(
      `ENCRYPTION_KEY must be exactly ${KEY_LENGTH * 2} hex characters (${KEY_LENGTH} bytes). ` +
      `Got ${key.length} chars (${buf.length} bytes).`
    );
  }
  return buf;
}

let cachedKey: Buffer | null = null;

function getKey(): Buffer {
  if (!cachedKey) {
    cachedKey = validateKey(ENCRYPTION_KEY_RAW);
  }
  return cachedKey;
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns a base64-encoded string containing: IV + authTag + ciphertext
 * This is safe to store in database text fields.
 */
export function encryptField(plaintext: string): string {
  if (!plaintext) return plaintext;
  try {
    const key = getKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    // Format: base64(IV + authTag + ciphertext)
    const combined = Buffer.concat([
      iv,
      authTag,
      Buffer.from(encrypted, 'hex'),
    ]);

    return combined.toString('base64');
  } catch (error) {
    log.error('Encryption failed:', error);
    throw new Error('Failed to encrypt field');
  }
}

// Track if we already warned about decryption failures to avoid log spam
let _decryptionWarned = false;

/**
 * Decrypt a field that was encrypted with encryptField().
 * Expects a base64-encoded string containing: IV + authTag + ciphertext
 */
export function decryptField(encryptedBase64: string): string {
  if (!encryptedBase64) return encryptedBase64;

  // If the field is not base64-encoded encrypted data, return as-is
  // (backward compatibility with unencrypted data)
  try {
    const key = getKey();
    const combined = Buffer.from(encryptedBase64, 'base64');

    // Minimum length: IV (16) + authTag (16) + at least 1 byte of ciphertext
    if (combined.length < IV_LENGTH + AUTH_TAG_LENGTH + 1) {
      // Not encrypted data — return as-is (backward compatibility)
      return encryptedBase64;
    }

    const iv = combined.subarray(0, IV_LENGTH);
    const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const ciphertext = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertext, undefined, 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    // If decryption fails, the field might not be encrypted (backward compatibility)
    // Only log once to avoid log spam that crashes the server
    if (!_decryptionWarned) {
      log.warn('Decryption failed for some fields — they may contain unencrypted data. This warning is shown only once.');
      _decryptionWarned = true;
    }
    return encryptedBase64;
  }
}

/**
 * Check if a field value appears to be encrypted (base64-encoded with correct structure)
 */
export function isEncrypted(value: string): boolean {
  if (!value) return false;
  try {
    const combined = Buffer.from(value, 'base64');
    return combined.length >= IV_LENGTH + AUTH_TAG_LENGTH + 1;
  } catch {
    return false;
  }
}

// ⚠️ BREAKING CHANGE: hashField() now uses HMAC-SHA256 with ENCRYPTION_KEY as secret
// instead of plain SHA-256. Existing phoneHash/nationalIdHash values in the database
// will NOT match new hashes. A migration script is needed to re-hash existing values.
// TODO: Create migration script to re-hash all existing phoneHash/nationalIdHash values

/**
 * Hash a value using HMAC-SHA256 with the ENCRYPTION_KEY as secret (one-way,
 * for sensitive data that never needs to be read back)
 * e.g., national IDs and phone numbers for lookup purposes.
 *
 * Using HMAC-SHA256 instead of plain SHA-256 provides resistance against rainbow table
 * attacks because the ENCRYPTION_KEY acts as a salt/secret that an attacker without
 * access to the environment cannot replicate.
 */
export function hashField(value: string): string {
  const key = getKey();
  return crypto.createHmac('sha256', key).update(value).digest('hex');
}

/**
 * Mask a phone number for display: show first 4 and last 3 digits
 * e.g., 09138138236 -> 0913***236
 */
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return phone;
  return phone.substring(0, 4) + '***' + phone.substring(phone.length - 3);
}

/**
 * Mask a national ID for display: show first 3 and last 2 digits
 * e.g., 1234567890 -> 123***90
 */
export function maskNationalId(nationalId: string): string {
  if (!nationalId || nationalId.length < 5) return nationalId;
  return nationalId.substring(0, 3) + '***' + nationalId.substring(nationalId.length - 2);
}
