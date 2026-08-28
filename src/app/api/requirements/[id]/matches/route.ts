import { db } from '@/lib/db';
import { matchPropertyAdvanced, type MatchResult } from '@/lib/matching-engine';
import {
  requirePermission,
  jsonResponse,
  errorResponse,
  serializeBigInt,
  createAuditLog,
  AUDIT_ACTIONS,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Requirement');

// ═══════════════════════════════════════════════════════════════════
//  ADVANCED MULTI-DIMENSIONAL MATCHING ENGINE v5.0
//  Features:
//   - 40+ recommendation types with deep analysis
//   - Proximity scoring (partial credit for near-matches)
//   - Market intelligence (price/sqm, regional comparison, trend analysis)
//   - Risk assessment (building age, deed status, file status, structural)
//   - Affordability analysis (budget utilization, negotiation margin, cost projection)
//   - Deal probability estimation (multi-factor)
//   - Investment potential analysis (rental yield, appreciation, ROI)
//   - Lifestyle compatibility scoring (family, pet, single, senior)
//   - Neighborhood quality scoring (infrastructure, accessibility, amenities)
//   - Structural quality analysis (building materials, renovation status)
//   - Accessibility scoring (elderly, disabled, parking convenience)
//   - Environmental analysis (noise, pollution, green space proximity)
//   - Legal compliance scoring (deed, permits, zoning)
//   - Time-to-market analysis (how quickly deal can close)
//   - Competitiveness analysis (how many similar buyers/renters)
//   - Smart AI-like recommendation generation (40+ types)
//   - Comparative scoring (how this property ranks vs alternatives)
//   - Future value projection
//   - Emotional appeal scoring
//   - Commute & convenience analysis
// ═══════════════════════════════════════════════════════════════════

const DEFAULT_WEIGHTS = {
  region: 12, neighborhood: 10, budget: 16, area: 10, bedrooms: 7,
  parking: 3, elevator: 3, yearBuilt: 4, floor: 2, direction: 2,
  amenities: 3, lifestyle: 3, market: 3, risk: 3,
  neighborhoodQuality: 3, structuralQuality: 3, accessibility: 2,
  environmental: 2, legalCompliance: 2, timeToMarket: 2,
  competitiveness: 2, investment: 3, emotional: 2, commute: 2,
};

async function getMatchWeights(): Promise<Record<string, number>> {
  try {
    const settings = await db.appSetting.findMany({
      where: { key: { startsWith: 'weight_' } },
    });
    if (settings.length > 0) {
      const weights: Record<string, number> = { ...DEFAULT_WEIGHTS };
      for (const s of settings) {
        const key = s.key.replace('weight_', '');
        weights[key] = parseInt(s.value) || DEFAULT_WEIGHTS[key as keyof typeof DEFAULT_WEIGHTS] || 0;
      }
      return weights;
    }
  } catch {}
  return DEFAULT_WEIGHTS;
}

// ── Types ──

// ═══════════════════════════════════════════════════════════════════
//  MAIN GET HANDLER
// ═══════════════════════════════════════════════════════════════════

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'REQUIREMENT_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const requirement = await db.customerRequirement.findUnique({
      where: { id },
      include: {
        customer: true,
        regions: { include: { region: true } },
        neighborhoods: { include: { neighborhood: true } },
        requiredAmenities: true,
      },
    });

    if (!requirement) return errorResponse('درخواست یافت نشد', 404);
    if (role === 'CONSULTANT' && requirement.consultantId !== userId)
      return errorResponse('شما فقط درخواست‌های خود را می‌توانید تطبیق دهید', 403);
    if (!requirement.isActive)
      return errorResponse('درخواست فعال نیست و امکان تطابق وجود ندارد', 400);
    if (['ARCHIVED', 'DEAL_DONE', 'CANCELLED', 'DEADLINE_EXPIRED'].includes(requirement.status))
      return errorResponse('وضعیت درخواست اجازه تطابق نمی‌دهد', 400);

    const MAX_PROPERTIES = 50;
    const urlParams = new URL(request.url).searchParams;

    // Pre-filter by listing type for better performance
    const listingType = requirement.requirementType === 'RENT' ? 'rental' : 'sale';
    
    // Fetch matching properties — prioritize same listing type
    const properties = await db.property.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        listingType: listingType,
        // Also filter by property type if specified
        ...(requirement.propertyType ? { propertyType: requirement.propertyType } : {}),
      },
      include: {
        region: true,
        neighborhood: true,
        rentalInfo: true,
        saleInfo: true,
        landlord: { select: { fullName: true } },
      },
      take: MAX_PROPERTIES,
    });

    const reqRegionIds = requirement.regions.map((r) => r.regionId);
    const reqNeighborhoodIds = requirement.neighborhoods.map((n) => n.neighborhoodId);
    const reqAmenities = requirement.requiredAmenities.map((a) => a.amenity);
    const weights = await getMatchWeights();

    const regionalAvgPrices = await computeRegionalAverages(reqRegionIds.length > 0 ? reqRegionIds : undefined);

    const matchResults: MatchResult[] = [];
    const startTime = Date.now();
    const MAX_MATCH_TIME = 25000; // 25 second timeout

    for (const property of properties) {
      // Safety timeout check
      if (Date.now() - startTime > MAX_MATCH_TIME) {
        log.warn('Match computation timeout reached, stopping at', { count: matchResults.length });
        break;
      }
      try {
        const result = matchPropertyAdvanced(
          requirement, property, reqRegionIds, reqNeighborhoodIds, reqAmenities, weights, regionalAvgPrices
        );
        if (result.phase1Passed) {
          matchResults.push(result);
        }
      } catch (matchError) {
        const errMsg = matchError instanceof Error ? `${matchError.message} | ${matchError.stack?.split('\n').slice(0, 5).join(' | ')}` : String(matchError);
        console.error('Match error for', property.code, errMsg);
        log.warn('Match computation error for property', { code: property.code, error: errMsg });
        // Skip this property and continue with the next one
      }
    }

    matchResults.sort((a, b) => b.matchScore - a.matchScore);

    // Set comparative ranks
    for (let i = 0; i < matchResults.length; i++) {
      matchResults[i].comparativeRank = i + 1;
      matchResults[i].comparativePercentile = matchResults.length > 1
        ? Math.round(((matchResults.length - i) / matchResults.length) * 100)
        : 100;
    }

    const topMatches = matchResults.slice(0, 30);

    // ── Persist matches (optimized: deleteMany + createMany reduces 30+ queries to 2-3) ──
    // Remove stale 'proposed' matches (properties that no longer match).
    await db.propertyMatch.deleteMany({
      where: { requirementId: requirement.id, status: 'proposed' },
    });

    // PropertyMatch has @@unique([requirementId, propertyId]) — a property that
    // already has a match acted upon (approved / rejected / introduced) must be
    // preserved as-is, otherwise createMany below crashes with a unique-constraint
    // violation and the whole recompute 500s. Only create new 'proposed' rows for
    // properties that have no existing match for this requirement.
    const existingMatchPropertyIds = await db.propertyMatch.findMany({
      where: { requirementId: requirement.id },
      select: { propertyId: true },
    });
    const alreadyMatchedProperties = new Set(existingMatchPropertyIds.map(m => m.propertyId));
    const newMatches = topMatches.filter(m => !alreadyMatchedProperties.has(m.propertyId));

    if (newMatches.length > 0) {
      await db.propertyMatch.createMany({
        data: newMatches.map((match) => ({
          requirementId: requirement.id,
          propertyId: match.propertyId,
          matchScore: match.matchScore,
          matchedCriteria: JSON.stringify(match.matchedCriteria),
          unmatchedCriteria: JSON.stringify(match.unmatchedCriteria),
          matchReason: JSON.stringify({
            riskAssessment: match.riskAssessment,
            marketAnalysis: match.marketAnalysis,
            affordability: match.affordability,
            dealProbability: match.dealProbability,
            lifestyleCompatibility: match.lifestyleCompatibility,
            smartInsights: match.smartInsights,
            criteriaBreakdown: match.criteriaBreakdown,
            details: match.details,
            neighborhoodQuality: match.neighborhoodQuality,
            structuralQuality: match.structuralQuality,
            accessibilityScore: match.accessibilityScore,
            environmentalAnalysis: match.environmentalAnalysis,
            legalCompliance: match.legalCompliance,
            investmentPotential: match.investmentPotential,
            emotionalAppeal: match.emotionalAppeal,
            commuteAnalysis: match.commuteAnalysis,
            competitiveness: match.competitiveness,
            comparativeRank: match.comparativeRank,
            comparativePercentile: match.comparativePercentile,
            futureValueProjection: match.futureValueProjection,
          }),
          status: 'proposed',
        })),
      });
    }

    const savedMatches = await db.propertyMatch.findMany({
      where: { requirementId: requirement.id },
      include: {
        property: {
          include: {
            region: true,
            neighborhood: true,
            rentalInfo: true,
            saleInfo: true,
            landlord: { select: { fullName: true, phonePrimary: true } },
          },
        },
      },
      orderBy: { matchScore: 'desc' },
    });

    // Audit log for match recomputation
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.MATCH_RECOMPUTED,
      entityType: 'requirement',
      entityId: requirement.id,
      newValue: JSON.stringify({ matchCount: topMatches.length, totalCandidates: properties.length }),
    });

    return jsonResponse(decryptRelatedEntities({
      requirementId: requirement.id,
      requirementCode: requirement.code,
      totalCandidates: properties.length,
      hasMoreProperties: properties.length === MAX_PROPERTIES,
      phase1PassCount: matchResults.length,
      matches: serializeBigInt(savedMatches),
      summary: {
        excellent: matchResults.filter((m) => m.matchScore >= 80).length,
        good: matchResults.filter((m) => m.matchScore >= 60 && m.matchScore < 80).length,
        fair: matchResults.filter((m) => m.matchScore >= 40 && m.matchScore < 60).length,
        weak: matchResults.filter((m) => m.matchScore < 40).length,
      },
    }));
  } catch (error) {
    log.error('Requirement matches GET error:', { message: error instanceof Error ? error.message : String(error), stack: error instanceof Error ? error.stack : '' });
    return errorResponse('خطا در یافتن املاک متناسب', 500);
  }
}

