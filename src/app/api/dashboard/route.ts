import { db } from '@/lib/db';
import {
  requirePermission,
  jsonResponse,
  errorResponse,
  serializeBigInt,
  getIranToday,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { dashboardCache } from '@/lib/cache';
import { decryptRelatedEntities } from '@/lib/field-encryption';

const log = createLogger('Dashboard');

// ── Dedup notification creation ──
// Only create notifications that don't already exist, using a dedupKey pattern
// stored in the relatedId field so we can check per-entity uniqueness
async function ensureNotifications(userId: string) {
  try {
    const { today } = getIranToday();
    const oneMonthFromNow = new Date();
    oneMonthFromNow.setMonth(oneMonthFromNow.getMonth() + 1);

    // 1) Contract near-end notifications
    const nearEndContracts = await db.rentalContract.findMany({
      where: { status: 'ACTIVE', endDate: { lte: oneMonthFromNow, gt: today }, deletedAt: null },
      select: { id: true, code: true },
      take: 100, // Phase 9 FIX: Limit to prevent unbounded query
    });

    const existingContractNotifs = await db.notification.findMany({
      where: { userId, type: 'CONTRACT_NEAR_END', isRead: false },
      select: { relatedId: true },
      take: 200, // Phase 9 FIX: Limit to prevent unbounded query
    });
    const existingContractIds = new Set(existingContractNotifs.map(n => n.relatedId));

    const newContractNotifs = nearEndContracts
      .filter(c => !existingContractIds.has(c.id))
      .map(c => ({
        userId,
        type: 'CONTRACT_NEAR_END' as const,
        title: 'قرارداد نزدیک پایان',
        message: `قرارداد ${c.code} کمتر از یک ماه تا پایان باقی مانده است`,
        relatedId: c.id,
      }));

    if (newContractNotifs.length > 0) {
      await db.notification.createMany({ data: newContractNotifs });
    }

    // 2) Overdue followup notifications
    const overdueFollowups = await db.followUp.findMany({
      where: { dueDate: { lt: today }, completed: false, userId, deletedAt: null },
      select: { id: true, type: true },
      take: 100, // Phase 9 FIX: Limit to prevent unbounded query
    });

    const existingOverdueNotifs = await db.notification.findMany({
      where: { userId, type: 'FOLLOWUP_OVERDUE', isRead: false },
      select: { relatedId: true },
      take: 200, // Phase 9 FIX: Limit
    });
    const existingOverdueIds = new Set(existingOverdueNotifs.map(n => n.relatedId));

    const newOverdueNotifs = overdueFollowups
      .filter(f => !existingOverdueIds.has(f.id))
      .map(f => ({
        userId,
        type: 'FOLLOWUP_OVERDUE' as const,
        title: 'پیگیری عقب‌افتاده',
        message: `پیگیری ${f.type} از مهلت خود گذشته است`,
        relatedId: f.id,
      }));

    if (newOverdueNotifs.length > 0) {
      await db.notification.createMany({ data: newOverdueNotifs });
    }

    // 3) Divar uncontacted notifications
    const divarUncontacted = await db.divarCustomerInfo.findMany({
      where: { contacted: false },
      select: { id: true, customerId: true },
      take: 100, // Phase 9 FIX: Limit to prevent unbounded query
    });

    const existingDivarNotifs = await db.notification.findMany({
      where: { userId, type: 'DIVAR_UNCONTACTED', isRead: false },
      select: { relatedId: true },
      take: 200, // Phase 9 FIX: Limit
    });
    const existingDivarIds = new Set(existingDivarNotifs.map(n => n.relatedId));

    const newDivarNotifs = divarUncontacted
      .filter(d => !existingDivarIds.has(d.customerId))
      .map(d => ({
        userId,
        type: 'DIVAR_UNCONTACTED' as const,
        title: 'مشتری دیوار تماس‌گرفته‌نشده',
        message: 'مشتری دیوار جدیدی وجود دارد که هنوز با آن تماس گرفته نشده',
        relatedId: d.customerId,
      }));

    if (newDivarNotifs.length > 0) {
      await db.notification.createMany({ data: newDivarNotifs });
    }

    // 4) Requirement near-deadline notifications
    const nearDeadlineRequirements = await db.customerRequirement.findMany({
      where: {
        isActive: true,
        deadline: { lte: oneMonthFromNow, gt: today },
        status: { notIn: ['DEAL_DONE', 'CANCELLED', 'ARCHIVED'] },
      },
      select: { id: true, code: true },
      take: 100, // Phase 9 FIX: Limit to prevent unbounded query
    });

    const existingReqNotifs = await db.notification.findMany({
      where: { userId, type: 'REQUEST_NEAR_DEADLINE', isRead: false },
      select: { relatedId: true },
      take: 200, // Phase 9 FIX: Limit
    });
    const existingReqIds = new Set(existingReqNotifs.map(n => n.relatedId));

    const newReqNotifs = nearDeadlineRequirements
      .filter(r => !existingReqIds.has(r.id))
      .map(r => ({
        userId,
        type: 'REQUEST_NEAR_DEADLINE' as const,
        title: 'درخواست نزدیک ددلاین',
        message: `درخواست ${r.code} مهلت نزدیک دارد`,
        relatedId: r.id,
      }));

    if (newReqNotifs.length > 0) {
      await db.notification.createMany({ data: newReqNotifs });
    }
  } catch (notifError) {
    log.error('Auto-notification error (non-blocking):', notifError);
  }
}

// ── Helper: Build month range for monthly trend ──
function getMonthRanges(months: number): { start: Date; end: Date; label: string; month: string }[] {
  const ranges: { start: Date; end: Date; label: string; month: string }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const monthStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
    // Persian month labels
    const persianMonths = [
      'ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن',
      'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر',
    ];
    const label = `${persianMonths[start.getMonth()]} ${start.getFullYear()}`;
    ranges.push({ start, end, label, month: monthStr });
  }
  return ranges;
}

