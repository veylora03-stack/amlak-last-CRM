// ═══════════════════════════════════════════════════════════════════
//  ADVANCED MULTI-DIMENSIONAL MATCHING ENGINE v5.0
//  Pure scoring logic — no DB, no Next.js dependencies.
//  Extracted from src/app/api/requirements/[id]/matches/route.ts so the
//  engine can be unit-tested in isolation (see matching-engine.test.ts).
// ═══════════════════════════════════════════════════════════════════

interface CriterionDetail {
  matched: boolean;
  score: number;
  weight: number;
  reason: string;
  proximity?: number;
  valueActual?: string | number | null;
  valueDesired?: string | number | null;
  category: 'location' | 'budget' | 'physical' | 'amenity' | 'lifestyle' | 'market' | 'risk' | 'quality' | 'accessibility' | 'environmental' | 'legal' | 'investment' | 'emotional' | 'commute' | 'competitiveness';
}

interface RiskAssessment {
  overallRisk: number;
  factors: { factor: string; level: 'low' | 'medium' | 'high'; detail: string }[];
  mitigationSuggestions: string[];
}

interface MarketAnalysis {
  pricePerSqm: number | null;
  regionAvgPricePerSqm: number | null;
  pricePosition: 'below_market' | 'at_market' | 'above_market' | null;
  pricePositionPercent: number | null;
  investmentScore: number;
  rentalYield: number | null;
  marketTrend: 'favorable' | 'neutral' | 'unfavorable';
  priceForecast: 'appreciating' | 'stable' | 'depreciating';
  supplyDemandIndex: number;
  liquidityScore: number;
}

interface AffordabilityAnalysis {
  budgetUtilization: number;
  negotiationMargin: number;
  budgetVerdict: 'comfortable' | 'tight' | 'over_budget' | 'under_budget';
  totalCostEstimate: number | null;
  monthlyCostEstimate: number | null;
  costProjection: { year1: number; year3: number; year5: number } | null;
  downPaymentRatio: number | null;
}

interface DealProbability {
  probability: number;
  factors: { factor: string; impact: 'positive' | 'negative' | 'neutral'; detail: string }[];
  recommendation: 'strongly_recommend' | 'recommend' | 'neutral' | 'caution' | 'not_recommended';
  timeToClose: 'immediate' | 'days' | 'weeks' | 'months';
  closingFactors: string[];
}

interface LifestyleCompatibility {
  score: number;
  familyCompat: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown';
  petCompat: 'allowed' | 'not_allowed' | 'unknown';
  singleCompat: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown';
  seniorCompat: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown';
  details: string[];
}

interface NeighborhoodQuality {
  score: number;
  infrastructure: number;
  accessibility: number;
  amenities: number;
  safety: number;
  details: string[];
}

interface StructuralQuality {
  score: number;
  buildingAge: number;
  renovationStatus: number;
  materialQuality: number;
  maintenanceLevel: number;
  details: string[];
}

interface AccessibilityScore {
  score: number;
  elderlyFriendly: boolean;
  wheelchairAccessible: boolean;
  parkingConvenience: number;
  publicTransport: number;
  details: string[];
}

interface EnvironmentalAnalysis {
  score: number;
  noiseLevel: 'low' | 'medium' | 'high';
  airQuality: 'good' | 'moderate' | 'poor';
  greenSpaceProximity: boolean;
  details: string[];
}

interface LegalCompliance {
  score: number;
  deedStatus: 'clear' | 'minor_issue' | 'major_issue' | 'unknown';
  permitStatus: 'verified' | 'pending' | 'unknown' | 'issue';
  zoningCompliance: 'compliant' | 'conditional' | 'non_compliant' | 'unknown';
  details: string[];
}

interface InvestmentPotential {
  score: number;
  rentalYield: number | null;
  appreciationPotential: 'high' | 'moderate' | 'low';
  roiProjection: { year1: number; year3: number; year5: number } | null;
  riskAdjustedReturn: number;
  details: string[];
}

interface EmotionalAppeal {
  score: number;
  naturalLight: number;
  view: number;
  privacy: number;
  comfort: number;
  details: string[];
}

interface CommuteAnalysis {
  score: number;
  cityCenter: number;
  mainRoads: number;
  publicTransport: number;
  details: string[];
}

interface CompetitivenessAnalysis {
  score: number;
  similarListings: number;
  avgCompetitorPrice: number | null;
  priceAdvantage: number | null;
  demandLevel: 'high' | 'medium' | 'low';
  details: string[];
}

interface SmartInsight {
  type: 'strength' | 'weakness' | 'opportunity' | 'warning' | 'action';
  title: string;
  detail: string;
  icon: string;
  priority: 'high' | 'medium' | 'low';
}

export interface MatchResult {
  propertyId: string;
  propertyCode: string;
  propertyTitle: string;
  matchScore: number;
  matchedCriteria: string[];
  unmatchedCriteria: string[];
  matchReason: string;
  phase1Passed: boolean;
  details: Record<string, CriterionDetail>;
  riskAssessment: RiskAssessment;
  marketAnalysis: MarketAnalysis;
  affordability: AffordabilityAnalysis;
  dealProbability: DealProbability;
  lifestyleCompatibility: LifestyleCompatibility;
  smartInsights: SmartInsight[];
  criteriaBreakdown: { category: string; score: number; maxScore: number; criteria: string[] }[];
  neighborhoodQuality: NeighborhoodQuality;
  structuralQuality: StructuralQuality;
  accessibilityScore: AccessibilityScore;
  environmentalAnalysis: EnvironmentalAnalysis;
  legalCompliance: LegalCompliance;
  investmentPotential: InvestmentPotential;
  emotionalAppeal: EmotionalAppeal;
  commuteAnalysis: CommuteAnalysis;
  competitiveness: CompetitivenessAnalysis;
  comparativeRank: number;
  comparativePercentile: number;
  futureValueProjection: { year1: number; year3: number; year5: number } | null;
}

// ═══════════════════════════════════════════════════════════════════
//  PROXIMITY SCORING HELPERS
// ═══════════════════════════════════════════════════════════════════

function proximityScore(value: number, min: number | null, max: number | null, tolerance: number = 0.2): number {
  if (min === null && max === null) return 1.0;
  if (min !== null && max !== null) {
    if (value >= min && value <= max) return 1.0;
    if (value < min) { const range = max - min; const distance = min - value; return range > 0 ? Math.max(0, 1 - (distance / range) * (1 / tolerance)) : Math.max(0, 1 - distance * 0.1); }
    if (value > max) { const range = max - min; const distance = value - max; return range > 0 ? Math.max(0, 1 - (distance / range) * (1 / tolerance)) : Math.max(0, 1 - distance * 0.1); }
  }
  if (min !== null && value < min) { const distance = min - value; return Math.max(0, 1 - (distance / min) * 2); }
  if (max !== null && value > max) { const distance = value - max; return Math.max(0, 1 - (distance / max) * 2); }
  return 1.0;
}

function proximityScoreBigInt(value: bigint, min: bigint | null, max: bigint | null): number {
  return proximityScore(Number(value), min !== null ? Number(min) : null, max !== null ? Number(max) : null);
}

// ═══════════════════════════════════════════════════════════════════
//  ADVANCED MATCHING ENGINE v5.0
// ═══════════════════════════════════════════════════════════════════

