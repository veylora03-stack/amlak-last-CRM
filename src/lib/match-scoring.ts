/**
 * Match Scoring Algorithm for Real Estate CRM
 *
 * Calculates a weighted score (0-100) comparing a Property against a CustomerRequirement
 * based on five criteria:
 *   1. Property type match  (30%)
 *   2. Region match          (20%)
 *   3. Bedroom match         (15%)
 *   4. Area match            (15%)
 *   5. Price match           (20%)
 */

// ── Types ──────────────────────────────────────────────────────────────────────
interface PropertyInput {
  propertyType: string;
  listingType: string;
  regionId: string;
  buildingArea: number | null;
  bedrooms: number | null;
  rentalInfo?: {
    mortgageAmount: bigint | null;
    rentAmount: bigint | null;
  } | null;
  saleInfo?: {
    totalPrice: bigint | null;
  } | null;
}

interface RequirementInput {
  requirementType: string; // 'RENT' | 'BUY'
  propertyType: string | null;
  minArea: number | null;
  maxArea: number | null;
  minBedrooms: number | null;
  maxBedrooms: number | null;
  minBuyBudget: bigint | null;
  maxBuyBudget: bigint | null;
  minMortgage: bigint | null;
  maxMortgage: bigint | null;
  minRent: bigint | null;
  maxRent: bigint | null;
  /** Region IDs the requirement specifies */
  regionIds: string[];
}

export interface MatchResult {
  score: number;           // 0-100
  matchedCriteria: string[];
  unmatchedCriteria: string[];
  matchReason: string;
}

// ── Weights ────────────────────────────────────────────────────────────────────
const WEIGHTS = {
  propertyType: 30,
  region: 20,
  bedrooms: 15,
  area: 15,
  price: 20,
} as const;

// ── Helpers ────────────────────────────────────────────────────────────────────
function inRange(value: number, min: number | null, max: number | null): boolean {
  if (min !== null && value < min) return false;
  if (max !== null && value > max) return false;
  return true;
}

function inBigIntRange(value: bigint, min: bigint | null, max: bigint | null): boolean {
  if (min !== null && value < min) return false;
  if (max !== null && value > max) return false;
  return true;
}

