// ── Lead Field-Level Encryption Utilities ──
// Handles encryption/decryption of sensitive fields on Lead records.
// Also manages phoneHash generation from normalized raw phone BEFORE encryption.

import { encryptField, decryptField, isEncrypted, hashField } from './encryption';

// ── Type-safe interface for lead encryption functions ──

interface LeadInput {
  phonePrimary?: string | null;
  phoneSecondary?: string | null;
  phoneHash?: string | null;
  [key: string]: unknown;
}

type LeadOutput = LeadInput & { phoneHash?: string };

/**
 * Normalize a phone number: strip all non-digit characters.
 * Used to generate consistent hashes regardless of formatting.
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

/**
 * Encrypt sensitive fields on a lead object before saving to the database.
 * Encrypts: phonePrimary, phoneSecondary
 * Generates phoneHash from normalized raw phonePrimary BEFORE encryption.
 * Only encrypts if the value is not already encrypted (migration-safe).
 */
export function encryptLeadFields(lead: LeadInput): LeadOutput;
export function encryptLeadFields(lead: LeadInput | null): LeadOutput | null;
export function encryptLeadFields(lead: LeadInput | null): LeadOutput | null {
  if (!lead) return null;

  const encrypted = { ...lead } as LeadOutput;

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

  return encrypted;
}

/**
 * Decrypt sensitive fields on a lead object after reading from the database.
 * Decrypts: phonePrimary, phoneSecondary
 */
export function decryptLeadFields(lead: LeadInput): LeadInput;
export function decryptLeadFields(lead: LeadInput | null): LeadInput | null;
export function decryptLeadFields(lead: LeadInput | null): LeadInput | null {
  if (!lead) return null;

  const decrypted = { ...lead } as LeadInput;

  if (decrypted.phonePrimary != null) {
    decrypted.phonePrimary = decryptField(decrypted.phonePrimary);
  }
  if (decrypted.phoneSecondary != null) {
    decrypted.phoneSecondary = decryptField(decrypted.phoneSecondary);
  }

  return decrypted;
}

/**
 * Remove hash fields from lead response object.
 * phoneHash should never be exposed to the client.
 */
export function removeHashFields(lead: LeadInput): LeadInput;
export function removeHashFields(lead: LeadInput | null): LeadInput | null;
export function removeHashFields(lead: LeadInput | null): LeadInput | null {
  if (!lead) return null;

  const cleaned = { ...lead } as LeadInput;
  delete cleaned.phoneHash;
  return cleaned;
}

/**
 * Process lead for API response: decrypt + remove hash fields.
 * Convenience function combining decryptLeadFields + removeHashFields.
 */
export function prepareLeadForResponse(lead: LeadInput): LeadInput;
export function prepareLeadForResponse(lead: LeadInput | null): LeadInput | null;
export function prepareLeadForResponse(lead: LeadInput | null): LeadInput | null {
  return removeHashFields(decryptLeadFields(lead));
}

/**
 * Process an array of leads for API response.
 */
export function prepareLeadsForResponse(leads: LeadInput[]): LeadInput[];
export function prepareLeadsForResponse(leads: (LeadInput | null)[]): (LeadInput | null)[];
export function prepareLeadsForResponse(leads: (LeadInput | null)[]): (LeadInput | null)[] {
  return leads.map(prepareLeadForResponse);
}
