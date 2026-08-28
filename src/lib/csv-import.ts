// ── CSV Import Utilities ──
// Shared parsing, validation, and processing utilities for CSV imports.
// Supports: Persian headers mapping, validation, duplicate detection, error reporting, preview.

import { createLogger } from '@/lib/logger';
const log = createLogger('CSVImport');

// ── CSV Parser ──

/**
 * Parse a CSV string into an array of objects.
 * Handles: Persian headers, quoted fields, commas inside quotes, BOM, CRLF/LF.
 */
export function parseCSV(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  // Remove BOM if present
  let text = csvText.replace(/^\uFEFF/, '');

  // Normalize line endings
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const lines = text.split('\n').filter((line) => line.trim() !== '');

  if (lines.length < 2) {
    throw new Error('فایل CSV باید حداقل شامل یک ردیف هدر و یک ردیف داده باشد');
  }

  // Parse header row
  const headers = parseCSVLine(lines[0]);

  // Parse data rows
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = values[index] !== undefined ? values[index].trim() : '';
    });
    rows.push(row);
  }

  return { headers, rows };
}

/**
 * Parse a single CSV line, handling quoted fields with commas inside.
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          // Escaped quote
          current += '"';
          i++;
        } else {
          // End of quoted field
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
  }

  result.push(current);
  return result;
}

// ── Header Mapping ──
// Maps Persian CSV headers to English field names used by the API

export const CUSTOMER_HEADER_MAP: Record<string, string> = {
  'نام': 'firstName',
  'نام خانوادگی': 'lastName',
  'شماره تماس اصلی': 'phonePrimary',
  'شماره تماس فرعی': 'phoneSecondary',
  'کد ملی': 'nationalId',
  'منبع': 'source',
  'منطقه': 'regionName',
  'نقش': 'role',
  'تگ': 'tags',
  'ایمیل': 'email',
  'آدرس': 'address',
  'توضیحات': 'description',
  'اهمیت': 'importance',
  'جنسیت': 'gender',
};

export const LEAD_HEADER_MAP: Record<string, string> = {
  'نام': 'firstName',
  'نام خانوادگی': 'lastName',
  'شماره تماس اصلی': 'phonePrimary',
  'شماره تماس فرعی': 'phoneSecondary',
  'منبع': 'source',
  'مشاور': 'consultantCode',
  'وضعیت': 'status',
  'ارزش تخمینی': 'estimatedValue',
  'منطقه': 'regionName',
  'تگ': 'tags',
  'ایمیل': 'email',
  'شرکت': 'company',
  'عنوان شغلی': 'title',
  'توضیحات': 'description',
  'امتیاز': 'score',
};

export const PROPERTY_HEADER_MAP: Record<string, string> = {
  'عنوان': 'title',
  'نوع ملک': 'propertyType',
  'نوع لیست': 'listingType',
  'منطقه': 'regionName',
  'متراژ بنا': 'buildingArea',
  'تعداد اتاق خواب': 'bedrooms',
  'طبقه': 'floor',
  'سال ساخت': 'yearBuilt',
  'قیمت کل': 'totalPrice',
  'ودیعه': 'mortgageAmount',
  'اجاره': 'rentAmount',
  'وضعیت سند': 'deedType',
  'وضعیت اشغال': 'occupancyStatus',
  'کد ملی مالک': 'landlordNationalId',
  'آدرس': 'address',
  'توضیحات': 'internalNotes',
  'تعداد طبقات': 'totalFloors',
  'جهت': 'direction',
  'پارکینگ': 'hasParking',
  'آسانسور': 'hasElevator',
  'انباری': 'hasStorage',
};

// ── Import Result Types ──

export interface ImportError {
  row: number;
  field?: string;
  message: string;
  value?: string;
}

export interface ImportPreview {
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorRows: number;
  errors: ImportError[];
  duplicates: Array<{
    row: number;
    field: string;
    value: string;
    existingId: string;
    existingCode: string;
  }>;
  sample: Record<string, string>[]; // First 5 valid rows for preview
}

export interface ImportResult {
  success: boolean;
  totalRows: number;
  created: number;
  duplicates: number;
  errors: number;
  errorDetails: ImportError[];
  duplicateDetails: Array<{
    row: number;
    field: string;
    value: string;
    existingId: string;
    existingCode: string;
  }>;
  duration: number; // ms
}

// ── Validation Helpers ──

const IRAN_MOBILE_REGEX = /^09[0-9]{9}$/;
const IRAN_FIXED_LINE_REGEX = /^0[0-9]{2,3}[0-9]{7}$/;

export function validatePhoneImport(value: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return IRAN_MOBILE_REGEX.test(trimmed) || IRAN_FIXED_LINE_REGEX.test(trimmed);
}

export function validateEnumImport(value: string, allowedValues: string[]): boolean {
  if (!value) return true; // optional fields
  return allowedValues.includes(value);
}

export function validateRequired(value: string): boolean {
  return value !== undefined && value !== null && value.trim() !== '';
}

export function parseTags(value: string): string[] {
  if (!value) return [];
  return value.split(/[,;،]/).map((t) => t.trim()).filter((t) => t.length > 0);
}

// ── Map row using header mapping ──
export function mapRow(row: Record<string, string>, headerMap: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [persianHeader, englishField] of Object.entries(headerMap)) {
    if (row[persianHeader] !== undefined) {
      mapped[englishField] = row[persianHeader];
    }
  }
  return mapped;
}

// ── Build Import Preview ──
export function buildPreview(
  rows: Record<string, string>[],
  headerMap: Record<string, string>,
  validationFn: (row: Record<string, string>, rowIndex: number) => { valid: boolean; errors: ImportError[] }
): ImportPreview {
  const errors: ImportError[] = [];
  const validRows: Record<string, string>[] = [];
  let duplicateCount = 0;
  const duplicates: ImportPreview['duplicates'] = [];

  for (let i = 0; i < rows.length; i++) {
    const mapped = mapRow(rows[i], headerMap);
    const result = validationFn(mapped, i + 1);

    if (result.errors.length > 0) {
      errors.push(...result.errors);
    }

    if (result.valid) {
      validRows.push(mapped);
    }
  }

  return {
    totalRows: rows.length,
    validRows: validRows.length,
    duplicateRows: duplicateCount,
    errorRows: errors.length > 0 ? new Set(errors.map((e) => e.row)).size : 0,
    errors: errors.slice(0, 100), // Limit error display
    duplicates,
    sample: validRows.slice(0, 5),
  };
}