export async function GET(request: NextRequest) {
  try {
    // ── AUTH + RBAC ──
    const authResult = await requirePermission(request, 'DASHBOARD_READ');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    // ── Dedup notification creation (side-effect-free pattern) ──
    await ensureNotifications(userId);

    // ── Check LRU dashboard cache ──
    const cacheKey = `${role}:${userId}`;
    const cachedData = dashboardCache.get(cacheKey);
    if (cachedData) {
      if (role === 'VIEWER') return jsonResponse(decryptRelatedEntities(applyViewerFilter(cachedData)));
      return jsonResponse(decryptRelatedEntities(cachedData));
    }

    // ── Compute stats using Iran timezone (UTC+3:30) ──
    const { today, tomorrow } = getIranToday();
    const oneMonthFromNow = new Date();
    oneMonthFromNow.setMonth(oneMonthFromNow.getMonth() + 1);
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    // ── Build scope-aware base filters ──
    const scopeFilter = role === 'CONSULTANT' ? { consultantId: userId } : {};
    const createdScopeFilter = role === 'CONSULTANT' ? { createdById: userId } : {};
    const userScopeFilter = role === 'CONSULTANT' ? { userId } : {};
    const reqConsultantFilter = role === 'CONSULTANT' ? { consultantId: userId } : {};

    // ===== PHASE 1: Core counts — all parallelized =====
    const [
      totalRental,
      totalSale,
      totalCustomers,
      totalContracts,
      totalRequirements,
      activeContracts,
      nearEndContracts,
      expiredContracts,
      overdueFollowups,
      todayFollowups,
      availableRental,
      availableSale,
      divarCustomers,
      uncontactedDivar,
      contractsNearDeadline,
      requirementsNearDeadline,
    ] = await Promise.all([
      // totalRental
      db.property.count({
        where: { listingType: 'rental', deletedAt: null, isActive: true, ...scopeFilter },
      }),
      // totalSale
      db.property.count({
        where: { listingType: 'sale', deletedAt: null, isActive: true, ...scopeFilter },
      }),
      // totalCustomers
      db.customer.count({ where: { deletedAt: null, isActive: true, ...createdScopeFilter } }),
      // totalContracts
      db.rentalContract.count({ where: { deletedAt: null, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) } }),
      // totalRequirements
      db.customerRequirement.count({ where: { isActive: true, ...reqConsultantFilter } }),
      // activeContracts
      db.rentalContract.count({ where: { status: 'ACTIVE', deletedAt: null, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) } }),
      // nearEndContracts
      db.rentalContract.count({ where: { status: 'NEAR_END', deletedAt: null, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) } }),
      // expiredContracts
      db.rentalContract.count({ where: { status: 'EXPIRED', deletedAt: null, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) } }),
      // overdueFollowups
      db.followUp.count({ where: { dueDate: { lt: today }, completed: false, deletedAt: null, ...userScopeFilter } }),
      // todayFollowups
      db.followUp.count({ where: { dueDate: { gte: today, lt: tomorrow }, completed: false, deletedAt: null, ...userScopeFilter } }),
      // availableRental
      db.property.count({
        where: { listingType: 'rental', deletedAt: null, isActive: true, rentalInfo: { fileStatus: 'AVAILABLE' }, ...scopeFilter },
      }),
      // availableSale
      db.property.count({
        where: { listingType: 'sale', deletedAt: null, isActive: true, saleInfo: { fileStatus: 'AVAILABLE' }, ...scopeFilter },
      }),
      // divarCustomers
      db.divarCustomerInfo.count({ where: role === 'CONSULTANT' ? { consultantId: userId } : {} }),
      // uncontactedDivar
      db.divarCustomerInfo.count({ where: { contacted: false, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) } }),
      // contractsNearDeadline (ending within 3 months)
      db.rentalContract.count({
        where: {
          endDate: { lte: threeMonthsFromNow, gte: today },
          status: { in: ['ACTIVE', 'NEAR_END'] },
          deletedAt: null,
          ...(role === 'CONSULTANT' ? { consultantId: userId } : {}),
        },
      }),
      // requirementsNearDeadline (deadline within 7 days)
      db.customerRequirement.count({
        where: {
          deadline: { lte: sevenDaysFromNow, gte: today },
          status: { notIn: ['DEAL_DONE', 'CANCELLED', 'DEADLINE_EXPIRED', 'ARCHIVED'] },
          isActive: true,
          ...reqConsultantFilter,
        },
      }),
    ]);

    // ===== PHASE 2: Breakdowns & financials — all parallelized =====
    const [
      propertiesByType,
      customerSources,
      rentalFileStatuses,
      saleFileStatuses,
      contractStatuses,
      requirementStatuses,
      activeRentalFinancials,
      dealDoneRequirements,
      dealDoneWithDates,
      allRequirementsCount,
    ] = await Promise.all([
      // propertyTypeBreakdown
      db.property.groupBy({
        by: ['propertyType'],
        where: { deletedAt: null, isActive: true, ...scopeFilter },
        _count: { propertyType: true },
      }),
      // customerSourceBreakdown — exclude soft-deleted customers
      db.customerSourceRecord.groupBy({
        by: ['source'],
        where: { customer: { deletedAt: null } },
        _count: { source: true },
      }),
      // rentalStatusBreakdown
      db.rentalInfo.groupBy({
        by: ['fileStatus'],
        _count: { fileStatus: true },
      }),
      // saleStatusBreakdown
      db.saleInfo.groupBy({
        by: ['fileStatus'],
        _count: { fileStatus: true },
      }),
      // contractStatusBreakdown
      db.rentalContract.groupBy({
        by: ['status'],
        where: { deletedAt: null, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) },
        _count: { status: true },
      }),
      // requirementStatusBreakdown
      db.customerRequirement.groupBy({
        by: ['status'],
        where: { isActive: true, ...reqConsultantFilter },
        _count: { status: true },
      }),
      // Financial: sum and average mortgage/rent for ACTIVE contracts
      db.rentalContract.aggregate({
        where: {
          status: { in: ['ACTIVE', 'NEAR_END'] },
          deletedAt: null,
          ...(role === 'CONSULTANT' ? { consultantId: userId } : {}),
        },
        _sum: { mortgageAmount: true, rentAmount: true },
        _avg: { mortgageAmount: true, rentAmount: true },
      }),
      // dealDoneCount (for matchSuccessRate)
      db.customerRequirement.count({
        where: { status: 'DEAL_DONE', ...reqConsultantFilter },
      }),
      // Deal-done requirements with dates (for avgDealTime)
      db.customerRequirement.findMany({
        where: { status: 'DEAL_DONE', ...reqConsultantFilter },
        select: { createdAt: true, updatedAt: true },
      }),
      // All requirements count (for matchSuccessRate denominator)
      db.customerRequirement.count({
        where: { ...reqConsultantFilter },
      }),
    ]);

    // ===== PHASE 3: Monthly trend (last 6 months) — parallelized =====
    const monthRanges = getMonthRanges(6);
    const monthlyTrendData = await Promise.all(
      monthRanges.map(async ({ start, end, label, month }) => {
        const [properties, customers, contracts, requirements] = await Promise.all([
          db.property.count({
            where: { createdAt: { gte: start, lt: end }, deletedAt: null, ...scopeFilter },
          }),
          db.customer.count({
            where: { createdAt: { gte: start, lt: end }, deletedAt: null, ...createdScopeFilter },
          }),
          db.rentalContract.count({
            where: { createdAt: { gte: start, lt: end }, deletedAt: null, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) },
          }),
          db.customerRequirement.count({
            where: { createdAt: { gte: start, lt: end }, isActive: true, ...reqConsultantFilter },
          }),
        ]);
        return { month, label, properties, customers, contracts, requirements };
      })
    );

    // ===== PHASE 4: Lists — all parallelized =====
    const [
      upcomingDeadlines,
      recentActivities,
      urgentFollowups,
      uncontactedDivarCustomers,
      topMatches,
      requirementsNearDeadlineList,
    ] = await Promise.all([
      // upcomingDeadlines (contracts ending within 3 months, max 5)
      db.rentalContract.findMany({
        where: {
          endDate: { lte: threeMonthsFromNow, gte: today },
          status: { in: ['ACTIVE', 'NEAR_END'] },
          deletedAt: null,
          ...(role === 'CONSULTANT' ? { consultantId: userId } : {}),
        },
        include: {
          property: { select: { code: true, title: true } },
          landlord: { select: { id: true, fullName: true, phonePrimary: true } },
          tenant: { select: { id: true, fullName: true, phonePrimary: true } },
        },
        orderBy: { endDate: 'asc' },
        take: 5,
      }),
      // recentActivities (recently created/updated items, max 10)
      db.auditLog.findMany({
        where: role === 'CONSULTANT' ? { userId } : {},
        include: { user: { select: { name: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      // urgentFollowups (overdue + today followups, max 5)
      db.followUp.findMany({
        where: {
          dueDate: { lte: tomorrow },
          completed: false,
          deletedAt: null,
          ...userScopeFilter,
        },
        include: {
          customer: { select: { fullName: true, phonePrimary: true } },
          contract: { select: { code: true } },
          user: { select: { name: true } },
        },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),
      // uncontactedDivarCustomers (divar customers not yet contacted, max 5)
      db.divarCustomerInfo.findMany({
        where: { contacted: false, ...(role === 'CONSULTANT' ? { consultantId: userId } : {}) },
        include: { customer: { select: { id: true, fullName: true, phonePrimary: true, code: true } } },
        take: 5,
      }),
      // topMatches (matches with highest scores, max 5)
      db.propertyMatch.findMany({
        where: { status: 'proposed', requirement: { isActive: true } },
        include: {
          property: { select: { code: true, title: true, propertyType: true, buildingArea: true, region: { select: { name: true } } } },
          requirement: { select: { code: true, customer: { select: { fullName: true } } } },
        },
        orderBy: { matchScore: 'desc' },
        take: 5,
      }),
      // requirementsNearDeadlineList (requirements with near deadlines, max 5)
      db.customerRequirement.findMany({
        where: {
          deadline: { lte: sevenDaysFromNow, gte: today },
          status: { notIn: ['DEAL_DONE', 'CANCELLED', 'DEADLINE_EXPIRED', 'ARCHIVED'] },
          isActive: true,
          ...reqConsultantFilter,
        },
        include: {
          customer: { select: { fullName: true, phonePrimary: true } },
          regions: { include: { region: { select: { name: true } } } },
        },
        orderBy: { deadline: 'asc' },
        take: 5,
      }),
    ]);

    // ===== COMPUTE DERIVED STATS =====

    // Financial: totalMortgageValue, totalRentValue, avgRentPrice, avgMortgagePrice
    const totalMortgageValue = Number(activeRentalFinancials._sum.mortgageAmount ?? 0);
    const totalRentValue = Number(activeRentalFinancials._sum.rentAmount ?? 0);
    const avgMortgagePrice = Number(activeRentalFinancials._avg.mortgageAmount ?? 0);
    const avgRentPrice = Number(activeRentalFinancials._avg.rentAmount ?? 0);

    // Breakdowns: convert groupBy arrays to simple objects
    const propertyTypeBreakdown: Record<string, number> = {};
    for (const p of propertiesByType) {
      propertyTypeBreakdown[p.propertyType] = p._count.propertyType;
    }

    const customerSourceBreakdown: Record<string, number> = {};
    for (const s of customerSources) {
      customerSourceBreakdown[s.source] = s._count.source;
    }

    const rentalStatusBreakdown: Record<string, number> = {};
    for (const r of rentalFileStatuses) {
      rentalStatusBreakdown[r.fileStatus] = r._count.fileStatus;
    }

    const saleStatusBreakdown: Record<string, number> = {};
    for (const s of saleFileStatuses) {
      saleStatusBreakdown[s.fileStatus] = s._count.fileStatus;
    }

    const contractStatusBreakdown: Record<string, number> = {};
    for (const c of contractStatuses) {
      contractStatusBreakdown[c.status] = c._count.status;
    }

    const requirementStatusBreakdown: Record<string, number> = {};
    for (const r of requirementStatuses) {
      requirementStatusBreakdown[r.status] = r._count.status;
    }

    // avgDealTime: average days from requirement creation to DEAL_DONE
    let avgDealTime = 0;
    if (dealDoneWithDates.length > 0) {
      const totalDays = dealDoneWithDates.reduce((sum, req) => {
        const days = Math.floor(
          (new Date(req.updatedAt).getTime() - new Date(req.createdAt).getTime()) / (1000 * 60 * 60 * 24)
        );
        return sum + Math.max(0, days);
      }, 0);
      avgDealTime = Math.round(totalDays / dealDoneWithDates.length);
    }

    // matchSuccessRate: percentage of requirements that reached DEAL_DONE
    const matchSuccessRate = allRequirementsCount > 0
      ? Math.round((dealDoneRequirements / allRequirementsCount) * 100)
      : 0;

    // ===== BUILD RESPONSE =====
    const statsData = {
      stats: {
        totalRental,
        totalSale,
        totalCustomers,
        totalContracts,
        totalRequirements,
        activeContracts,
        nearEndContracts,
        expiredContracts,
        overdueFollowups,
        todayFollowups,
        availableRental,
        availableSale,
        divarCustomers,
        uncontactedDivar,
        totalMortgageValue,
        totalRentValue,
        avgRentPrice,
        avgMortgagePrice,
        propertyTypeBreakdown,
        customerSourceBreakdown,
        rentalStatusBreakdown,
        saleStatusBreakdown,
        contractStatusBreakdown,
        requirementStatusBreakdown,
        monthlyTrend: monthlyTrendData,
        contractsNearDeadline,
        requirementsNearDeadline,
        avgDealTime,
        matchSuccessRate,
      },
      lists: {
        upcomingDeadlines,
        recentActivities,
        expiringContracts: upcomingDeadlines,
        urgentFollowups,
        uncontactedDivarCustomers,
        topMatches,
        contractsNearDeadline: upcomingDeadlines,
        requirementsNearDeadline: requirementsNearDeadlineList,
      },
    };

    // ── Store in LRU dashboard cache ──
    dashboardCache.set(cacheKey, statsData);

    // ── Return scope-filtered data ──
    if (role === 'VIEWER') return jsonResponse(decryptRelatedEntities(applyViewerFilter(statsData)));
    return jsonResponse(decryptRelatedEntities(statsData));
  } catch (error) {
    log.error('Dashboard error:', error);
    return errorResponse(ERRORS.DASHBOARD_ERROR, 500);
  }
}

// ── VIEWER-only data restriction ──
function applyViewerFilter(data: Record<string, unknown>): Record<string, unknown> {
  const s = data as Record<string, unknown>;
  const stats = s.stats as Record<string, unknown>;
  return {
    stats: {
      totalRental: stats?.totalRental ?? 0,
      totalSale: stats?.totalSale ?? 0,
      totalCustomers: stats?.totalCustomers ?? 0,
      totalContracts: stats?.totalContracts ?? 0,
      totalRequirements: stats?.totalRequirements ?? 0,
      activeContracts: stats?.activeContracts ?? 0,
      nearEndContracts: stats?.nearEndContracts ?? 0,
      expiredContracts: stats?.expiredContracts ?? 0,
      overdueFollowups: stats?.overdueFollowups ?? 0,
      todayFollowups: stats?.todayFollowups ?? 0,
      availableRental: stats?.availableRental ?? 0,
      availableSale: stats?.availableSale ?? 0,
      divarCustomers: stats?.divarCustomers ?? 0,
      uncontactedDivar: stats?.uncontactedDivar ?? 0,
      totalMortgageValue: stats?.totalMortgageValue ?? 0,
      totalRentValue: stats?.totalRentValue ?? 0,
      avgRentPrice: stats?.avgRentPrice ?? 0,
      avgMortgagePrice: stats?.avgMortgagePrice ?? 0,
      propertyTypeBreakdown: stats?.propertyTypeBreakdown ?? {},
      customerSourceBreakdown: stats?.customerSourceBreakdown ?? {},
      rentalStatusBreakdown: stats?.rentalStatusBreakdown ?? {},
      saleStatusBreakdown: stats?.saleStatusBreakdown ?? {},
      contractStatusBreakdown: stats?.contractStatusBreakdown ?? {},
      requirementStatusBreakdown: stats?.requirementStatusBreakdown ?? {},
      contractsNearDeadline: stats?.contractsNearDeadline ?? 0,
      requirementsNearDeadline: stats?.requirementsNearDeadline ?? 0,
      avgDealTime: stats?.avgDealTime ?? 0,
      matchSuccessRate: stats?.matchSuccessRate ?? 0,
    },
    // VIEWER does not get list details
    lists: {},
  };
}
