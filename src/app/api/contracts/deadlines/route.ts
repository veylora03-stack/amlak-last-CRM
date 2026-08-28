import { db } from '@/lib/db';
import {
  requirePermission,
  getPaginationParams,
  getSearchParams,
  jsonResponse,
  errorResponse,
  serializeBigInt,
  safeParseInt,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { decryptRelatedEntities } from '@/lib/field-encryption';
const log = createLogger('Contracts');

export async function GET(request: NextRequest) {
  try {
    // AUTH: require CONTRACT_READ permission
    const authResult = await requirePermission(request, 'CONTRACT_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { role, userId } = authResult;

    const params = getSearchParams(request);
    const { page, pageSize, skip, take } = getPaginationParams(request);

    // Default: contracts ending within 3 months
    // safeParseInt: invalid input falls back to 3 instead of NaN (which would 500)
    const months = safeParseInt(params.get('months')) ?? 3;

    const futureDate = new Date();
    futureDate.setMonth(futureDate.getMonth() + months);

    const where: Record<string, unknown> = {
      // endDate is non-nullable in the schema — Prisma rejects `not: null`
      // combined with other filters ("Argument `not` must not be null.")
      endDate: { lte: futureDate },
      status: { in: ['ACTIVE', 'NEAR_END'] },
      deletedAt: null,
    };

    // CONSULTANT SCOPE: filter to only their contracts
    if (role === 'CONSULTANT') {
      where.consultantId = userId;
    }

    // Property filter
    const propertyId = params.get('propertyId');
    if (propertyId) {
      where.propertyId = propertyId;
    }

    // Landlord filter
    const landlordId = params.get('landlordId');
    if (landlordId) {
      where.landlordId = landlordId;
    }

    // Tenant filter
    const tenantId = params.get('tenantId');
    if (tenantId) {
      where.tenantId = tenantId;
    }

    const [contracts, total] = await Promise.all([
      db.rentalContract.findMany({
        where,
        skip,
        take,
        include: {
          property: {
            select: { id: true, code: true, title: true, address: true },
          },
          landlord: {
            select: { id: true, fullName: true, phonePrimary: true, phoneSecondary: true },
          },
          tenant: {
            select: { id: true, fullName: true, phonePrimary: true, phoneSecondary: true },
          },
          consultant: {
            select: { id: true, name: true },
          },
          followUps: {
            orderBy: { dueDate: 'desc' },
            take: 5,
          },
        },
        orderBy: { endDate: 'asc' },
      }),
      db.rentalContract.count({ where }),
    ]);

    // Calculate remaining days for each contract
    // BIGINT SERIALIZATION FIX: properly serialize mortgage/rent amounts
    const now = new Date();
    const enrichedContracts = contracts.map((contract) => {
      const remainingDays = Math.ceil(
        (contract.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      const remainingMonths = Math.floor(remainingDays / 30);
      const isNearEnd = remainingDays <= 90; // 3 months
      const isCritical = remainingDays <= 30; // 1 month

      // Serialize BigInt fields explicitly
      return serializeBigInt({
        ...contract,
        remainingDays,
        remainingMonths,
        isNearEnd,
        isCritical,
        urgencyLevel: isCritical ? 'بحرانی' : isNearEnd ? 'مهم' : 'عادی',
      });
    });

    const criticalCount = enrichedContracts.filter((c: any) => c.isCritical).length;
    const nearEndCount = enrichedContracts.filter((c: any) => c.isNearEnd && !c.isCritical).length;
    const normalCount = enrichedContracts.filter((c: any) => !c.isNearEnd).length;

    return jsonResponse(decryptRelatedEntities({
      months,
      total,
      page,
      pageSize,
      critical: criticalCount,
      nearEnd: nearEndCount,
      normal: normalCount,
      contracts: enrichedContracts,
    }));
  } catch (error) {
    log.error('Contract deadlines GET error:', error);
    return errorResponse('خطا در دریافت قراردادهای نزدیک به پایان', 500);
  }
}
