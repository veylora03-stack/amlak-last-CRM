// Matching engine unit tests — src/app/api/requirements/[id]/matches/route.ts
// ---------------------------------------------------------------------------
// Tests the pure scoring function `matchPropertyAdvanced` (v5 engine):
//  - Phase 1 hard criteria: required amenities, budget ceiling, property type,
//    unacceptable items → phase1Passed=false / score 0
//  - Phase 2 multi-dimensional scoring for compatible properties
// Scenarios covered: RENT + BUY, each with compatible AND incompatible data.
//
// The engine lives in src/lib/matching-engine.ts as a pure module (no db,
// no Next.js imports), so it is tested directly without mocks.

import { describe, it, expect } from 'vitest';
import { matchPropertyAdvanced } from '@/lib/matching-engine';

// ── Weights (mirror DEFAULT_WEIGHTS in the route) ──
const WEIGHTS = {
  region: 12, neighborhood: 10, budget: 16, area: 10, bedrooms: 7,
  parking: 3, elevator: 3, yearBuilt: 4, floor: 2, direction: 2,
  amenities: 3, lifestyle: 3, market: 3, risk: 3,
  neighborhoodQuality: 3, structuralQuality: 3, accessibility: 2,
  environmental: 2, legalCompliance: 2, timeToMarket: 2,
  competitiveness: 2, investment: 3, emotional: 2, commute: 2,
};

// ── Fixture factories (shapes mirror the Prisma models / seed-e2e.ts) ──
function makeRequirement(overrides: Record<string, unknown> = {}) {
  return {
    id: 'req-1',
    code: 'REQ-001',
    requirementType: 'RENT',
    propertyType: 'APARTMENT',
    isActive: true,
    status: 'ACTIVE',
    // Area & bedrooms
    minArea: 100,
    maxArea: 150,
    minBedrooms: 2,
    maxBedrooms: 3,
    // Budget (rent)
    minMortgage: 0n,
    maxMortgage: 5000000000n,
    minRent: null,
    maxRent: 20000000n,
    // Budget (buy)
    minBuyBudget: null,
    maxBuyBudget: null,
    // Required amenities
    parkingRequired: true,
    elevatorRequired: true,
    storageRequired: false,
    balconyRequired: false,
    unacceptableItems: null,
    preferredFeatures: null,
    // Lifestyle
    familyOrSingle: 'family',
    occupantCount: 4,
    petAllowed: false,
    convertible: false,
    // Floor / direction / year
    allowedFloors: null,
    disallowedFloors: null,
    preferredDirections: null,
    minYearBuilt: null,
    maxYearBuilt: null,
    ...overrides,
  };
}

function makeProperty(overrides: Record<string, unknown> = {}) {
  return {
    id: 'pr-1',
    code: 'PR-001',
    title: 'آپارتمان ولیعصر ۱۲۰ متر',
    propertyType: 'APARTMENT',
    listingType: 'rental',
    regionId: 'region-1',
    neighborhoodId: 'neigh-1',
    address: 'اصفهان، ولیعصر، چهارباغ بالا',
    buildingArea: 120,
    floor: 3,
    bedrooms: 2,
    yearBuilt: 1398,
    hasParking: true,
    parkingCount: 1,
    hasElevator: true,
    hasStorage: false,
    hasBalcony: false,
    otherFeatures: '',
    direction: null,
    passageWidth: '8',
    isRenovated: false,
    buildingFacade: null,
    hasCabinet: false,
    hasFaucets: false,
    heatingType: null,
    coolingType: null,
    floorCount: 6,
    rentalInfo: {
      mortgageAmount: 5000000000n,
      rentAmount: 15000000n,
      onlyFamily: false,
      singlesAllowed: true,
      petAllowed: false,
      convertible: false,
    },
    saleInfo: null,
    region: { name: 'ولیعصر' },
    neighborhood: { name: 'چهارباغ بالا' },
    landlord: { fullName: 'رضا محمدی' },
    ...overrides,
  };
}