// ── Main Algorithm ─────────────────────────────────────────────────────────────
export function calculateMatchScore(
  property: PropertyInput,
  requirement: RequirementInput,
): MatchResult {
  let score = 0;
  const matchedCriteria: string[] = [];
  const unmatchedCriteria: string[] = [];

  // ── 1. Property Type Match (30%) ──
  if (requirement.propertyType === null || requirement.propertyType === undefined) {
    // No constraint → full score
    score += WEIGHTS.propertyType;
    matchedCriteria.push('نوع ملک: بدون محدودیت');
  } else if (property.propertyType === requirement.propertyType) {
    score += WEIGHTS.propertyType;
    matchedCriteria.push(`نوع ملک: ${property.propertyType}`);
  } else {
    unmatchedCriteria.push(`نوع ملک: ${property.propertyType} (درخواست: ${requirement.propertyType})`);
  }

  // ── 2. Region Match (20%) ──
  if (requirement.regionIds.length === 0) {
    // No region constraint → full score
    score += WEIGHTS.region;
    matchedCriteria.push('منطقه: بدون محدودیت');
  } else if (requirement.regionIds.includes(property.regionId)) {
    score += WEIGHTS.region;
    matchedCriteria.push('منطقه: مطابقت دارد');
  } else {
    unmatchedCriteria.push('منطقه: خارج از مناطق درخواستی');
  }

  // ── 3. Bedroom Match (15%) ──
  if (requirement.minBedrooms === null && requirement.maxBedrooms === null) {
    // No bedroom constraint → full score
    score += WEIGHTS.bedrooms;
    matchedCriteria.push('خواب: بدون محدودیت');
  } else if (property.bedrooms !== null && inRange(property.bedrooms, requirement.minBedrooms, requirement.maxBedrooms)) {
    score += WEIGHTS.bedrooms;
    matchedCriteria.push(`خواب: ${property.bedrooms}`);
  } else {
    const rangeStr = `${requirement.minBedrooms ?? '—'} تا ${requirement.maxBedrooms ?? '—'}`;
    unmatchedCriteria.push(`خواب: ${property.bedrooms ?? 'نامشخص'} (درخواست: ${rangeStr})`);
  }

  // ── 4. Area Match (15%) ──
  if (requirement.minArea === null && requirement.maxArea === null) {
    // No area constraint → full score
    score += WEIGHTS.area;
    matchedCriteria.push('متراژ: بدون محدودیت');
  } else if (property.buildingArea !== null && inRange(property.buildingArea, requirement.minArea, requirement.maxArea)) {
    score += WEIGHTS.area;
    matchedCriteria.push(`متراژ: ${property.buildingArea} متر`);
  } else {
    const rangeStr = `${requirement.minArea ?? '—'} تا ${requirement.maxArea ?? '—'}`;
    unmatchedCriteria.push(`متراژ: ${property.buildingArea ?? 'نامشخص'} (درخواست: ${rangeStr} متر)`);
  }

  // ── 5. Price Match (20%) ──
  if (requirement.requirementType === 'RENT') {
    // For rental requirements: check mortgage + rent
    const propMortgage = property.rentalInfo?.mortgageAmount ?? null;
    const propRent = property.rentalInfo?.rentAmount ?? null;

    const mortgageOk = propMortgage !== null
      ? inBigIntRange(propMortgage, requirement.minMortgage, requirement.maxMortgage)
      : (requirement.minMortgage === null && requirement.maxMortgage === null);

    const rentOk = propRent !== null
      ? inBigIntRange(propRent, requirement.minRent, requirement.maxRent)
      : (requirement.minRent === null && requirement.maxRent === null);

    const hasPriceConstraint = (requirement.minMortgage !== null || requirement.maxMortgage !== null || requirement.minRent !== null || requirement.maxRent !== null);

    if (!hasPriceConstraint) {
      score += WEIGHTS.price;
      matchedCriteria.push('قیمت اجاره: بدون محدودیت');
    } else if (mortgageOk && rentOk) {
      score += WEIGHTS.price;
      const parts: string[] = [];
      if (propMortgage !== null && (requirement.minMortgage !== null || requirement.maxMortgage !== null)) {
        parts.push(`رهن ${propMortgage.toString()}`);
      }
      if (propRent !== null && (requirement.minRent !== null || requirement.maxRent !== null)) {
        parts.push(`اجاره ${propRent.toString()}`);
      }
      matchedCriteria.push(`قیمت اجاره: ${parts.join(' / ')}`);
    } else {
      const parts: string[] = [];
      if (!mortgageOk) parts.push(`رهن ${propMortgage?.toString() ?? 'نامشخص'}`);
      if (!rentOk) parts.push(`اجاره ${propRent?.toString() ?? 'نامشخص'}`);
      unmatchedCriteria.push(`قیمت اجاره: ${parts.join(' / ')} خارج از بازه درخواستی`);
    }
  } else {
    // For buy requirements: check total price
    const propPrice = property.saleInfo?.totalPrice ?? null;
    const hasPriceConstraint = (requirement.minBuyBudget !== null || requirement.maxBuyBudget !== null);

    if (!hasPriceConstraint) {
      score += WEIGHTS.price;
      matchedCriteria.push('قیمت خرید: بدون محدودیت');
    } else if (propPrice !== null && inBigIntRange(propPrice, requirement.minBuyBudget, requirement.maxBuyBudget)) {
      score += WEIGHTS.price;
      matchedCriteria.push(`قیمت خرید: ${propPrice.toString()}`);
    } else {
      const rangeStr = `${requirement.minBuyBudget?.toString() ?? '—'} تا ${requirement.maxBuyBudget?.toString() ?? '—'}`;
      unmatchedCriteria.push(`قیمت خرید: ${propPrice?.toString() ?? 'نامشخص'} (درخواست: ${rangeStr})`);
    }
  }

  // ── Generate match reason ──
  const matchReason = buildMatchReason(score, matchedCriteria, unmatchedCriteria);

  return {
    score: Math.round(score),
    matchedCriteria,
    unmatchedCriteria,
    matchReason,
  };
}

function buildMatchReason(
  score: number,
  matchedCriteria: string[],
  unmatchedCriteria: string[],
): string {
  if (unmatchedCriteria.length === 0) {
    return `تطابق کامل (${score} امتیاز) — تمامی معیارها مطابقت دارند`;
  }

  if (matchedCriteria.length === 0) {
    return `تطابق ضعیف (${score} امتیاز) — هیچ معیاری مطابقت ندارد`;
  }

  const matchSummary = matchedCriteria.length === 1
    ? 'یک معیار مطابقت'
    : `${matchedCriteria.length} معیار مطابقت`;

  const unmatchSummary = unmatchedCriteria.length === 1
    ? 'یک معیار عدم تطابق'
    : `${unmatchedCriteria.length} معیار عدم تطابق`;

  return `تطابق نسبی (${score} امتیاز) — ${matchSummary}، ${unmatchSummary}`;
}
