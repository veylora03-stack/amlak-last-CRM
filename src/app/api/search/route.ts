import { db } from '@/lib/db';
import { requirePermission, jsonResponse, errorResponse, getSearchParams, DIRECTION_MAP, BEDROOM_SYNONYMS, PROPERTY_TYPE_MAP } from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
const log = createLogger('Search');

// ==================== REGION CACHE ====================

let cachedRegions: {id: string; name: string; neighborhoods?: {id: string; name: string}[]}[] | null = null;
let regionsCacheExpiry = 0;
const REGIONS_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

async function getRegionsWithNeighborhoods() {
  if (cachedRegions && Date.now() < regionsCacheExpiry) return cachedRegions;
  cachedRegions = await db.region.findMany({
    where: { isActive: true },
    include: {
      neighborhoods: {
        where: { isActive: true },
      },
    },
    take: 200, // Phase 9 FIX: Limit to prevent unbounded query (regions are finite)
  });
  regionsCacheExpiry = Date.now() + REGIONS_CACHE_TTL;
  return cachedRegions;
}

// ==================== PERSIAN TEXT NORMALIZATION ====================

function normalizeArabicChars(text: string): string {
  return text
    .replace(/ي/g, 'ی')  // Arabic ya → Persian yi
    .replace(/ك/g, 'ک')  // Arabic kaf → Persian ke
    .replace(/ؤ/g, 'و')  // Arabic waw with hamza
    .replace(/إ/g, 'ا')  // Arabic alef with hamza below
    .replace(/أ/g, 'ا')  // Arabic alef with hamza above
    .replace(/آ/g, 'ا')  // Arabic alef with madda
    .replace(/ة/g, 'ه')  // Arabic ta marbuta → he
    .replace(/ٰ/g, 'ا')  // Arabic alef superscript
    .replace(/\u200c/g, ' ')  // Replace half-space (ZWNJ) with space for easier parsing
    .replace(/\u200d/g, ' ')  // Replace ZWJ with space
    .replace(/\u200e/g, '')   // Remove left-to-right mark
    .replace(/\u200f/g, '')   // Remove right-to-left mark
    .trim();
}

function normalizePersianDigits(text: string): string {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const standardDigits = '0123456789';

  let result = text;
  for (let i = 0; i < 10; i++) {
    result = result.replace(new RegExp(persianDigits[i], 'g'), standardDigits[i]);
    result = result.replace(new RegExp(arabicDigits[i], 'g'), standardDigits[i]);
  }
  return result;
}

function normalizeHalfSpaces(text: string): string {
  return text
    .replace(/\u200c/g, ' ')  // ZWNJ → space for parsing
    .replace(/\u200d/g, ' ')  // ZWJ → space
    .replace(/  +/g, ' ')     // Multiple spaces → single
    .trim();
}

// ==================== PRICE PARSER ====================

function parsePriceMultiplier(text: string): { value: number; unit: string } | null {
  const patterns = [
    { source: 'میلیارد', multiplier: 1e9, unit: 'میلیارد' },
    { source: 'میلیون', multiplier: 1e6, unit: 'میلیون' },
    { source: 'هزار', multiplier: 1e3, unit: 'هزار' },
    { source: 'تومان', multiplier: 1, unit: 'تومان' },
  ];

  for (const pattern of patterns) {
    if (text.includes(pattern.source)) {
      // Extract the number before the unit
      const numMatch = text.match(/(\d+(?:\.\d+)?)/);
      if (numMatch) {
        const num = parseFloat(numMatch[1]);
        return { value: num * pattern.multiplier, unit: pattern.unit };
      }
    }
  }
  return null;
}

// ==================== MORTGAGE/RENT PARSER ====================

function parseMortgageRent(text: string): { mortgageAmount?: number; rentAmount?: number } | null {
  // Pattern: "رهن XXX اجاره XXX" or "رهنXXX اجارهXXX"
  const mortgageMatch = text.match(/رهن\s*(\d+(?:\.\d+)?)\s*(میلیارد|میلیون|هزار)?/);
  const rentMatch = text.match(/اجاره\s*(\d+(?:\.\d+)?)\s*(میلیارد|میلیون|هزار)?/);

  const result: { mortgageAmount?: number; rentAmount?: number } = {};

  if (mortgageMatch) {
    const num = parseFloat(mortgageMatch[1]);
    const unit = mortgageMatch[2] || 'میلیون';
    const multiplier = unit === 'میلیارد' ? 1e9 : unit === 'میلیون' ? 1e6 : unit === 'هزار' ? 1e3 : 1;
    result.mortgageAmount = num * multiplier;
  }

  if (rentMatch) {
    const num = parseFloat(rentMatch[1]);
    const unit = rentMatch[2] || 'میلیون';
    const multiplier = unit === 'میلیارد' ? 1e9 : unit === 'میلیون' ? 1e6 : unit === 'هزار' ? 1e3 : 1;
    result.rentAmount = num * multiplier;
  }

  return Object.keys(result).length > 0 ? result : null;
}