function runMatch(
  requirement: ReturnType<typeof makeRequirement>,
  property: ReturnType<typeof makeProperty>,
  reqRegionIds: string[] = ['region-1'],
  reqNeighborhoodIds: string[] = ['neigh-1'],
  reqAmenities: string[] = [],
) {
  return matchPropertyAdvanced(
    requirement as any,
    property as any,
    reqRegionIds,
    reqNeighborhoodIds,
    reqAmenities,
    WEIGHTS,
    {}, // no regional averages — engine falls back to neutral scores
  );
}

describe('matchPropertyAdvanced — RENT', () => {
  it('accepts a compatible rental and scores it high with matched criteria', () => {
    const result = runMatch(makeRequirement(), makeProperty());

    expect(result.phase1Passed).toBe(true);
    expect(result.matchScore).toBeGreaterThanOrEqual(70);
    expect(result.matchScore).toBeLessThanOrEqual(100);
    // Hard-required amenities and budget must be marked as matched
    expect(result.matchedCriteria).toEqual(
      expect.arrayContaining(['منطقه', 'بودجه', 'متراژ', 'پارکینگ', 'آسانسور']),
    );
    expect(result.details.budget.matched).toBe(true);
    expect(result.details.parking.matched).toBe(true);
    expect(result.details.elevator.matched).toBe(true);
    // Budget analysis actually computed
    expect(result.affordability.budgetUtilization).toBeCloseTo(1.0, 5); // 5e9 / 5e9
  });

  it('rejects a rental missing required parking (phase 1)', () => {
    const result = runMatch(
      makeRequirement(),
      makeProperty({ hasParking: false, parkingCount: 0 }),
    );

    expect(result.phase1Passed).toBe(false);
    expect(result.matchScore).toBe(0);
    expect(result.unmatchedCriteria.join(' ')).toContain('پارکینگ');
    expect(result.matchReason).toContain('پارکینگ');
  });

  it('rejects a rental missing required elevator (phase 1)', () => {
    const result = runMatch(
      makeRequirement(),
      makeProperty({ hasElevator: false }),
    );

    expect(result.phase1Passed).toBe(false);
    expect(result.matchReason).toContain('آسانسور');
  });

  it('rejects a rental above the hard mortgage ceiling (25% over budget)', () => {
    // maxMortgage 5e9 → hard ceiling 6.25e9; property at 7e9 must fail
    const result = runMatch(
      makeRequirement(),
      makeProperty({
        rentalInfo: {
          mortgageAmount: 7000000000n,
          rentAmount: 15000000n,
          onlyFamily: false,
          singlesAllowed: true,
          petAllowed: false,
          convertible: false,
        },
      }),
    );

    expect(result.phase1Passed).toBe(false);
    expect(result.matchReason).toContain('رهن');
  });

  it('rejects when an unacceptable item is present on the property', () => {
    const result = runMatch(
      makeRequirement({ unacceptableItems: 'گاراژ' }),
      makeProperty({ otherFeatures: 'گاراژ,بالکن' }),
    );

    expect(result.phase1Passed).toBe(false);
    expect(result.matchReason).toContain('گاراژ');
  });

  it('passes phase 1 but scores 0 for region when outside requested areas (soft criterion)', () => {
    const result = runMatch(
      makeRequirement(),
      makeProperty({ regionId: 'region-99' }),
      ['region-1'],
    );

    expect(result.phase1Passed).toBe(true); // region is soft — no hard fail
    expect(result.details.region.matched).toBe(false);
    expect(result.details.region.score).toBe(0);
    expect(result.unmatchedCriteria).toContain('منطقه');
  });
});