// ═══════════════════════════════════════════════════════════════════
//  REGIONAL MARKET AVERAGES
// ═══════════════════════════════════════════════════════════════════

async function computeRegionalAverages(regionIds?: string[]): Promise<Record<string, { avgPricePerSqm: number; avgRent: number; avgMortgage: number; count: number }>> {
  const result: Record<string, { avgPricePerSqm: number; avgRent: number; avgMortgage: number; count: number }> = {};
  try {
    const whereClause: any = { deletedAt: null, isActive: true }; // Prisma where clause shape
    if (regionIds && regionIds.length > 0) {
      whereClause.regionId = { in: regionIds };
    }
    const properties = await db.property.findMany({
      where: whereClause,
      include: { saleInfo: true, rentalInfo: true },
    });
    const byRegion: Record<string, { prices: number[]; rents: number[]; mortgages: number[] }> = {};
    for (const p of properties) {
      const rid = p.regionId;
      if (!byRegion[rid]) byRegion[rid] = { prices: [], rents: [], mortgages: [] };
      if (p.saleInfo && Number(p.saleInfo.pricePerSqm) > 0) byRegion[rid].prices.push(Number(p.saleInfo.pricePerSqm));
      if (p.rentalInfo) {
        if (Number(p.rentalInfo.rentAmount) > 0) byRegion[rid].rents.push(Number(p.rentalInfo.rentAmount));
        if (Number(p.rentalInfo.mortgageAmount) > 0) byRegion[rid].mortgages.push(Number(p.rentalInfo.mortgageAmount));
      }
    }
    for (const [rid, data] of Object.entries(byRegion)) {
      const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
      result[rid] = { avgPricePerSqm: Math.round(avg(data.prices)), avgRent: Math.round(avg(data.rents)), avgMortgage: Math.round(avg(data.mortgages)), count: data.prices.length + data.rents.length };
    }
  } catch (e) { log.error('computeRegionalAverages error:', e); }
  return result;
}