// ==================== AREA PARSER ====================

function parseArea(text: string): number | null {
  // Pattern: "XXX متر" or "متراژ XXX"
  const match = text.match(/(\d+)\s*متر/);
  if (match) {
    return parseInt(match[1]);
  }
  return null;
}

// ==================== BEDROOM PARSER ====================

function parseBedrooms(text: string): number | null {
  // Check Persian synonyms first
  for (const [synonym, count] of Object.entries(BEDROOM_SYNONYMS)) {
    if (text.includes(synonym)) {
      return count;
    }
  }

  // Pattern: "X خواب" or "Xخواب"
  const match = text.match(/(\d+)\s*خواب/);
  if (match) {
    return parseInt(match[1]);
  }
  return null;
}

// ==================== DIRECTION PARSER ====================

function parseDirection(text: string): string | null {
  for (const [persian, english] of Object.entries(DIRECTION_MAP)) {
    if (text.includes(persian)) {
      return english;
    }
  }
  return null;
}

// ==================== PROPERTY TYPE PARSER ====================

function parsePropertyType(text: string): string | null {
  for (const [persian, english] of Object.entries(PROPERTY_TYPE_MAP)) {
    if (text.includes(persian)) {
      return english;
    }
  }
  return null;
}

// ==================== CODE PARSER ====================

function parseCode(text: string): string | null {
  // Pattern: "کد XXX" or "کد:XXX" or "کدXXX"
  const match = text.match(/کد[:\s]*(\S+)/);
  if (match) {
    return match[1];
  }
  return null;
}

// ==================== REGION NAME PARSER ====================

async function parseRegionNames(text: string): Promise<{ regionIds: string[]; neighborhoodIds: string[] }> {
  const regions = await getRegionsWithNeighborhoods();

  const regionIds: string[] = [];
  const neighborhoodIds: string[] = [];

  for (const region of regions) {
    if (text.includes(normalizeArabicChars(region.name))) {
      regionIds.push(region.id);
    }
    for (const neighborhood of region.neighborhoods ?? []) {
      if (text.includes(normalizeArabicChars(neighborhood.name))) {
        neighborhoodIds.push(neighborhood.id);
        // Also add the region if neighborhood is found
        if (!regionIds.includes(region.id)) {
          regionIds.push(region.id);
        }
      }
    }
  }

  return { regionIds, neighborhoodIds };
}

// ==================== MAIN SEARCH HANDLER ====================