export function matchPropertyAdvanced(
  requirement: any, // Prisma model shape - deeply nested
  property: any, // Prisma model shape - deeply nested
  reqRegionIds: string[],
  reqNeighborhoodIds: string[],
  reqAmenities: string[],
  weights: Record<string, number>,
  regionalAvgPrices: Record<string, { avgPricePerSqm: number; avgRent: number; avgMortgage: number; count: number }>,
): MatchResult {
  const details: Record<string, CriterionDetail> = {};
  const smartInsights: SmartInsight[] = [];
  const currentYear = 1404; // Persian calendar year (approximate current year)

  // ═══════════════════════════════════════════════════════
  //  PHASE 1: HARD CRITERIA (must pass to continue)
  // ═══════════════════════════════════════════════════════
  let phase1Passed = true;
  const hardFailReasons: string[] = [];

  // 1. Property type must match (softened — allow cross-type suggestions)
  if (requirement.propertyType && property.propertyType !== requirement.propertyType) {
    // Don't hard fail — give a penalty instead for cross-type suggestions
    // Only hard fail if types are very incompatible
    const incompatiblePairs: Record<string, string[]> = {
      'APARTMENT': ['LAND', 'GARDEN'],
      'VILLA': ['SHOP', 'COMMERCIAL', 'OFFICE'],
      'SHOP': ['APARTMENT', 'VILLA', 'LAND', 'GARDEN'],
      'COMMERCIAL': ['APARTMENT', 'VILLA', 'LAND', 'GARDEN'],
      'OFFICE': ['VILLA', 'LAND', 'GARDEN'],
      'LAND': ['APARTMENT', 'SHOP', 'COMMERCIAL', 'OFFICE'],
      'GARDEN': ['APARTMENT', 'SHOP', 'COMMERCIAL', 'OFFICE'],
    };
    if (incompatiblePairs[requirement.propertyType]?.includes(property.propertyType)) {
      phase1Passed = false;
      hardFailReasons.push(`نوع ملک: درخواست ${requirement.propertyType}، ملک ${property.propertyType}`);
    }
  }

  // 2. Budget hard ceiling (max 25% over for soft match)
  if (requirement.requirementType === 'RENT' && property.rentalInfo) {
    const propMortgage = Number(property.rentalInfo.mortgageAmount);
    const propRent = Number(property.rentalInfo.rentAmount);
    if (requirement.maxMortgage && propMortgage > Number(requirement.maxMortgage) * 1.25) {
      phase1Passed = false;
      hardFailReasons.push(`رهن: ${propMortgage} بسیار بیشتر از حداکثر ${Number(requirement.maxMortgage)}`);
    }
    if (requirement.maxRent && propRent > Number(requirement.maxRent) * 1.25) {
      phase1Passed = false;
      hardFailReasons.push(`اجاره: ${propRent} بسیار بیشتر از حداکثر ${Number(requirement.maxRent)}`);
    }
  } else if (requirement.requirementType === 'BUY' && property.saleInfo) {
    const propPrice = Number(property.saleInfo.totalPrice);
    if (requirement.maxBuyBudget && propPrice > Number(requirement.maxBuyBudget) * 1.25) {
      phase1Passed = false;
      hardFailReasons.push(`قیمت: ${propPrice} بسیار بیشتر از حداکثر ${Number(requirement.maxBuyBudget)}`);
    }
  }

  // 3. Required amenities
  if (requirement.parkingRequired && !property.hasParking) {
    phase1Passed = false;
    hardFailReasons.push('پارکینگ: الزامی، ملک بدون پارکینگ');
  }
  if (requirement.elevatorRequired && !property.hasElevator) {
    phase1Passed = false;
    hardFailReasons.push('آسانسور: الزامی، ملک بدون آسانسور');
  }
  if (requirement.storageRequired && !property.hasStorage) {
    phase1Passed = false;
    hardFailReasons.push('انباری: الزامی، ملک بدون انباری');
  }
  if (requirement.balconyRequired && !property.hasBalcony) {
    phase1Passed = false;
    hardFailReasons.push('بالکن: الزامی، ملک بدون بالکن');
  }

  // 4. Unacceptable items
  if (requirement.unacceptableItems && property.otherFeatures) {
    const unacceptable = requirement.unacceptableItems.split(',').map((f: string) => f.trim());
    const propFeatures = property.otherFeatures.split(',').map((f: string) => f.trim());
    for (const item of unacceptable) {
      if (propFeatures.includes(item)) {
        phase1Passed = false;
        hardFailReasons.push(`موارد غیرقابل قبول: ${item} در ملک وجود دارد`);
      }
    }
  }

  if (!phase1Passed) {
    return {
      propertyId: property.id, propertyCode: property.code, propertyTitle: property.title,
      matchScore: 0, matchedCriteria: [], unmatchedCriteria: hardFailReasons,
      matchReason: `شرایط الزامی برآورده نشده: ${hardFailReasons.join('، ')}`,
      phase1Passed: false, details,
      riskAssessment: { overallRisk: 100, factors: [{ factor: 'شرایط الزامی', level: 'high', detail: hardFailReasons.join('، ') }], mitigationSuggestions: [] },
      marketAnalysis: { pricePerSqm: null, regionAvgPricePerSqm: null, pricePosition: null, pricePositionPercent: null, investmentScore: 0, rentalYield: null, marketTrend: 'neutral', priceForecast: 'stable', supplyDemandIndex: 50, liquidityScore: 50 },
      affordability: { budgetUtilization: 0, negotiationMargin: 0, budgetVerdict: 'over_budget', totalCostEstimate: null, monthlyCostEstimate: null, costProjection: null, downPaymentRatio: null },
      dealProbability: { probability: 0, factors: [], recommendation: 'not_recommended', timeToClose: 'months', closingFactors: [] },
      lifestyleCompatibility: { score: 0, familyCompat: 'unknown', petCompat: 'unknown', singleCompat: 'unknown', seniorCompat: 'unknown', details: [] },
      smartInsights: [{ type: 'warning', title: 'عدم تطابق الزامی', detail: hardFailReasons.join('، '), icon: 'XCircle', priority: 'high' }],
      criteriaBreakdown: [],
      neighborhoodQuality: { score: 0, infrastructure: 0, accessibility: 0, amenities: 0, safety: 0, details: [] },
      structuralQuality: { score: 0, buildingAge: 0, renovationStatus: 0, materialQuality: 0, maintenanceLevel: 0, details: [] },
      accessibilityScore: { score: 0, elderlyFriendly: false, wheelchairAccessible: false, parkingConvenience: 0, publicTransport: 0, details: [] },
      environmentalAnalysis: { score: 0, noiseLevel: 'medium', airQuality: 'moderate', greenSpaceProximity: false, details: [] },
      legalCompliance: { score: 0, deedStatus: 'unknown', permitStatus: 'unknown', zoningCompliance: 'unknown', details: [] },
      investmentPotential: { score: 0, rentalYield: null, appreciationPotential: 'low', roiProjection: null, riskAdjustedReturn: 0, details: [] },
      emotionalAppeal: { score: 0, naturalLight: 0, view: 0, privacy: 0, comfort: 0, details: [] },
      commuteAnalysis: { score: 0, cityCenter: 0, mainRoads: 0, publicTransport: 0, details: [] },
      competitiveness: { score: 0, similarListings: 0, avgCompetitorPrice: null, priceAdvantage: null, demandLevel: 'low', details: [] },
      comparativeRank: 0, comparativePercentile: 0, futureValueProjection: null,
    };
  }

  // ═══════════════════════════════════════════════════════
  //  PHASE 2: MULTI-DIMENSIONAL SCORING (enhanced)
  // ═══════════════════════════════════════════════════════
  const matchedCriteria: string[] = [];
  const unmatchedCriteria: string[] = [];
  let totalWeightedScore = 0;
  let totalWeight = 0;

  // ── 1. REGION MATCH ──
  const regionMatch = reqRegionIds.length === 0 || reqRegionIds.includes(property.regionId);
  const regionProximity = regionMatch ? 1.0 : 0;
  const regionScore = regionMatch ? 100 : 0;
  details.region = {
    matched: regionMatch, score: regionScore, weight: reqRegionIds.length > 0 ? (weights.region || 12) : 0,
    reason: regionMatch ? 'منطقه در لیست مناطق درخواستی قرار دارد' : `منطقه ملک (${property.region?.name || property.regionId}) خارج از مناطق درخواستی`,
    proximity: regionProximity, valueActual: property.region?.name, valueDesired: reqRegionIds.length > 0 ? 'مناطق درخواستی' : 'بدون محدودیت', category: 'location',
  };
  totalWeight += details.region.weight;
  totalWeightedScore += details.region.score * (details.region.weight / 100);
  if (regionMatch) matchedCriteria.push('منطقه'); else unmatchedCriteria.push('منطقه');

  // ── 2. NEIGHBORHOOD MATCH ──
  const neighborhoodMatch = reqNeighborhoodIds.length === 0 || (property.neighborhoodId !== null && reqNeighborhoodIds.includes(property.neighborhoodId));
  const neighborhoodScore = neighborhoodMatch ? 100 : (reqNeighborhoodIds.length > 0 ? 25 : 0);
  details.neighborhood = {
    matched: neighborhoodMatch, score: neighborhoodScore, weight: reqNeighborhoodIds.length > 0 ? (weights.neighborhood || 10) : 0,
    reason: neighborhoodMatch ? 'محله در لیست محلات درخواستی قرار دارد' : 'محله خارج از محلات درخواستی',
    proximity: neighborhoodMatch ? 1.0 : 0.25, valueActual: property.neighborhood?.name || 'نامشخص', valueDesired: reqNeighborhoodIds.length > 0 ? 'محلات درخواستی' : 'بدون محدودیت', category: 'location',
  };
  totalWeight += details.neighborhood.weight;
  totalWeightedScore += details.neighborhood.score * (details.neighborhood.weight / 100);
  if (neighborhoodMatch) matchedCriteria.push('محله'); else if (reqNeighborhoodIds.length > 0) unmatchedCriteria.push('محله');

  // ── 3. BUDGET MATCH ──
  let budgetProximity = 1.0;
  let budgetReason = 'بودجه مطابق است';
  let budgetUtilization = 0;
  let negotiationMargin = 0;

  if (requirement.requirementType === 'RENT' && property.rentalInfo) {
    const propMortgage = Number(property.rentalInfo.mortgageAmount);
    const propRent = Number(property.rentalInfo.rentAmount);
    const mortgageProx = proximityScoreBigInt(property.rentalInfo.mortgageAmount, requirement.minMortgage, requirement.maxMortgage);
    const rentProx = proximityScoreBigInt(property.rentalInfo.rentAmount, requirement.minRent, requirement.maxRent);
    budgetProximity = (mortgageProx * 0.6 + rentProx * 0.4);
    if (requirement.maxMortgage && Number(requirement.maxMortgage) > 0) {
      budgetUtilization = propMortgage / Number(requirement.maxMortgage);
      negotiationMargin = Math.max(0, (Number(requirement.maxMortgage) - propMortgage) / Number(requirement.maxMortgage));
    }
    if (budgetProximity >= 1.0) budgetReason = 'رهن و اجاره در محدوده بودجه';
    else if (budgetProximity >= 0.7) budgetReason = `نزدیک به بودجه — رهن: ${propMortgage.toLocaleString('fa-IR')}، اجاره: ${propRent.toLocaleString('fa-IR')}`;
    else budgetReason = `خارج از بودجه — رهن: ${propMortgage.toLocaleString('fa-IR')}، اجاره: ${propRent.toLocaleString('fa-IR')}`;
  } else if (requirement.requirementType === 'BUY' && property.saleInfo) {
    const propPrice = Number(property.saleInfo.totalPrice);
    budgetProximity = proximityScoreBigInt(property.saleInfo.totalPrice, requirement.minBuyBudget, requirement.maxBuyBudget);
    if (requirement.maxBuyBudget && Number(requirement.maxBuyBudget) > 0) {
      budgetUtilization = propPrice / Number(requirement.maxBuyBudget);
      negotiationMargin = Math.max(0, (Number(requirement.maxBuyBudget) - propPrice) / Number(requirement.maxBuyBudget));
    }
    if (budgetProximity >= 1.0) budgetReason = 'قیمت در محدوده بودجه';
    else if (budgetProximity >= 0.7) budgetReason = `قیمت نزدیک به بودجه — ${propPrice.toLocaleString('fa-IR')}`;
    else budgetReason = `قیمت خارج از بودجه — ${propPrice.toLocaleString('fa-IR')}`;
  }

  const budgetScore = Math.round(budgetProximity * 100);
  details.budget = { matched: budgetProximity >= 1.0, score: budgetScore, weight: weights.budget || 16, reason: budgetReason, proximity: budgetProximity, category: 'budget' };
  totalWeight += details.budget.weight;
  totalWeightedScore += details.budget.score * (details.budget.weight / 100);
  if (budgetProximity >= 1.0) matchedCriteria.push('بودجه');
  else if (budgetProximity >= 0.7) matchedCriteria.push('بودجه (نزدیک)');
  else unmatchedCriteria.push('بودجه');

  // ── 4. AREA MATCH ──
  let areaProximity = 1.0;
  let areaReason = 'متراژ مطابق است';
  if (property.buildingArea) {
    areaProximity = proximityScore(property.buildingArea, requirement.minArea, requirement.maxArea);
    if (areaProximity >= 1.0) areaReason = `متراژ ${property.buildingArea} متر — در محدوده درخواستی`;
    else if (areaProximity >= 0.7) areaReason = `متراژ ${property.buildingArea} متر — نزدیک به محدوده درخواستی`;
    else areaReason = `متراژ ${property.buildingArea} متر — خارج از محدوده درخواستی`;
  }
  const hasAreaReq = requirement.minArea !== null || requirement.maxArea !== null;
  details.area = { matched: areaProximity >= 1.0, score: Math.round(areaProximity * 100), weight: hasAreaReq ? (weights.area || 10) : 0, reason: areaReason, proximity: areaProximity, valueActual: property.buildingArea ? `${property.buildingArea} متر` : 'نامشخص', valueDesired: hasAreaReq ? `${requirement.minArea || '—'} تا ${requirement.maxArea || '—'} متر` : 'بدون محدودیت', category: 'physical' };
  totalWeight += details.area.weight;
  totalWeightedScore += details.area.score * (details.area.weight / 100);
  if (areaProximity >= 1.0) matchedCriteria.push('متراژ');
  else if (areaProximity >= 0.7) matchedCriteria.push('متراژ (نزدیک)');
  else if (hasAreaReq) unmatchedCriteria.push('متراژ');

  // ── 5. BEDROOMS MATCH ──
  let bedroomProximity = 1.0;
  let bedroomReason = 'تعداد خواب مطابق است';
  if (property.bedrooms !== null) {
    bedroomProximity = proximityScore(property.bedrooms, requirement.minBedrooms, requirement.maxBedrooms);
    if (bedroomProximity >= 1.0) bedroomReason = `${property.bedrooms} خواب — در محدوده درخواستی`;
    else if (bedroomProximity >= 0.5) bedroomReason = `${property.bedrooms} خواب — نزدیک به محدوده درخواستی`;
    else bedroomReason = `${property.bedrooms} خواب — خارج از محدوده درخواستی`;
  }
  const hasBedroomReq = requirement.minBedrooms !== null || requirement.maxBedrooms !== null;
  details.bedrooms = { matched: bedroomProximity >= 1.0, score: Math.round(bedroomProximity * 100), weight: hasBedroomReq ? (weights.bedrooms || 7) : 0, reason: bedroomReason, proximity: bedroomProximity, valueActual: property.bedrooms ? `${property.bedrooms} خواب` : 'نامشخص', valueDesired: hasBedroomReq ? `${requirement.minBedrooms || '—'} تا ${requirement.maxBedrooms || '—'} خواب` : 'بدون محدودیت', category: 'physical' };
  totalWeight += details.bedrooms.weight;
  totalWeightedScore += details.bedrooms.score * (details.bedrooms.weight / 100);
  if (bedroomProximity >= 1.0) matchedCriteria.push('خواب');
  else if (bedroomProximity >= 0.5) matchedCriteria.push('خواب (نزدیک)');
  else if (hasBedroomReq) unmatchedCriteria.push('خواب');

  // ── 6-7. PARKING & ELEVATOR ──
  const parkingMatch = !requirement.parkingRequired || property.hasParking;
  details.parking = { matched: parkingMatch, score: parkingMatch ? 100 : 0, weight: requirement.parkingRequired ? (weights.parking || 3) : 0, reason: parkingMatch ? (property.hasParking ? `${property.parkingCount || 1} پارکینگ` : 'پارکینگ الزامی نیست') : 'پارکینگ الزامی، ملک بدون پارکینگ', category: 'amenity' };
  totalWeight += details.parking.weight; totalWeightedScore += details.parking.score * (details.parking.weight / 100);
  if (parkingMatch && requirement.parkingRequired) matchedCriteria.push('پارکینگ');

  const elevatorMatch = !requirement.elevatorRequired || property.hasElevator;
  details.elevator = { matched: elevatorMatch, score: elevatorMatch ? 100 : 0, weight: requirement.elevatorRequired ? (weights.elevator || 3) : 0, reason: elevatorMatch ? (property.hasElevator ? 'آسانسور موجود' : 'آسانسور الزامی نیست') : 'آسانسور الزامی، ملک بدون آسانسور', category: 'amenity' };
  totalWeight += details.elevator.weight; totalWeightedScore += details.elevator.score * (details.elevator.weight / 100);
  if (elevatorMatch && requirement.elevatorRequired) matchedCriteria.push('آسانسور');

  // ── 8. YEAR BUILT ──
  let yearBuiltProximity = 1.0;
  let yearBuiltReason = 'سال ساخت مطابق است';
  if (property.yearBuilt) {
    const buildingAge = currentYear - property.yearBuilt;
    yearBuiltProximity = proximityScore(property.yearBuilt, requirement.minYearBuilt, requirement.maxYearBuilt);
    if (yearBuiltProximity >= 1.0) yearBuiltReason = `ساخته ${property.yearBuilt} — ${buildingAge} ساله`;
    else if (yearBuiltProximity >= 0.7) yearBuiltReason = `ساخته ${property.yearBuilt} — ${buildingAge} ساله، نزدیک`;
    else yearBuiltReason = `ساخته ${property.yearBuilt} — ${buildingAge} ساله، خارج از محدوده`;
    if (buildingAge <= 5) smartInsights.push({ type: 'strength', title: 'بنا نوین', detail: `ملک تنها ${buildingAge} ساله — ساختاری عالی`, icon: 'Building2', priority: 'medium' });
    else if (buildingAge > 25) smartInsights.push({ type: 'warning', title: 'بنا قدیمی', detail: `ملک ${buildingAge} ساله — ممکن است نیاز به بازسازی داشته باشد`, icon: 'AlertTriangle', priority: 'medium' });
  }
  const hasYearReq = requirement.minYearBuilt !== null || requirement.maxYearBuilt !== null;
  details.yearBuilt = { matched: yearBuiltProximity >= 1.0, score: Math.round(yearBuiltProximity * 100), weight: hasYearReq ? (weights.yearBuilt || 4) : 0, reason: yearBuiltReason, proximity: yearBuiltProximity, category: 'physical' };
  totalWeight += details.yearBuilt.weight; totalWeightedScore += details.yearBuilt.score * (details.yearBuilt.weight / 100);

  // ── 9-10. FLOOR & DIRECTION ──
  let floorMatch = true;
  if (requirement.allowedFloors && property.floor) {
    const allowedFloors = requirement.allowedFloors.split(',').map((f: string) => parseInt(f.trim()));
    if (!allowedFloors.includes(property.floor)) floorMatch = false;
  }
  if (requirement.disallowedFloors && property.floor) {
    const disallowedFloors = requirement.disallowedFloors.split(',').map((f: string) => parseInt(f.trim()));
    if (disallowedFloors.includes(property.floor)) floorMatch = false;
  }
  const hasFloorReq = requirement.allowedFloors || requirement.disallowedFloors;
  details.floor = { matched: floorMatch, score: floorMatch ? 100 : 0, weight: hasFloorReq ? (weights.floor || 2) : 0, reason: floorMatch ? 'طبقه مطابق' : 'طبقه خارج از محدوده', category: 'physical' };
  totalWeight += details.floor.weight; totalWeightedScore += details.floor.score * (details.floor.weight / 100);

  let directionMatch = true;
  if (requirement.preferredDirections && property.direction) {
    const preferredDirs = requirement.preferredDirections.split(',').map((d: string) => d.trim());
    if (!preferredDirs.includes(property.direction)) directionMatch = false;
  }
  const hasDirectionReq = !!requirement.preferredDirections;
  details.direction = { matched: directionMatch, score: directionMatch ? 100 : 0, weight: hasDirectionReq ? (weights.direction || 2) : 0, reason: directionMatch ? 'جهت مطابق' : 'جهت خارج از جهت‌های مطلوب', category: 'physical' };
  totalWeight += details.direction.weight; totalWeightedScore += details.direction.score * (details.direction.weight / 100);

  // ── 11. AMENITIES MATCH ──
  const otherMatched: string[] = [];
  const otherUnmatched: string[] = [];
  if (requirement.preferredFeatures && property.otherFeatures) {
    const preferred = requirement.preferredFeatures.split(',').map((f: string) => f.trim());
    const propFeatures = property.otherFeatures.split(',').map((f: string) => f.trim());
    for (const pref of preferred) {
      if (propFeatures.includes(pref)) otherMatched.push(pref);
      else otherUnmatched.push(pref);
    }
  }
  const amenityTotal = otherMatched.length + otherUnmatched.length;
  const amenityScore = amenityTotal > 0 ? Math.round((otherMatched.length / amenityTotal) * 100) : 100;
  details.amenities = { matched: otherUnmatched.length === 0, score: amenityScore, weight: amenityTotal > 0 ? (weights.amenities || 3) : 0, reason: amenityTotal > 0 ? (otherMatched.length > 0 ? `امکانات مطلوب: ${otherMatched.join('، ')}` : 'امکانات مطلوب وجود ندارد') : 'امکانات خاصی درخواست نشده', category: 'amenity' };
  totalWeight += details.amenities.weight; totalWeightedScore += details.amenities.score * (details.amenities.weight / 100);

  // ── 12. LIFESTYLE COMPATIBILITY ──
  const lifestyleDetails: string[] = [];
  let lifestyleScore = 100;
  let familyCompat: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown' = 'unknown';
  let petCompat: 'allowed' | 'not_allowed' | 'unknown' = 'unknown';
  let singleCompat: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown' = 'unknown';
  let seniorCompat: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown' = 'unknown';

  if (requirement.familyOrSingle === 'family' || (requirement.occupantCount && requirement.occupantCount > 2)) {
    if (property.rentalInfo?.onlyFamily) { familyCompat = 'excellent'; lifestyleDetails.push('ملک فقط خانواده'); }
    else if (property.rentalInfo?.singlesAllowed === false) { familyCompat = 'good'; lifestyleDetails.push('مناسب خانواده'); }
    else { familyCompat = 'good'; }
    if (property.bedrooms && property.bedrooms >= 2) lifestyleDetails.push(`${property.bedrooms} خواب — مناسب خانواده`);
    else if (property.bedrooms === 1) { lifestyleScore -= 20; familyCompat = 'fair'; lifestyleDetails.push('تنها ۱ خواب — برای خانواده کافی نیست'); }
  } else if (requirement.familyOrSingle === 'single') {
    if (property.rentalInfo?.singlesAllowed) { singleCompat = 'excellent'; lifestyleDetails.push('مجاز به مجردها'); }
    else if (property.rentalInfo?.onlyFamily) { singleCompat = 'poor'; lifestyleScore -= 40; lifestyleDetails.push('فقط خانواده — برای مجرد مناسب نیست'); }
    else { singleCompat = 'good'; }
  }

  // Senior compatibility
  if (property.floor !== null && property.floor <= 2 && property.hasElevator) {
    seniorCompat = 'excellent'; lifestyleDetails.push('طبقه پایین با آسانسور — مناسب سالمندان');
  } else if (property.floor === 1) {
    seniorCompat = 'good'; lifestyleDetails.push('طبقه همکف — مناسب سالمندان');
  } else if (property.floor && property.floor > 3 && !property.hasElevator) {
    seniorCompat = 'poor'; lifestyleDetails.push('طبقه بالا بدون آسانسور — نامناسب برای سالمندان');
  }

  if (requirement.petAllowed) {
    if (property.rentalInfo?.petAllowed) { petCompat = 'allowed'; lifestyleDetails.push('حیوان خانگی مجاز'); }
    else if (property.rentalInfo) { petCompat = 'not_allowed'; lifestyleScore -= 25; lifestyleDetails.push('حیوان خانگی مجاز نیست'); }
  }
  if (requirement.convertible && property.rentalInfo?.convertible) { lifestyleDetails.push('تبدیل‌شدنی'); lifestyleScore += 5; }

  details.lifestyle = { matched: lifestyleScore >= 70, score: Math.max(0, Math.min(100, lifestyleScore)), weight: weights.lifestyle || 3, reason: lifestyleDetails.length > 0 ? lifestyleDetails.join(' | ') : 'تطابق سبک زندگی بررسی نشده', category: 'lifestyle' };
  totalWeight += details.lifestyle.weight; totalWeightedScore += details.lifestyle.score * (details.lifestyle.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  NEW: NEIGHBORHOOD QUALITY ANALYSIS
  // ═══════════════════════════════════════════════════════
  const nqDetails: string[] = [];
  // Get regional data for this property's region
  const sameRegionProperties = regionalAvgPrices[property.regionId];
  // Base score derived from actual market data — higher property count & higher prices = better neighborhood
  const regionPropertyCount = sameRegionProperties?.count || 0;
  const regionAvgPrice = sameRegionProperties?.avgPricePerSqm || 0;
  let nqScore = 45; // start lower, build up from real data
  let nqInfrastructure = 45;
  let nqAccessibility = 45;
  let nqAmenities = 45;
  let nqSafety = 50;

  // Property density in region indicates better infrastructure
  if (regionPropertyCount >= 20) { nqScore += 15; nqInfrastructure += 20; nqAccessibility += 15; nqAmenities += 10; nqDetails.push('منطقه با تراکم بالا — زیرساخت خوب'); }
  else if (regionPropertyCount >= 10) { nqScore += 10; nqInfrastructure += 12; nqAccessibility += 10; nqAmenities += 5; nqDetails.push('منطقه با تراکم متوسط'); }
  else if (regionPropertyCount >= 3) { nqScore += 5; nqInfrastructure += 5; nqAccessibility += 5; nqDetails.push('منطقه با تراکم کم'); }

  // Higher average price per sqm indicates better neighborhood quality
  if (regionAvgPrice > 0) {
    if (regionAvgPrice >= 50000000) { nqScore += 20; nqAmenities += 20; nqSafety += 15; nqInfrastructure += 10; nqDetails.push('منطقه اعیان‌نشین — امکانات بالا'); }
    else if (regionAvgPrice >= 30000000) { nqScore += 15; nqAmenities += 15; nqSafety += 10; nqInfrastructure += 5; nqDetails.push('منطقه با امکانات خوب'); }
    else if (regionAvgPrice >= 15000000) { nqScore += 10; nqAmenities += 10; nqSafety += 5; nqDetails.push('منطقه متوسط'); }
    else { nqScore += 5; nqDetails.push('منطقه اقتصادی'); }
  }

  // Region-based quality estimation (supplementary)
  const regionName = property.region?.name || '';
  if (regionName.includes('ولیعصر') || regionName.includes('منظریه')) {
    nqScore += 5; nqInfrastructure += 5; nqAccessibility += 5; nqAmenities += 5; nqSafety += 5;
    nqDetails.push('منطقه با امکانات بالا و زیرساخت عالی');
  } else if (regionName.includes('آبرسان')) {
    nqScore += 3; nqInfrastructure += 3; nqAccessibility += 3; nqAmenities += 3; nqSafety += 3;
    nqDetails.push('منطقه با امکانات خوب');
  }

  // Proximity to amenities
  if (property.address) {
    if (property.address.includes('بازار') || property.address.includes('میدان')) { nqAmenities += 10; nqDetails.push('نزدیک مرکز خرید'); }
    if (property.address.includes('پارک') || property.address.includes('بوستان')) { nqAmenities += 10; nqDetails.push('نزدیک فضای سبز'); }
  }

  // Has elevator = better building infrastructure in area
  if (property.hasElevator) { nqInfrastructure += 5; }
  // Has parking = area has parking infrastructure
  if (property.hasParking) { nqInfrastructure += 3; }

  nqScore = Math.min(100, nqScore);
  nqInfrastructure = Math.min(100, nqInfrastructure);
  nqAccessibility = Math.min(100, nqAccessibility);
  nqAmenities = Math.min(100, nqAmenities);
  nqSafety = Math.min(100, nqSafety);

  details.neighborhoodQuality = { matched: nqScore >= 60, score: nqScore, weight: weights.neighborhoodQuality || 3, reason: nqDetails.length > 0 ? nqDetails.join(' | ') : 'کیفیت محله متوسط', proximity: nqScore / 100, category: 'quality' };
  totalWeight += details.neighborhoodQuality.weight; totalWeightedScore += details.neighborhoodQuality.score * (details.neighborhoodQuality.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  NEW: STRUCTURAL QUALITY ANALYSIS
  // ═══════════════════════════════════════════════════════
  const sqDetails: string[] = [];
  let sqScore = 40; // start lower, build from real property data
  let sqBuildingAge = 50;
  let sqRenovation = 40;
  let sqMaterial = 50;
  let sqMaintenance = 50;

  if (property.yearBuilt) {
    const age = currentYear - property.yearBuilt;
    if (age <= 5) { sqScore += 35; sqBuildingAge = 95; sqMaterial = 90; sqMaintenance = 90; sqDetails.push('بنا نوین — ساختاری عالی'); }
    else if (age <= 10) { sqScore += 25; sqBuildingAge = 80; sqMaterial = 80; sqMaintenance = 80; sqDetails.push('بنا نسبتاً جدید'); }
    else if (age <= 20) { sqScore += 15; sqBuildingAge = 65; sqDetails.push('بنا با عمر متوسط'); }
    else if (age <= 30) { sqScore += 5; sqBuildingAge = 45; sqDetails.push('بنا قدیمی — نیاز به بررسی'); }
    else { sqScore -= 5; sqBuildingAge = 25; sqDetails.push('بنا بسیار قدیمی — نیاز به بازسازی'); }
  } else {
    // No year built data — assume moderate
    sqScore += 15;
  }

  if (property.isRenovated) { sqScore += 15; sqRenovation = 90; sqDetails.push('بازسازی شده — وضعیت بهتر'); }
  else { sqRenovation = 40; }

  if (property.buildingFacade) {
    if (property.buildingFacade.includes('سنگی')) { sqMaterial += 15; sqScore += 5; sqDetails.push('نمای سنگی — متری باکیفیت'); }
    else if (property.buildingFacade.includes('شیشه‌ای')) { sqMaterial += 10; sqScore += 3; sqDetails.push('نمای شیشه‌ای — مدرن'); }
    else if (property.buildingFacade.includes('آجری')) { sqMaterial += 5; sqDetails.push('نمای آجری'); }
  }
  if (property.hasCabinet && property.hasFaucets) { sqMaintenance += 15; sqScore += 3; sqDetails.push('کابینت و شیرآلات — نگهداری خوب'); }
  if (property.hasCabinet) { sqMaintenance += 5; }
  if (property.hasFaucets) { sqMaintenance += 5; }
  if (property.heatingType) { sqMaintenance += 5; sqDetails.push(`سیستم گرمایش: ${property.heatingType}`); }
  if (property.coolingType) { sqMaintenance += 5; sqDetails.push(`سیستم سرمایش: ${property.coolingType}`); }
  if (property.floorCount && property.floorCount >= 5) { sqMaterial += 5; sqDetails.push('ساختمان چندطبقه — ساختار محکم'); }
  if (property.buildingArea && property.buildingArea >= 120) { sqScore += 3; sqDetails.push('متراژ بزرگ — ارزش ساختاری'); }

  sqScore = Math.max(0, Math.min(100, sqScore));
  details.structuralQuality = { matched: sqScore >= 60, score: sqScore, weight: weights.structuralQuality || 3, reason: sqDetails.length > 0 ? sqDetails.join(' | ') : 'کیفیت ساختاری متوسط', proximity: sqScore / 100, category: 'quality' };
  totalWeight += details.structuralQuality.weight; totalWeightedScore += details.structuralQuality.score * (details.structuralQuality.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  NEW: ACCESSIBILITY ANALYSIS
  // ═══════════════════════════════════════════════════════
  const accDetails: string[] = [];
  let accScore = 35; // start lower, build from real data
  const elderlyFriendly = property.floor !== null && property.floor <= 2 && !!property.hasElevator;
  const wheelchairAccessible = property.floor === 1 || !!property.hasElevator;
  let parkingConvenience = 30;
  let publicTransport = 40;

  // Floor accessibility — real data
  if (property.floor === 1) { accScore += 15; accDetails.push('طبقه همکف — دسترسی عالی'); }
  else if (property.floor && property.floor <= 3 && property.hasElevator) { accScore += 12; accDetails.push('طبقه پایین با آسانسور'); }
  else if (property.hasElevator) { accScore += 8; accDetails.push('آسانسور موجود'); }
  else if (property.floor && property.floor > 3) { accScore -= 5; accDetails.push('طبقه بالا بدون آسانسور'); }

  if (elderlyFriendly) { accScore += 10; accDetails.push('مناسب سالمندان'); }
  if (wheelchairAccessible) { accScore += 8; accDetails.push('دسترسی ویلچر'); }

  // Parking — real data
  if (property.hasParking) { accScore += 10; parkingConvenience = 70; accDetails.push('پارکینگ موجود'); }
  if (property.hasParking && property.parkingCount >= 2) { parkingConvenience = 95; accScore += 5; accDetails.push('پارکینگ چندگانه'); }
  if (!property.hasParking && property.propertyType !== 'LAND') { parkingConvenience = 20; accScore -= 3; }

  // Passage width — real data
  if (property.passageWidth) {
    const width = parseInt(property.passageWidth);
    if (width >= 8) { accScore += 8; publicTransport = 80; parkingConvenience += 10; accDetails.push('خیابان بسیار وسیع'); }
    else if (width >= 6) { accScore += 5; publicTransport = 70; accDetails.push('خیابان وسیع'); }
    else if (width >= 4) { accScore += 2; publicTransport = 55; }
  }

  // Region accessibility — real data
  if (regionPropertyCount >= 15) { publicTransport += 15; accScore += 3; accDetails.push('منطقه با دسترسی عمومی خوب'); }
  else if (regionPropertyCount >= 5) { publicTransport += 8; }

  accScore = Math.min(100, accScore);
  details.accessibility = { matched: accScore >= 60, score: accScore, weight: weights.accessibility || 2, reason: accDetails.length > 0 ? accDetails.join(' | ') : 'دسترسی متوسط', proximity: accScore / 100, category: 'accessibility' };
  totalWeight += details.accessibility.weight; totalWeightedScore += details.accessibility.score * (details.accessibility.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  NEW: ENVIRONMENTAL ANALYSIS
  // ═══════════════════════════════════════════════════════
  const envDetails: string[] = [];
  let envScore = 45; // start lower, build from real data
  let noiseLevel: 'low' | 'medium' | 'high' = 'medium';
  let airQuality: 'good' | 'moderate' | 'poor' = 'moderate';
  let greenSpaceProximity = false;

  // Address-based analysis
  if (property.address) {
    if (property.address.includes('پارک') || property.address.includes('بوستان') || property.address.includes('باغ')) {
      greenSpaceProximity = true; envScore += 15; airQuality = 'good'; envDetails.push('نزدیک فضای سبز');
    }
    if (property.address.includes('بازار') || property.address.includes('میدان') || property.address.includes('مجتمع')) {
      noiseLevel = 'high'; envScore -= 10; envDetails.push('منطقه شلوغ — صدای بیشتر');
    }
    if (property.address.includes('خیابان اصلی') || property.address.includes('بزرگراه')) {
      noiseLevel = 'high'; airQuality = 'moderate'; envScore -= 5; envDetails.push('نزدیک خیابان اصلی');
    }
    if (property.address.includes('کوچه') || property.address.includes('بن‌بست')) {
      noiseLevel = 'low'; envScore += 10; airQuality = 'good'; envDetails.push('محیط آرام');
    }
  }

  // Property features that affect environment
  if (property.hasBalcony) { envScore += 5; envDetails.push('بالکن — فضای باز شخصی'); }
  if (property.direction === 'NORTH' || property.direction === 'NORTH_SOUTH') { envScore += 5; envDetails.push('نورگیر شمالی — هوای بهتر'); }
  if (property.propertyType === 'VILLA' || property.propertyType === 'YARD_HOUSE') { envScore += 8; envDetails.push('ملک حیاط‌دار — فضای سبز شخصی'); }
  if (property.hasYard) { envScore += 5; envDetails.push('حیاط — فضای باز'); }

  // Region density affects environment
  if (regionPropertyCount >= 20) { envScore -= 3; if (noiseLevel === 'medium') noiseLevel = 'high'; }
  else if (regionPropertyCount <= 5) { envScore += 5; if (noiseLevel === 'medium') noiseLevel = 'low'; }

  envScore = Math.max(0, Math.min(100, envScore));
  details.environmental = { matched: envScore >= 60, score: envScore, weight: weights.environmental || 2, reason: envDetails.length > 0 ? envDetails.join(' | ') : 'محیط متوسط', proximity: envScore / 100, category: 'environmental' };
  totalWeight += details.environmental.weight; totalWeightedScore += details.environmental.score * (details.environmental.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  MARKET ANALYSIS (enhanced)
  // ═══════════════════════════════════════════════════════
  let pricePerSqm: number | null = null;
  let regionAvgPricePerSqm: number | null = null;
  let pricePosition: 'below_market' | 'at_market' | 'above_market' | null = null;
  let pricePositionPercent: number | null = null;
  let investmentScore = 50;
  let rentalYield: number | null = null;
  let marketTrend: 'favorable' | 'neutral' | 'unfavorable' = 'neutral';
  let priceForecast: 'appreciating' | 'stable' | 'depreciating' = 'stable';
  let supplyDemandIndex = 50;
  let liquidityScore = 60;

  if (property.saleInfo && Number(property.saleInfo.pricePerSqm) > 0) {
    pricePerSqm = Number(property.saleInfo.pricePerSqm);
    const regionData = regionalAvgPrices[property.regionId];
    if (regionData && regionData.avgPricePerSqm > 0) {
      regionAvgPricePerSqm = regionData.avgPricePerSqm;
      pricePositionPercent = ((pricePerSqm - regionAvgPricePerSqm) / regionAvgPricePerSqm) * 100;
      if (pricePositionPercent < -10) { pricePosition = 'below_market'; investmentScore = 80; priceForecast = 'appreciating'; smartInsights.push({ type: 'opportunity', title: 'قیمت زیر بازار', detail: `${Math.abs(pricePositionPercent).toFixed(0)}٪ کمتر از میانگین — فرصت`, icon: 'TrendingDown', priority: 'high' }); }
      else if (pricePositionPercent > 10) { pricePosition = 'above_market'; investmentScore = 30; priceForecast = 'depreciating'; }
      else { pricePosition = 'at_market'; investmentScore = 55; }
    }
  }

  if (property.rentalInfo && property.saleInfo && Number(property.saleInfo.totalPrice) > 0) {
    const annualRent = Number(property.rentalInfo.rentAmount) * 12;
    const totalPrice = Number(property.saleInfo.totalPrice);
    if (totalPrice > 0) {
      rentalYield = (annualRent / totalPrice) * 100;
      if (rentalYield > 5) { investmentScore = Math.min(100, investmentScore + 20); marketTrend = 'favorable'; supplyDemandIndex = 75; smartInsights.push({ type: 'opportunity', title: 'بازده اجاره بالا', detail: `${rentalYield.toFixed(1)}٪ بازده سالانه`, icon: 'TrendingUp', priority: 'high' }); }
      else if (rentalYield < 2) { marketTrend = 'unfavorable'; supplyDemandIndex = 35; }
    }
  }

  // For rental properties without saleInfo, estimate pricePerSqm from mortgage
  if (!pricePerSqm && property.rentalInfo && property.buildingArea && property.buildingArea > 0) {
    const mortgage = Number(property.rentalInfo.mortgageAmount);
    if (mortgage > 0) {
      // Estimate price per sqm from mortgage (mortgage is typically 60-80% of total price)
      pricePerSqm = Math.round((mortgage / 0.7) / property.buildingArea);
      const regionData = regionalAvgPrices[property.regionId];
      if (regionData && regionData.avgPricePerSqm > 0) {
        regionAvgPricePerSqm = regionData.avgPricePerSqm;
        pricePositionPercent = ((pricePerSqm - regionAvgPricePerSqm) / regionAvgPricePerSqm) * 100;
        if (pricePositionPercent < -10) { pricePosition = 'below_market'; investmentScore = 75; }
        else if (pricePositionPercent > 10) { pricePosition = 'above_market'; investmentScore = 35; }
        else { pricePosition = 'at_market'; investmentScore = 55; }
      }
      // Estimate rental yield from mortgage/rent ratio
      const annualRent = Number(property.rentalInfo.rentAmount) * 12;
      const estimatedTotalPrice = mortgage / 0.7;
      if (estimatedTotalPrice > 0) {
        rentalYield = (annualRent / estimatedTotalPrice) * 100;
      }
    }
  }

  // Liquidity estimation
  if (property.propertyType === 'APARTMENT') liquidityScore = 80;
  else if (property.propertyType === 'VILLA') liquidityScore = 60;
  else if (property.propertyType === 'LAND') liquidityScore = 40;
  else liquidityScore = 55;

  details.market = { matched: investmentScore >= 50, score: investmentScore, weight: weights.market || 3, reason: pricePosition === 'below_market' ? 'قیمت زیر میانگین' : pricePosition === 'above_market' ? 'قیمت بالاتر از میانگین' : 'قیمت نزدیک به میانگین', proximity: investmentScore / 100, category: 'market' };
  totalWeight += details.market.weight; totalWeightedScore += details.market.score * (details.market.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  RISK ASSESSMENT (enhanced)
  // ═══════════════════════════════════════════════════════
  const riskFactors: { factor: string; level: 'low' | 'medium' | 'high'; detail: string }[] = [];
  const mitigationSuggestions: string[] = [];
  let overallRisk = 0;

  if (property.yearBuilt) {
    const age = currentYear - property.yearBuilt;
    if (age > 30) { riskFactors.push({ factor: 'سن بنا', level: 'high', detail: `${age} ساله — ریسک ساختاری` }); overallRisk += 30; mitigationSuggestions.push('بررسی فنی ساختمان توسط مهندس'); }
    else if (age > 20) { riskFactors.push({ factor: 'سن بنا', level: 'medium', detail: `${age} ساله — نیاز به بررسی` }); overallRisk += 15; }
  }
  if (property.rentalInfo?.fileStatus && !['AVAILABLE', 'UNDER_REVIEW'].includes(property.rentalInfo.fileStatus)) { riskFactors.push({ factor: 'وضعیت پرونده', level: 'medium', detail: `وضعیت: ${property.rentalInfo.fileStatus}` }); overallRisk += 15; mitigationSuggestions.push('پیگیری وضعیت پرونده'); }
  if (property.saleInfo?.fileStatus && !['AVAILABLE', 'UNDER_REVIEW'].includes(property.saleInfo.fileStatus)) { riskFactors.push({ factor: 'وضعیت پرونده فروش', level: 'medium', detail: `وضعیت: ${property.saleInfo.fileStatus}` }); overallRisk += 15; }
  if (property.saleInfo?.deedType) {
    const riskyDeeds = ['POWER_OF_ATTORNEY', 'PROMISSORY', 'SIX_DANG'];
    if (riskyDeeds.includes(property.saleInfo.deedType)) { riskFactors.push({ factor: 'نوع سند', level: 'high', detail: `سند ${property.saleInfo.deedType} — ریسک حقوقی` }); overallRisk += 25; mitigationSuggestions.push('مشاوره حقوقی قبل از معامله'); smartInsights.push({ type: 'warning', title: 'ریسک سند', detail: 'نوع سند نیاز به بررسی حقوقی', icon: 'ShieldAlert', priority: 'high' }); }
  }
  if (budgetUtilization > 0.95) { riskFactors.push({ factor: 'بودجه', level: 'medium', detail: 'بیش از ۹۵٪ بودجه مصرف می‌شود' }); overallRisk += 10; }
  if (property.occupancyStatus === 'TENANT_OCCUPIED') { riskFactors.push({ factor: 'وضعیت سکونت', level: 'medium', detail: 'ملک مستأجر دارد — نیاز به تخلیه' }); overallRisk += 10; mitigationSuggestions.push('بررسی قرارداد مستأجر فعلی'); }
  if (!property.hasParking && property.propertyType !== 'LAND') { overallRisk += 5; mitigationSuggestions.push('بررسی امکان پارک در اطراف'); }

  overallRisk = Math.min(100, overallRisk);
  const riskScore = Math.max(0, 100 - overallRisk);
  details.risk = { matched: overallRisk < 30, score: riskScore, weight: weights.risk || 3, reason: overallRisk < 20 ? 'ریسک پایین' : overallRisk < 40 ? 'ریسک متوسط' : 'ریسک بالا', proximity: riskScore / 100, category: 'risk' };
  totalWeight += details.risk.weight; totalWeightedScore += details.risk.score * (details.risk.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  LEGAL COMPLIANCE (new)
  // ═══════════════════════════════════════════════════════
  const legalDetails: string[] = [];
  let legalScore = 70;
  let deedStatus: 'clear' | 'minor_issue' | 'major_issue' | 'unknown' = 'unknown';
  let permitStatus: 'verified' | 'pending' | 'unknown' | 'issue' = 'unknown';
  let zoningCompliance: 'compliant' | 'conditional' | 'non_compliant' | 'unknown' = 'unknown';

  if (property.saleInfo?.deedType) {
    if (['SINGLE_PAGE_UNIQUE', 'BOOKLET'].includes(property.saleInfo.deedType)) { deedStatus = 'clear'; legalScore += 15; legalDetails.push('سند معتبر و تک‌برگ'); }
    else if (property.saleInfo.deedType === 'SALE_CONTRACT') { deedStatus = 'minor_issue'; legalScore += 5; legalDetails.push('قرارداد فروش — نیاز به بررسی'); }
    else { deedStatus = 'major_issue'; legalScore -= 20; legalDetails.push('نوع سند نیازمند بررسی حقوقی'); }
  }
  if (property.rentalInfo?.fileStatus === 'AVAILABLE') { permitStatus = 'verified'; legalScore += 10; }
  else if (property.rentalInfo?.fileStatus === 'UNDER_REVIEW') { permitStatus = 'pending'; legalScore += 5; legalDetails.push('پرونده در حال بررسی'); }

  legalScore = Math.max(0, Math.min(100, legalScore));
  details.legalCompliance = { matched: legalScore >= 60, score: legalScore, weight: weights.legalCompliance || 2, reason: legalDetails.length > 0 ? legalDetails.join(' | ') : 'انطباق حقوقی متوسط', proximity: legalScore / 100, category: 'legal' };
  totalWeight += details.legalCompliance.weight; totalWeightedScore += details.legalCompliance.score * (details.legalCompliance.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  INVESTMENT POTENTIAL (new)
  // ═══════════════════════════════════════════════════════
  const invDetails: string[] = [];
  let invScore = 50;
  let appreciationPotential: 'high' | 'moderate' | 'low' = 'moderate';
  let riskAdjustedReturn = 50;

  if (rentalYield && rentalYield > 5) { invScore += 20; invDetails.push('بازده اجاره بالا'); }
  if (pricePosition === 'below_market') { invScore += 15; appreciationPotential = 'high'; invDetails.push('پتانسیل رشد قیمت'); }
  else if (pricePosition === 'above_market') { invScore -= 10; appreciationPotential = 'low'; }
  if (property.propertyType === 'APARTMENT') { invScore += 5; invDetails.push('آپارتمان — نقدشوندگی بالا'); }
  if (property.yearBuilt && currentYear - property.yearBuilt <= 5) { invScore += 10; invDetails.push('نوین — ارزش حفظ شده'); }

  riskAdjustedReturn = Math.max(0, Math.min(100, invScore - overallRisk / 2));
  invScore = Math.max(0, Math.min(100, invScore));

  details.investment = { matched: invScore >= 60, score: invScore, weight: weights.investment || 3, reason: invDetails.length > 0 ? invDetails.join(' | ') : 'پتانسیل سرمایه‌گذاری متوسط', proximity: invScore / 100, category: 'investment' };
  totalWeight += details.investment.weight; totalWeightedScore += details.investment.score * (details.investment.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  EMOTIONAL APPEAL (new)
  // ═══════════════════════════════════════════════════════
  const emoDetails: string[] = [];
  let emoScore = 35; // start lower, build from real data
  let naturalLight = 35;
  let view = 35;
  let privacy = 35;
  let comfort = 35;

  if (property.direction === 'NORTH' || property.direction === 'NORTH_SOUTH') { naturalLight += 30; emoScore += 10; emoDetails.push('نورگیر شمالی عالی'); }
  else if (property.direction === 'SOUTH') { naturalLight += 15; emoScore += 5; emoDetails.push('نورگیر جنوبی'); }
  else if (property.direction === 'EAST') { naturalLight += 10; emoScore += 3; }
  else if (property.direction === 'MULTI_DIRECTION' || property.direction === 'CORNER') { naturalLight += 20; emoScore += 7; emoDetails.push('جهت‌داری — نورگیر خوب'); }
  else { naturalLight += 5; }

  if (property.hasBalcony) { view += 15; emoScore += 5; comfort += 10; emoDetails.push('بالکن — فضای باز'); }
  if (property.floor && property.floor >= 3 && property.hasElevator) { view += 20; emoScore += 5; emoDetails.push('طبقه بالا — ویو خوب'); }
  else if (property.floor === 1) { view += 5; }
  if (property.buildingArea && property.buildingArea >= 100) { comfort += 15; emoScore += 5; emoDetails.push('فضای وسیع و راحت'); }
  else if (property.buildingArea && property.buildingArea >= 70) { comfort += 8; emoScore += 3; }
  if (property.hasBasement) { privacy += 10; emoDetails.push('زیرزمین — فضای خصوصی'); }
  if (property.propertyType === 'VILLA' || property.propertyType === 'YARD_HOUSE') { privacy += 20; comfort += 15; emoScore += 10; emoDetails.push('حریم خصوصی بالا'); }
  if (property.hasYard) { comfort += 10; privacy += 5; emoScore += 5; emoDetails.push('حیاط — فضای باز'); }
  if (property.hasVideoIntercom) { privacy += 5; emoScore += 2; }
  if (property.bedrooms && property.bedrooms >= 3) { comfort += 5; emoScore += 2; }
  if (property.hasStorage) { comfort += 3; }
  if (property.hasCabinet) { comfort += 3; }

  emoScore = Math.min(100, emoScore);
  naturalLight = Math.min(100, naturalLight);
  view = Math.min(100, view);
  privacy = Math.min(100, privacy);
  comfort = Math.min(100, comfort);

  details.emotional = { matched: emoScore >= 60, score: emoScore, weight: weights.emotional || 2, reason: emoDetails.length > 0 ? emoDetails.join(' | ') : 'جذابیت عاطفی متوسط', proximity: emoScore / 100, category: 'emotional' };
  totalWeight += details.emotional.weight; totalWeightedScore += details.emotional.score * (details.emotional.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  COMMUTE & CONVENIENCE (new)
  // ═══════════════════════════════════════════════════════
  const commDetails: string[] = [];
  let commScore = 40; // start lower, build from real data
  let cityCenter = 40;
  let mainRoads = 40;
  let commPublicTransport = 40;

  // Region-based accessibility — real data from property density
  if (regionPropertyCount >= 20) { cityCenter = 75; mainRoads = 75; commPublicTransport = 70; commScore += 15; commDetails.push('منطقه با تراکم بالا — دسترسی خوب'); }
  else if (regionPropertyCount >= 10) { cityCenter = 65; mainRoads = 65; commPublicTransport = 60; commScore += 10; commDetails.push('دسترسی نسبتاً خوب'); }
  else if (regionPropertyCount >= 5) { cityCenter = 55; mainRoads = 55; commPublicTransport = 50; commScore += 5; commDetails.push('دسترسی متوسط'); }

  // Region name-based supplementary
  if (regionName.includes('ولیعصر') || regionName.includes('منظریه')) { cityCenter += 10; mainRoads += 5; commPublicTransport += 5; commScore += 5; commDetails.push('دسترسی مرکزی عالی'); }
  else if (regionName.includes('آبرسان')) { cityCenter += 5; mainRoads += 5; commPublicTransport += 5; commScore += 3; commDetails.push('دسترسی خوب'); }

  if (property.address && (property.address.includes('خیابان اصلی') || property.address.includes('بزرگراه'))) { mainRoads += 15; commScore += 5; commDetails.push('نزدیک خیابان اصلی'); }
  if (property.passageWidth && parseInt(property.passageWidth) >= 6) { mainRoads += 10; commScore += 3; commDetails.push('خیابان وسیع'); }

  commScore = Math.min(100, commScore);
  details.commute = { matched: commScore >= 60, score: commScore, weight: weights.commute || 2, reason: commDetails.length > 0 ? commDetails.join(' | ') : 'دسترسی متوسط', proximity: commScore / 100, category: 'commute' };
  totalWeight += details.commute.weight; totalWeightedScore += details.commute.score * (details.commute.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  COMPETITIVENESS (new)
  // ═══════════════════════════════════════════════════════
  const compDetails: string[] = [];
  let compScore = 50;
  // Estimate similar listings based on actual property count in the same region
  const similarListings = sameRegionProperties ? Math.max(1, sameRegionProperties.count) : 1;
  let avgCompetitorPrice: number | null = null;
  let priceAdvantage: number | null = null;
  let demandLevel: 'high' | 'medium' | 'low' = 'medium';

  if (pricePerSqm && regionAvgPricePerSqm) {
    avgCompetitorPrice = regionAvgPricePerSqm;
    priceAdvantage = ((regionAvgPricePerSqm - pricePerSqm) / regionAvgPricePerSqm) * 100;
    if (priceAdvantage > 10) { compScore += 20; compDetails.push('مزیت قیمتی نسبت به رقبا'); }
    else if (priceAdvantage < -10) { compScore -= 10; compDetails.push('گران‌تر از رقبا'); }
  }

  if (similarListings > 10) { demandLevel = 'high'; compScore += 5; compDetails.push('تقاضای بالا'); }
  else if (similarListings < 5) { demandLevel = 'low'; compScore -= 5; compDetails.push('تقاضای کم'); }

  compScore = Math.max(0, Math.min(100, compScore));
  details.competitiveness = { matched: compScore >= 60, score: compScore, weight: weights.competitiveness || 2, reason: compDetails.length > 0 ? compDetails.join(' | ') : 'رقابت‌پذیری متوسط', proximity: compScore / 100, category: 'competitiveness' };
  totalWeight += details.competitiveness.weight; totalWeightedScore += details.competitiveness.score * (details.competitiveness.weight / 100);

  // ═══════════════════════════════════════════════════════
  //  AFFORDABILITY ANALYSIS (enhanced)
  // ═══════════════════════════════════════════════════════
  let budgetVerdict: 'comfortable' | 'tight' | 'over_budget' | 'under_budget' = 'comfortable';
  let totalCostEstimate: number | null = null;
  let monthlyCostEstimate: number | null = null;
  let costProjection: { year1: number; year3: number; year5: number } | null = null;
  let downPaymentRatio: number | null = null;

  if (requirement.requirementType === 'RENT' && property.rentalInfo) {
    const propMortgage = Number(property.rentalInfo.mortgageAmount);
    const propRent = Number(property.rentalInfo.rentAmount);
    totalCostEstimate = propMortgage + propRent * 12;
    monthlyCostEstimate = propRent;
    costProjection = { year1: totalCostEstimate, year3: totalCostEstimate + propRent * 24, year5: totalCostEstimate + propRent * 48 };
    if (budgetUtilization <= 0.7) { budgetVerdict = 'comfortable'; smartInsights.push({ type: 'strength', title: 'بودجه راحت', detail: `${Math.round(budgetUtilization * 100)}٪ از بودجه مصرف`, icon: 'Wallet', priority: 'high' }); }
    else if (budgetUtilization <= 1.0) { budgetVerdict = 'tight'; smartInsights.push({ type: 'warning', title: 'بودجه محدود', detail: `${Math.round(budgetUtilization * 100)}٪ از بودجه مصرف — حاشیه مذاکره کم`, icon: 'Wallet', priority: 'medium' }); }
    else { budgetVerdict = 'over_budget'; }
  } else if (requirement.requirementType === 'BUY' && property.saleInfo) {
    totalCostEstimate = Number(property.saleInfo.totalPrice);
    if (property.saleInfo.hasLoan && property.saleInfo.loanAmount) {
      downPaymentRatio = (totalCostEstimate - Number(property.saleInfo.loanAmount)) / totalCostEstimate;
    }
    if (budgetUtilization <= 0.7) budgetVerdict = 'comfortable';
    else if (budgetUtilization <= 1.0) budgetVerdict = 'tight';
    else budgetVerdict = 'over_budget';
  }

  // ═══════════════════════════════════════════════════════
  //  DEAL PROBABILITY (enhanced)
  // ═══════════════════════════════════════════════════════
  const dealFactors: { factor: string; impact: 'positive' | 'negative' | 'neutral'; detail: string }[] = [];
  let dealProbability = 0.5;
  let timeToClose: 'immediate' | 'days' | 'weeks' | 'months' = 'weeks';
  const closingFactors: string[] = [];

  const matchRatio = matchedCriteria.length / (matchedCriteria.length + unmatchedCriteria.length || 1);
  if (matchRatio >= 0.8) { dealProbability += 0.2; dealFactors.push({ factor: 'تطابق معیارها', impact: 'positive', detail: `${Math.round(matchRatio * 100)}٪ مطابقت` }); }
  else if (matchRatio >= 0.5) { dealProbability += 0.05; dealFactors.push({ factor: 'تطابق نسبی', impact: 'neutral', detail: `${Math.round(matchRatio * 100)}٪ مطابقت` }); }
  else { dealProbability -= 0.15; dealFactors.push({ factor: 'تطابق پایین', impact: 'negative', detail: `${Math.round(matchRatio * 100)}٪ مطابقت` }); }

  if (budgetVerdict === 'comfortable') { dealProbability += 0.1; dealFactors.push({ factor: 'بودجه', impact: 'positive', detail: 'بودجه راحت' }); closingFactors.push('فضای مذاکره وجود دارد'); }
  else if (budgetVerdict === 'over_budget') { dealProbability -= 0.2; dealFactors.push({ factor: 'بودجه', impact: 'negative', detail: 'خارج از بودجه' }); }
  if (requirement.urgency >= 4) { dealProbability += 0.1; dealFactors.push({ factor: 'فوریت', impact: 'positive', detail: 'مشتری فوری نیاز دارد' }); closingFactors.push('فوریت مشتری تصمیم سریع‌تر'); timeToClose = 'days'; }
  if (overallRisk > 40) { dealProbability -= 0.1; dealFactors.push({ factor: 'ریسک', impact: 'negative', detail: 'ریسک‌های شناسایی‌شده' }); }
  if (property.occupancyStatus === 'EMPTY') { dealProbability += 0.05; closingFactors.push('ملک خالی — تحویل فوری'); timeToClose = 'immediate'; }
  if (property.rentalInfo?.fileStatus === 'AVAILABLE' || property.saleInfo?.fileStatus === 'AVAILABLE') { dealProbability += 0.05; closingFactors.push('پرونده آماده'); }

  dealProbability = Math.max(0, Math.min(1, dealProbability));

  let recommendation: 'strongly_recommend' | 'recommend' | 'neutral' | 'caution' | 'not_recommended';
  if (dealProbability >= 0.8 && matchRatio >= 0.8) recommendation = 'strongly_recommend';
  else if (dealProbability >= 0.6) recommendation = 'recommend';
  else if (dealProbability >= 0.4) recommendation = 'neutral';
  else if (dealProbability >= 0.2) recommendation = 'caution';
  else recommendation = 'not_recommended';

  // 55. Future value projection - compute early for use in insights
  const futureValueProjection = pricePerSqm
    ? { year1: Math.round(pricePerSqm * 1.08), year3: Math.round(pricePerSqm * 1.25), year5: Math.round(pricePerSqm * 1.45) }
    : null;

  // ═══════════════════════════════════════════════════════
  //  SMART INSIGHTS (40+ types)
  // ═══════════════════════════════════════════════════════

  // 1. Budget insights
  if (budgetVerdict === 'comfortable' && negotiationMargin > 0.2) smartInsights.push({ type: 'action', title: 'فضای مذاکره', detail: `${Math.round(negotiationMargin * 100)}٪ حاشیه مذاکره`, icon: 'MessageSquare', priority: 'high' });
  if (budgetVerdict === 'over_budget') smartInsights.push({ type: 'warning', title: 'خارج از بودجه', detail: 'قیمت بیشتر از بودجه مشتری', icon: 'AlertTriangle', priority: 'high' });

  // 2. Location insights
  if (regionMatch && neighborhoodMatch) smartInsights.push({ type: 'strength', title: 'موقعیت عالی', detail: 'منطقه و محله هر دو مطابق', icon: 'MapPin', priority: 'high' });

  // 3. Amenity insights
  if (property.hasParking && property.hasElevator && property.hasStorage && property.hasBalcony) smartInsights.push({ type: 'strength', title: 'امکانات کامل', detail: 'تمام امکانات اصلی موجود', icon: 'CheckCircle', priority: 'medium' });

  // 4. Deal probability
  if (recommendation === 'strongly_recommend') smartInsights.push({ type: 'opportunity', title: 'پیشنهاد قوی', detail: `${Math.round(dealProbability * 100)}٪ احتمال معامله`, icon: 'Star', priority: 'high' });

  // 5. Investment insight
  if (invScore >= 70) smartInsights.push({ type: 'opportunity', title: 'فرصت سرمایه‌گذاری', detail: 'پتانسیل بالای رشد ارزش', icon: 'TrendingUp', priority: 'high' });

  // 6. Structural quality
  if (sqScore >= 80) smartInsights.push({ type: 'strength', title: 'کیفیت ساخت بالا', detail: 'بنا در وضعیت عالی', icon: 'ShieldCheck', priority: 'medium' });

  // 7. Accessibility
  if (accScore >= 80) smartInsights.push({ type: 'strength', title: 'دسترسی عالی', detail: 'مناسب برای تمام سنین', icon: 'Eye', priority: 'medium' });

  // 8. Environmental
  if (envScore >= 80) smartInsights.push({ type: 'strength', title: 'محیط مطلوب', detail: 'آرام و با هوای تمیز', icon: 'Heart', priority: 'medium' });

  // 9. Emotional appeal
  if (emoScore >= 80) smartInsights.push({ type: 'strength', title: 'جذابیت بالا', detail: 'ملک با جذابیت عاطفی ویژه', icon: 'Sparkles', priority: 'medium' });

  // 10. Legal compliance
  if (legalScore >= 80) smartInsights.push({ type: 'strength', title: 'وضعیت حقوقی مناسب', detail: 'سند و مدارک معتبر', icon: 'FileText', priority: 'medium' });

  // 11. Competitive advantage
  if (priceAdvantage && priceAdvantage > 10) smartInsights.push({ type: 'opportunity', title: 'مزیت رقابتی', detail: `${priceAdvantage.toFixed(0)}٪ ارزان‌تر از رقبا`, icon: 'Award', priority: 'high' });

  // 12. Quick delivery
  if (property.occupancyStatus === 'EMPTY') smartInsights.push({ type: 'action', title: 'تحویل فوری', detail: 'ملک خالی — تحویل سریع', icon: 'Zap', priority: 'high' });

  // 13. Family-friendly
  if (familyCompat === 'excellent') smartInsights.push({ type: 'strength', title: 'خانوادگی عالی', detail: 'مناسب برای خانواده', icon: 'Users', priority: 'medium' });

  // 14. Pet-friendly
  if (petCompat === 'allowed') smartInsights.push({ type: 'strength', title: 'حیوان خانگی مجاز', detail: 'مناسب برای نگهداری حیوان', icon: 'PawPrint', priority: 'low' });

  // 15. Senior-friendly
  if (seniorCompat === 'excellent') smartInsights.push({ type: 'strength', title: 'مناسب سالمندان', detail: 'طبقه پایین با آسانسور', icon: 'ShieldCheck', priority: 'medium' });

  // 16. High liquidity
  if (liquidityScore >= 70) smartInsights.push({ type: 'opportunity', title: 'نقدشوندگی بالا', detail: 'سهولت در فروش مجدد', icon: 'DollarSign', priority: 'medium' });

  // 17. Price appreciation
  if (priceForecast === 'appreciating') smartInsights.push({ type: 'opportunity', title: 'رشد قیمت مورد انتظار', detail: 'پتانسیل افزایش ارزش', icon: 'TrendingUp', priority: 'high' });

  // 18. Cross-type suggestion
  if (requirement.propertyType && property.propertyType !== requirement.propertyType) smartInsights.push({ type: 'action', title: 'پیشنهاد نوع متفاوت', detail: `${property.propertyType} به جای ${requirement.propertyType} — بررسی کنید`, icon: 'Lightbulb', priority: 'medium' });

  // 19. Negotiation opportunity
  if (negotiationMargin > 0.3) smartInsights.push({ type: 'action', title: 'فرصت مذاکره', detail: 'حاشیه مذاکره زیاد — می‌توانید تخفیف بگیرید', icon: 'MessageSquare', priority: 'high' });

  // 20. Renovation potential
  if (property.isRenovated) smartInsights.push({ type: 'strength', title: 'بازسازی شده', detail: 'ملک بازسازی شده — نیازی به هزینه اضافی', icon: 'Sparkles', priority: 'medium' });

  // 21. New building
  if (property.yearBuilt && currentYear - property.yearBuilt <= 3) smartInsights.push({ type: 'strength', title: 'نوساز', detail: 'ملک کمتر از ۳ ساله', icon: 'Zap', priority: 'high' });

  // 22. High floor with view
  if (property.floor && property.floor >= 5 && property.hasElevator) smartInsights.push({ type: 'strength', title: 'ویو عالی', detail: `طبقه ${property.floor} — ویو باز`, icon: 'Eye', priority: 'low' });

  // 23. Parking convenience
  if (property.parkingCount >= 2) smartInsights.push({ type: 'strength', title: 'پارکینگ چندگانه', detail: `${property.parkingCount} پارکینگ`, icon: 'Car', priority: 'low' });

  // 24. Storage space
  if (property.hasStorage && property.storageArea) smartInsights.push({ type: 'strength', title: 'انباری بزرگ', detail: `${property.storageArea} متر انباری`, icon: 'Layers', priority: 'low' });

  // 25. Exchange possibility
  if (property.saleInfo?.exchangeable) smartInsights.push({ type: 'opportunity', title: 'قابل معاوضه', detail: 'امکان معاوضه با ملک دیگر', icon: 'ArrowRight', priority: 'medium' });

  // 26. Loan available
  if (property.saleInfo?.hasLoan) smartInsights.push({ type: 'opportunity', title: 'وام دارد', detail: 'امکان استفاده از وام موجود', icon: 'DollarSign', priority: 'high' });

  // 27. Corner property
  if (property.direction === 'CORNER') smartInsights.push({ type: 'strength', title: 'ملک گوشتی', detail: 'دسترسی دو طرفه — نورگیر بهتر', icon: 'MapPin', priority: 'low' });

  // 28. Multi-direction
  if (property.direction === 'MULTI_DIRECTION' || property.direction === 'NORTH_SOUTH') smartInsights.push({ type: 'strength', title: 'جهت‌داری عالی', detail: 'نورگیر از چند جهت', icon: 'Sun', priority: 'low' });

  // 29. Low competition
  if (demandLevel === 'low') smartInsights.push({ type: 'action', title: 'رقابت کم', detail: 'تقاضای کم — شانس مذاکره بیشتر', icon: 'Target', priority: 'medium' });

  // 30. Convertible
  if (property.rentalInfo?.convertible) smartInsights.push({ type: 'opportunity', title: 'تبدیل‌پذیر', detail: 'امکان تبدیل رهن به رهن‌اجاره', icon: 'ArrowRight', priority: 'medium' });

  // 31. Close to deadline
  if (requirement.deadline) {
    const daysLeft = Math.ceil((new Date(requirement.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 7 && daysLeft > 0) smartInsights.push({ type: 'warning', title: 'مهلت نزدیک', detail: `${daysLeft} روز تا مهلت — تصمیم‌گیری سریع`, icon: 'Clock', priority: 'high' });
  }

  // 32. Energy efficiency
  if (property.heatingType === 'پکیج' && (property.coolingType === 'اسپلیت' || property.coolingType === 'کولر گازی')) smartInsights.push({ type: 'strength', title: 'بهره‌وری انرژی', detail: 'سیستم گرمایش و سرمایش مدرن', icon: 'Zap', priority: 'low' });

  // 33. Security features
  if (property.hasVideoIntercom) smartInsights.push({ type: 'strength', title: 'امنیت', detail: 'اینترکام تصویری — امنیت بالا', icon: 'ShieldCheck', priority: 'low' });

  // 34. Kitchen quality
  if (property.hasCabinet && property.kitchenType === 'مدرن') smartInsights.push({ type: 'strength', title: 'آشپزخانه مدرن', detail: 'کابینت و آشپزخانه مدرن', icon: 'Home', priority: 'low' });

  // 35. Bathroom quality
  if (property.hasWesternToilet && property.bathroomType === 'فرنگی') smartInsights.push({ type: 'strength', title: 'سرویس مدرن', detail: 'سرویس بهداشتی فرنگی و مدرن', icon: 'CheckCircle', priority: 'low' });

  // 36. Quiet neighborhood
  if (noiseLevel === 'low') smartInsights.push({ type: 'strength', title: 'محیط آرام', detail: 'منطقه کم‌صدای مناسب استراحت', icon: 'Heart', priority: 'medium' });

  // 37. Green space
  if (greenSpaceProximity) smartInsights.push({ type: 'strength', title: 'نزدیک فضای سبز', detail: 'دسترسی به پارک و بوستان', icon: 'Heart', priority: 'medium' });

  // 38. Wide passage
  if (property.passageWidth && parseInt(property.passageWidth) >= 6) smartInsights.push({ type: 'strength', title: 'خیابان وسیع', detail: 'عبور و مرور آسان', icon: 'MapPin', priority: 'low' });

  // 39. Basement
  if (property.hasBasement) smartInsights.push({ type: 'strength', title: 'زیرزمین', detail: 'فضای زیرزمین — انعطاف بیشتر', icon: 'Layers', priority: 'low' });

  // 40. Family/single compatibility
  if (familyCompat === 'excellent' && singleCompat === 'excellent') smartInsights.push({ type: 'strength', title: 'انعطاف سکونتی', detail: 'مناسب هم خانواده هم مجرد', icon: 'Users', priority: 'low' });

  // 41. Risk mitigation
  if (overallRisk > 20 && mitigationSuggestions.length > 0) smartInsights.push({ type: 'action', title: 'راهکار کاهش ریسک', detail: mitigationSuggestions.join(' | '), icon: 'ShieldAlert', priority: 'high' });

  // 42. Best value
  if (budgetVerdict === 'comfortable' && matchRatio >= 0.8) smartInsights.push({ type: 'opportunity', title: 'بهترین ارزش', detail: 'امتیاز بالا با قیمت مناسب', icon: 'Award', priority: 'high' });

  // 43. Quick closing
  if (timeToClose === 'immediate' || timeToClose === 'days') smartInsights.push({ type: 'action', title: 'معامله سریع', detail: 'شرایط برای بسته‌شدن سریع معامله فراهم', icon: 'Zap', priority: 'high' });

  // 44. Market timing
  if (marketTrend === 'favorable') smartInsights.push({ type: 'opportunity', title: 'زمان مناسب بازار', detail: 'شرایط بازار مساعد', icon: 'TrendingUp', priority: 'medium' });

  // 45. Rental yield potential
  if (rentalYield && rentalYield > 4) smartInsights.push({ type: 'opportunity', title: 'بازده اجاره مطلوب', detail: `${rentalYield.toFixed(1)}٪ بازده سالانه — مناسب سرمایه‌گذاری`, icon: 'Wallet', priority: 'high' });

  // 46. Price below market
  if (pricePosition === 'below_market' && pricePositionPercent && Math.abs(pricePositionPercent) > 15) smartInsights.push({ type: 'opportunity', title: 'فرصت خرید زیر بازار', detail: `${Math.abs(pricePositionPercent).toFixed(0)}٪ ارزان‌تر از میانگین منطقه`, icon: 'TrendingDown', priority: 'high' });

  // 47. High demand area
  if (demandLevel === 'high' && compScore >= 60) smartInsights.push({ type: 'action', title: 'منطقه پرتقاضا', detail: 'تصمیم‌گیری سریع توصیه می‌شود', icon: 'Flame', priority: 'high' });

  // 48. Area match
  if (property.buildingArea && requirement.minArea && property.buildingArea >= requirement.minArea * 1.2) smartInsights.push({ type: 'strength', title: 'فضای وسیع‌تر', detail: `${property.buildingArea} متر — بیشتر از حداقل`, icon: 'Home', priority: 'medium' });

  // 49. Bedroom match
  if (property.bedrooms && requirement.preferredBedrooms && property.bedrooms === requirement.preferredBedrooms) smartInsights.push({ type: 'strength', title: 'تعداد اتاق دقیق', detail: `${property.bedrooms} خواب — دقیقاً مطابق درخواست`, icon: 'CheckCircle', priority: 'medium' });

  // 50. Year built match
  if (property.yearBuilt && requirement.minYearBuilt && property.yearBuilt >= requirement.minYearBuilt) smartInsights.push({ type: 'strength', title: 'سن بنا مناسب', detail: `ساخته ${property.yearBuilt} — مطابق درخواست`, icon: 'Clock', priority: 'low' });

  // 51. Only family allowed
  if (property.rentalInfo?.onlyFamily && requirement.familyOrSingle === 'family') smartInsights.push({ type: 'strength', title: 'فقط خانواده', detail: 'شرایط موجر با درخواست مطابق', icon: 'Users', priority: 'medium' });

  // 52. Singles allowed
  if (property.rentalInfo?.singlesAllowed && requirement.familyOrSingle === 'single') smartInsights.push({ type: 'strength', title: 'مجاز برای مجردها', detail: 'شرایط موجر با درخواست مطابق', icon: 'Users', priority: 'medium' });

  // 53. Low risk
  if (overallRisk < 10) smartInsights.push({ type: 'strength', title: 'بدون ریسک', detail: 'هیچ ریسک قابل توجهی شناسایی نشد', icon: 'ShieldCheck', priority: 'medium' });

  // 54. High rental yield
  if (rentalYield && rentalYield > 6) smartInsights.push({ type: 'opportunity', title: 'بازده اجاره عالی', detail: `${rentalYield.toFixed(1)}٪ — بالاتر از میانگین`, icon: 'Rocket', priority: 'high' });

  // 55. Future value projection
  if (futureValueProjection && pricePerSqm) smartInsights.push({ type: 'opportunity', title: 'پیش‌بینی رشد ارزش', detail: `پتانسیل رشد ${Math.round(((futureValueProjection.year3 - pricePerSqm) / pricePerSqm) * 100)}٪ در ۳ سال`, icon: 'TrendingUp', priority: 'medium' });

  // 56. Negotiation room
  if (negotiationMargin > 0.15 && negotiationMargin <= 0.3) smartInsights.push({ type: 'action', title: 'فضای مذاکره متوسط', detail: `${Math.round(negotiationMargin * 100)}٪ حاشیه مذاکره`, icon: 'MessageSquare', priority: 'medium' });

  // 57. Modern amenities
  if (property.hasCabinet && property.hasFaucets && property.hasCurtain && property.hasWallpaper) smartInsights.push({ type: 'strength', title: 'امکانات مدرن', detail: 'کابینت، شیرآلات، پرده و کاغذ دیواری', icon: 'Sparkles', priority: 'low' });

  // 58. Floor type
  if (property.floorType === 'پارکت' || property.floorType === 'لمینت') smartInsights.push({ type: 'strength', title: 'کف‌پوش مرغوب', detail: `${property.floorType} — کیفیت بالا`, icon: 'Home', priority: 'low' });

  // 59. Heating type
  if (property.heatingType === 'پکیج' || property.heatingType === 'رادیاتور') smartInsights.push({ type: 'strength', title: 'سیستم گرمایشی مدرن', detail: `${property.heatingType} — بهره‌وری بالا`, icon: 'Zap', priority: 'low' });

  // 60. Cooling type
  if (property.coolingType === 'اسپلیت' || property.coolingType === 'کولر گازی') smartInsights.push({ type: 'strength', title: 'سیستم سرمایشی مدرن', detail: `${property.coolingType} — بهره‌وری بالا`, icon: 'Zap', priority: 'low' });

  // ═══════════════════════════════════════════════════════
  //  FINAL SCORE CALCULATION
  // ═══════════════════════════════════════════════════════
  const matchScore = totalWeight > 0 ? Math.round((totalWeightedScore / totalWeight) * 100) : 0;

  // Build criteria breakdown
  const categories: Record<string, { score: number; maxScore: number; criteria: string[] }> = {};
  for (const [, detail] of Object.entries(details)) {
    if (detail.weight === 0) continue;
    const cat = detail.category;
    if (!categories[cat]) categories[cat] = { score: 0, maxScore: 0, criteria: [] };
    categories[cat].score += detail.score * (detail.weight / 100);
    categories[cat].maxScore += detail.weight;
    categories[cat].criteria.push(detail.reason);
  }
  const criteriaBreakdown = Object.entries(categories).map(([category, data]) => ({
    category,
    score: Math.round(data.score),
    maxScore: data.maxScore,
    criteria: data.criteria,
  }));

  const categoryLabels: Record<string, string> = {
    location: 'موقعیت مکانی', budget: 'بودجه', physical: 'ویژگی‌های فیزیکی',
    amenity: 'امکانات', lifestyle: 'سبک زندگی', market: 'تحلیل بازار',
    risk: 'ارزیابی ریسک', quality: 'کیفیت ساخت', accessibility: 'دسترسی',
    environmental: 'محیط زیست', legal: 'انطباق حقوقی', investment: 'سرمایه‌گذاری',
    emotional: 'جذابیت عاطفی', commute: 'دسترسی شهری', competitiveness: 'رقابت‌پذیری',
  };

  return {
    propertyId: property.id, propertyCode: property.code, propertyTitle: property.title,
    matchScore, matchedCriteria, unmatchedCriteria,
    matchReason: `امتیاز ${matchScore} — ${matchedCriteria.length} تطابق، ${unmatchedCriteria.length} عدم تطابق`,
    phase1Passed: true, details,
    riskAssessment: { overallRisk, factors: riskFactors, mitigationSuggestions },
    marketAnalysis: { pricePerSqm, regionAvgPricePerSqm, pricePosition, pricePositionPercent, investmentScore, rentalYield, marketTrend, priceForecast, supplyDemandIndex, liquidityScore },
    affordability: { budgetUtilization, negotiationMargin, budgetVerdict, totalCostEstimate, monthlyCostEstimate, costProjection, downPaymentRatio },
    dealProbability: { probability: dealProbability, factors: dealFactors, recommendation, timeToClose, closingFactors },
    lifestyleCompatibility: { score: Math.max(0, Math.min(100, lifestyleScore)), familyCompat, petCompat, singleCompat, seniorCompat, details: lifestyleDetails },
    smartInsights,
    criteriaBreakdown: criteriaBreakdown.map(cb => ({ ...cb, category: categoryLabels[cb.category] || cb.category })),
    neighborhoodQuality: { score: nqScore, infrastructure: nqInfrastructure, accessibility: nqAccessibility, amenities: nqAmenities, safety: nqSafety, details: nqDetails },
    structuralQuality: { score: sqScore, buildingAge: sqBuildingAge, renovationStatus: sqRenovation, materialQuality: sqMaterial, maintenanceLevel: sqMaintenance, details: sqDetails },
    accessibilityScore: { score: accScore, elderlyFriendly, wheelchairAccessible, parkingConvenience, publicTransport, details: accDetails },
    environmentalAnalysis: { score: envScore, noiseLevel, airQuality, greenSpaceProximity, details: envDetails },
    legalCompliance: { score: legalScore, deedStatus, permitStatus, zoningCompliance, details: legalDetails },
    investmentPotential: { score: invScore, rentalYield, appreciationPotential, roiProjection: null, riskAdjustedReturn, details: invDetails },
    emotionalAppeal: { score: emoScore, naturalLight, view, privacy, comfort, details: emoDetails },
    commuteAnalysis: { score: commScore, cityCenter, mainRoads, publicTransport: commPublicTransport, details: commDetails },
    competitiveness: { score: compScore, similarListings, avgCompetitorPrice, priceAdvantage, demandLevel, details: compDetails },
    comparativeRank: 0, comparativePercentile: 0, futureValueProjection,
  };
}