describe('matchPropertyAdvanced — BUY', () => {
  function buyRequirement() {
    return makeRequirement({
      requirementType: 'BUY',
      propertyType: 'VILLA',
      // Area & bedrooms for a villa (REQ-002 style)
      minArea: 200,
      maxArea: 350,
      minBedrooms: 3,
      maxBedrooms: 5,
      maxBuyBudget: 20000000000n,
      minBuyBudget: 10000000000n,
      minMortgage: null,
      maxMortgage: null,
      minRent: null,
      maxRent: null,
      parkingRequired: true,
      elevatorRequired: false,
      balconyRequired: true,
    });
  }

  function saleVilla(overrides: Record<string, unknown> = {}) {
    return makeProperty({
      code: 'PR-002',
      title: 'ویلای منظریه ۳۰۰ متر',
      propertyType: 'VILLA',
      listingType: 'sale',
      regionId: 'region-2',
      neighborhoodId: 'neigh-3',
      buildingArea: 300,
      bedrooms: 4,
      floor: 1,
      yearBuilt: 1395,
      hasParking: true,
      hasBalcony: true,
      rentalInfo: null,
      saleInfo: { totalPrice: 16000000000n, pricePerSqm: 53000000n },
      region: { name: 'منظریه' },
      neighborhood: { name: 'منظریه شمالی' },
      ...overrides,
    });
  }

  it('accepts a compatible villa within budget', () => {
    const result = runMatch(buyRequirement(), saleVilla(), ['region-2'], ['neigh-3']);

    expect(result.phase1Passed).toBe(true);
    expect(result.matchScore).toBeGreaterThanOrEqual(70);
    expect(result.matchedCriteria).toEqual(
      expect.arrayContaining(['منطقه', 'بودجه', 'متراژ', 'پارکینگ']),
    );
    expect(result.details.budget.matched).toBe(true);
  });

  it('rejects a sale property above the hard buy-budget ceiling', () => {
    // maxBuyBudget 20e9 → hard ceiling 25e9; villa at 30e9 must fail
    const result = runMatch(
      buyRequirement(),
      saleVilla({ saleInfo: { totalPrice: 30000000000n, pricePerSqm: 100000000n } }),
    );

    expect(result.phase1Passed).toBe(false);
    expect(result.matchReason).toContain('قیمت');
  });

  it('rejects a sale property missing a required balcony', () => {
    const result = runMatch(
      buyRequirement(),
      saleVilla({ hasBalcony: false }),
    );

    expect(result.phase1Passed).toBe(false);
    expect(result.matchReason).toContain('بالکن');
  });
});

describe('matchPropertyAdvanced — property type compatibility', () => {
  it('hard-fails on incompatible property type pairs (VILLA vs SHOP)', () => {
    const result = runMatch(
      makeRequirement({ requirementType: 'BUY', propertyType: 'VILLA', maxBuyBudget: 20000000000n, minBuyBudget: null, minMortgage: null, maxMortgage: null, minRent: null, maxRent: null, parkingRequired: false, elevatorRequired: false, balconyRequired: false }),
      makeProperty({ propertyType: 'SHOP', listingType: 'sale', saleInfo: { totalPrice: 5000000000n, pricePerSqm: 60000000n }, rentalInfo: null }),
    );

    expect(result.phase1Passed).toBe(false);
    expect(result.matchReason).toContain('نوع ملک');
  });

  it('soft-suggests cross-type properties that are not incompatible (APARTMENT vs VILLA)', () => {
    const result = runMatch(
      makeRequirement(),
      makeProperty({
        propertyType: 'VILLA',
        regionId: 'region-1',
        buildingArea: 140,
        bedrooms: 3,
        hasParking: true,
        hasElevator: true,
        rentalInfo: { mortgageAmount: 4000000000n, rentAmount: 15000000n, onlyFamily: false, singlesAllowed: true, petAllowed: false, convertible: false },
      }),
    );

    // Not in the incompatible pairs → softened, still passes phase 1 with a penalty
    expect(result.phase1Passed).toBe(true);
    expect(result.matchScore).toBeGreaterThan(0);
  });
});