export async function GET(request: NextRequest) {
  try {
    // ── Auth + RBAC ──
    const authResult = await requirePermission(request, 'SEARCH_USE');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const params = getSearchParams(request);
    const query = params.get('q') || '';

    if (!query) {
      return errorResponse('متن جستجو وارد نشده', 400);
    }

    // Step 1: Normalize text
    const normalized = normalizeHalfSpaces(normalizePersianDigits(normalizeArabicChars(query)));

    // Step 2: Parse into structured filters
    const filters: Record<string, unknown> = {};

    // Parse code
    const code = parseCode(normalized);
    if (code) {
      filters.code = code;
    }

    // Parse area
    const area = parseArea(normalized);
    if (area) {
      filters.minArea = area;
      filters.maxArea = area + 10; // Give some tolerance
    }

    // Parse bedrooms
    const bedrooms = parseBedrooms(normalized);
    if (bedrooms) {
      filters.bedrooms = bedrooms;
    }

    // Parse direction
    const direction = parseDirection(normalized);
    if (direction) {
      filters.direction = direction;
    }

    // Parse property type
    const propertyType = parsePropertyType(normalized);
    if (propertyType) {
      filters.propertyType = propertyType;
    }

    // Parse mortgage/rent
    const mortgageRent = parseMortgageRent(normalized);
    if (mortgageRent) {
      if (mortgageRent.mortgageAmount) {
        filters.maxMortgage = mortgageRent.mortgageAmount;
      }
      if (mortgageRent.rentAmount) {
        filters.maxRent = mortgageRent.rentAmount;
      }
    }

    // Parse price (for buy)
    const priceMultiplier = parsePriceMultiplier(normalized);
    if (priceMultiplier && !mortgageRent) {
      filters.maxTotalPrice = priceMultiplier.value;
    }

    // Parse region/neighborhood names
    const regionData = await parseRegionNames(normalized);
    if (regionData.regionIds.length > 0) {
      filters.regionId = regionData.regionIds;
    }
    if (regionData.neighborhoodIds.length > 0) {
      filters.neighborhoodId = regionData.neighborhoodIds;
    }

    // Listing type inference
    if (normalized.includes('رهن') || normalized.includes('اجاره') || normalized.includes('اجاره‌ای')) {
      filters.listingType = 'rental';
    } else if (normalized.includes('خرید') || normalized.includes('فروش') || normalized.includes('فروشی')) {
      filters.listingType = 'sale';
    }

    // Amenities keywords
    const amenityKeywords: Record<string, string> = {
      'پارکینگ': 'hasParking',
      'آسانسور': 'hasElevator',
      'انباری': 'hasStorage',
      'بالکن': 'hasBalcony',
      'بالکون': 'hasBalcony',
    };

    for (const [keyword, field] of Object.entries(amenityKeywords)) {
      if (normalized.includes(keyword)) {
        filters[field] = true;
      }
    }

    // Build chips for UI display
    const chips: Array<{ key: string; label: string; value: unknown }> = [];

    if (filters.code) {
      chips.push({ key: 'code', label: `کد: ${filters.code}`, value: filters.code });
    }
    if (filters.bedrooms) {
      chips.push({ key: 'bedrooms', label: `${filters.bedrooms} خواب`, value: filters.bedrooms });
    }
    if (filters.minArea) {
      chips.push({ key: 'minArea', label: `از ${filters.minArea} متر`, value: filters.minArea });
    }
    if (filters.maxArea) {
      chips.push({ key: 'maxArea', label: `تا ${filters.maxArea} متر`, value: filters.maxArea });
    }
    if (filters.direction) {
      const dirName = Object.entries(DIRECTION_MAP).find(([, v]) => v === filters.direction)?.[0];
      chips.push({ key: 'direction', label: `جهت: ${dirName}`, value: filters.direction });
    }
    if (filters.propertyType) {
      const typeName = Object.entries(PROPERTY_TYPE_MAP).find(([, v]) => v === filters.propertyType)?.[0];
      chips.push({ key: 'propertyType', label: `نوع: ${typeName}`, value: filters.propertyType });
    }
    if (filters.listingType) {
      chips.push({ key: 'listingType', label: filters.listingType === 'rental' ? 'رهن و اجاره' : 'فروش', value: filters.listingType });
    }
    if (filters.maxMortgage) {
      chips.push({ key: 'maxMortgage', label: `رهن تا ${filters.maxMortgage}`, value: filters.maxMortgage });
    }
    if (filters.maxRent) {
      chips.push({ key: 'maxRent', label: `اجاره تا ${filters.maxRent}`, value: filters.maxRent });
    }
    if (filters.maxTotalPrice) {
      chips.push({ key: 'maxTotalPrice', label: `قیمت تا ${filters.maxTotalPrice}`, value: filters.maxTotalPrice });
    }
    if (filters.hasParking) {
      chips.push({ key: 'hasParking', label: 'پارکینگ', value: true });
    }
    if (filters.hasElevator) {
      chips.push({ key: 'hasElevator', label: 'آسانسور', value: true });
    }
    if (filters.hasStorage) {
      chips.push({ key: 'hasStorage', label: 'انباری', value: true });
    }
    if (filters.hasBalcony) {
      chips.push({ key: 'hasBalcony', label: 'بالکن', value: true });
    }

    // Add region/neighborhood chips - use cached regions for names
    if (regionData.regionIds.length > 0) {
      const allRegions = await getRegionsWithNeighborhoods();
      const matchedRegionNames = allRegions
        .filter((r) => regionData.regionIds.includes(r.id))
        .map((r) => r.name);
      chips.push({ key: 'regionId', label: `منطقة: ${matchedRegionNames.join('، ')}`, value: regionData.regionIds[0] });
    }
    if (regionData.neighborhoodIds.length > 0) {
      const allRegions = await getRegionsWithNeighborhoods();
      const matchedNeighborhoodNames: string[] = [];
      for (const region of allRegions) {
        for (const neighborhood of region.neighborhoods ?? []) {
          if (regionData.neighborhoodIds.includes(neighborhood.id)) {
            matchedNeighborhoodNames.push(neighborhood.name);
          }
        }
      }
      chips.push({ key: 'neighborhoodId', label: `محله: ${matchedNeighborhoodNames.join('، ')}`, value: regionData.neighborhoodIds[0] });
    }

    return jsonResponse({
      originalQuery: query,
      normalizedQuery: normalized,
      filters,
      chips,
    });
  } catch (error) {
    log.error('Search GET error:', error);
    return errorResponse('خطا در پردازش جستجو', 500);
  }
}
