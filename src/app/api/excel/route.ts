import { db } from '@/lib/db';
import { errorResponse, requirePermission, JsonParseError, parseRequestBody } from '@/lib/api-helpers';
import { hashField } from '@/lib/encryption';
import { PERMISSIONS } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import * as ExcelJS from 'exceljs';
import { toJalaali } from 'jalaali-js';
import { createLogger } from '@/lib/logger';
const log = createLogger('Excel');

// ── L2 FIX: Maximum rows for Excel export — prevents OOM on large datasets ──
// C17 FIX: Reduced from 10000 to 5000 — each row with nested includes can be ~5KB in memory,
// so 10K rows × 5KB = 50MB+ just for data, plus ExcelJS workbook structure.
// 5000 rows is a safer limit that still covers normal use cases.
const MAX_EXPORT_ROWS = 5000;

import {
  PROPERTY_TYPE_MAP,
  DIRECTION_MAP as DIRECTION_MAP_CRM,
  RENTAL_STATUS_MAP,
  SALE_STATUS_MAP,
  REQUIREMENT_STATUS_MAP,
  CONTRACT_STATUS_MAP,
  CUSTOMER_SOURCE_MAP,
  CUSTOMER_ROLE_MAP,
  REQUIREMENT_TYPE_MAP,
  getUrgencyLabel,
  getImportanceLabel,
} from '@/lib/utils-crm';

// ==================== JALALI DATE HELPERS ====================

const JALALI_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

function toJalaliReadable(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`;
}

function toJalaliShort(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${j.jy}/${j.jm}/${j.jd}`;
}

function todayJalali(): string {
  const now = new Date();
  const j = toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return `${j.jy}-${j.jm}-${j.jd}`;
}

// ==================== EXCEL HELPERS ====================

type ExportFormat = 'summary' | 'full';

interface ExportParams {
  module: string;
  format: ExportFormat;
  ids?: string[];
  // Property filters
  regionId?: string;
  neighborhoodId?: string;
  listingType?: string;
  propertyType?: string;
  status?: string;
  direction?: string;
  hasParking?: string;
  hasElevator?: string;
  bedroomsMin?: string;
  bedroomsMax?: string;
  areaMin?: string;
  areaMax?: string;
  mortgageMin?: string;
  mortgageMax?: string;
  rentMin?: string;
  rentMax?: string;
  priceMin?: string;
  priceMax?: string;
  // Customer filters
  source?: string;
  role?: string;
  importanceMin?: string;
  importanceMax?: string;
  cooperationStatus?: string;
  contacted?: string;       // for divar customers
  cooperationResult?: string; // for divar customers
  // Requirement filters
  requirementType?: string;
  urgencyMin?: string;
  urgencyMax?: string;
  deadlineNear?: string;
  reviewed?: string;
  // Contract filters
  contractStatus?: string;
  nearEndMonths?: string;
  propertyId?: string;
  consultantId?: string;
  // Follow-up filters
  completed?: string;
  userId?: string;
  dueDateFrom?: string;
  dueDateTo?: string;
  // Search/filter results
  searchQuery?: string;
  searchBy?: string;
  // General
  active?: string;
}

function parseParams(request: NextRequest): ExportParams {
  const sp = new URL(request.url).searchParams;
  return {
    module: sp.get('module') || '',
    format: (sp.get('format') as ExportFormat) || 'summary',
    ids: sp.get('ids') ? sp.get('ids')!.split(',').filter(Boolean) : undefined,
    regionId: sp.get('regionId') || undefined,
    neighborhoodId: sp.get('neighborhoodId') || undefined,
    listingType: sp.get('listingType') || undefined,
    propertyType: sp.get('propertyType') || undefined,
    status: sp.get('status') || undefined,
    direction: sp.get('direction') || undefined,
    hasParking: sp.get('hasParking') || undefined,
    hasElevator: sp.get('hasElevator') || undefined,
    bedroomsMin: sp.get('bedroomsMin') || undefined,
    bedroomsMax: sp.get('bedroomsMax') || undefined,
    areaMin: sp.get('areaMin') || undefined,
    areaMax: sp.get('areaMax') || undefined,
    mortgageMin: sp.get('mortgageMin') || undefined,
    mortgageMax: sp.get('mortgageMax') || undefined,
    rentMin: sp.get('rentMin') || undefined,
    rentMax: sp.get('rentMax') || undefined,
    priceMin: sp.get('priceMin') || undefined,
    priceMax: sp.get('priceMax') || undefined,
    source: sp.get('source') || undefined,
    role: sp.get('role') || undefined,
    importanceMin: sp.get('importanceMin') || undefined,
    importanceMax: sp.get('importanceMax') || undefined,
    cooperationStatus: sp.get('cooperationStatus') || undefined,
    contacted: sp.get('contacted') || undefined,
    cooperationResult: sp.get('cooperationResult') || undefined,
    requirementType: sp.get('requirementType') || undefined,
    urgencyMin: sp.get('urgencyMin') || undefined,
    urgencyMax: sp.get('urgencyMax') || undefined,
    deadlineNear: sp.get('deadlineNear') || undefined,
    reviewed: sp.get('reviewed') || undefined,
    contractStatus: sp.get('contractStatus') || undefined,
    nearEndMonths: sp.get('nearEndMonths') || undefined,
    propertyId: sp.get('propertyId') || undefined,
    consultantId: sp.get('consultantId') || undefined,
    completed: sp.get('completed') || undefined,
    userId: sp.get('userId') || undefined,
    dueDateFrom: sp.get('dueDateFrom') || undefined,
    dueDateTo: sp.get('dueDateTo') || undefined,
    searchQuery: sp.get('searchQuery') || undefined,
    searchBy: sp.get('searchBy') || undefined,
    active: sp.get('active') || undefined,
  };
}

function safeNum(val: unknown): number {
  if (val === null || val === undefined) return 0;
  const n = typeof val === 'string' ? parseInt(val) : Number(val);
  return isNaN(n) ? 0 : n;
}

function safeBigInt(val: unknown): number {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'bigint') return Number(val);
  const n = typeof val === 'string' ? parseInt(val) : Number(val);
  return isNaN(n) ? 0 : n;
}

// ── Filter-param guards: invalid input is SKIPPED, never NaN/BigInt-throw (500) ──
function safeIntParam(val: string | undefined): number | undefined {
  if (!val) return undefined;
  const n = parseInt(val, 10);
  return isNaN(n) ? undefined : n;
}

function safeBigIntParam(val: string | undefined): bigint | undefined {
  if (!val) return undefined;
  if (!/^\d+$/.test(val)) return undefined;
  try {
    return BigInt(val);
  } catch {
    return undefined;
  }
}

// Build OR conditions for code/title search — mirrors the properties list route so
// exported rows match exactly what the user sees on screen.
function buildPropertySearchConditions(search: string): Record<string, unknown>[] {
  const normalizedSearch = search
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());

  // Purely numeric input (e.g. "18") also matches the padded code format "P-00018"
  const isNumericOnly = /^[\d]+$/.test(normalizedSearch);
  const paddedCode = isNumericOnly ? `P-${normalizedSearch.padStart(5, '0')}` : null;

  const conditions: Record<string, unknown>[] = [
    { code: { contains: normalizedSearch } },
    { title: { contains: search } },
  ];
  if (paddedCode) {
    conditions.push({ code: { contains: paddedCode } });
  }
  return conditions;
}

function applyHeaderStyle(headerRow: ExcelJS.Row): void {
  headerRow.font = { bold: true, color: { argb: 'FFFFFF' }, size: 12, name: 'B Nazanin' };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: '4472C4' },
  };
  headerRow.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  headerRow.height = 30;
}

function applyDataStyle(sheet: ExcelJS.Worksheet): void {
  for (let i = 2; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    row.font = { size: 11, name: 'B Nazanin' };
    row.alignment = { vertical: 'middle', wrapText: false };
  }
}

function freezeHeader(sheet: ExcelJS.Worksheet): void {
  sheet.views = [{ state: 'frozen', ySplit: 1, rightToLeft: true }];
}

function setColumnWidths(sheet: ExcelJS.Worksheet, widths: number[]): void {
  sheet.columns.forEach((col, idx) => {
    col.width = widths[idx] || 15;
  });
}

function applyNumberFormat(sheet: ExcelJS.Worksheet, numberColumns: number[]): void {
  for (let i = 2; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    for (const colNum of numberColumns) {
      const cell = row.getCell(colNum);
      if (cell.value !== null && cell.value !== undefined && cell.value !== '') {
        cell.numFmt = '#,##0';
      }
    }
  }
}

function buildFilename(prefix: string, format: ExportFormat): string {
  const date = todayJalali();
  const suffix = format === 'full' ? 'کامل' : 'خلاصه';
  return `${prefix}_${suffix}_${date}.xlsx`;
}

function sanitizeFilename(filename: string): string {
  // Encode filename for Content-Disposition header (RFC 5987)
  return encodeURIComponent(filename);
}

// ==================== MAIN GET HANDLER ====================

export async function GET(request: NextRequest) {
  try {
    // ── C1 FIX: Require EXPORT_DATA permission (ADMIN + MANAGER only) ──
    const authResult = await requirePermission(request, 'EXPORT_DATA');
    if (authResult instanceof NextResponse) return authResult;

    const params = parseParams(request);

    if (!params.module) {
      return errorResponse('نوع گزارش مشخص نشده', 400);
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CRM املاک اصفهان';
    workbook.created = new Date();

    let filename = '';

    switch (params.module) {
      // Property exports
      case 'properties-rental':
        filename = await exportPropertiesRental(workbook, params);
        break;
      case 'properties-sale':
        filename = await exportPropertiesSale(workbook, params);
        break;
      // Customer exports
      case 'customers':
        filename = await exportCustomers(workbook, params);
        break;
      case 'customers-divar':
        filename = await exportCustomersDivar(workbook, params);
        break;
      case 'customers-internal':
        filename = await exportCustomersInternal(workbook, params);
        break;
      // Requirement exports
      case 'requirements':
        filename = await exportRequirements(workbook, params);
        break;
      case 'unreviewed-requirements':
        filename = await exportUnreviewedRequirements(workbook, params);
        break;
      case 'urgent-requirements':
        filename = await exportUrgentRequirements(workbook, params);
        break;
      // Match exports
      case 'matches':
        filename = await exportMatches(workbook, params);
        break;
      // Contract exports
      case 'contracts':
        filename = await exportContracts(workbook, params);
        break;
      // Deadline exports
      case 'deadlines':
        filename = await exportDeadlines(workbook, params);
        break;
      // Follow-up exports
      case 'followups':
        filename = await exportFollowups(workbook, params);
        break;
      // Search/Filter result exports
      case 'search-results':
        filename = await exportSearchResults(workbook, params);
        break;
      case 'filtered-results':
        filename = await exportFilteredResults(workbook, params);
        break;
      default:
        return errorResponse('نوع گزارش نامعتبر', 400);
    }

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();

    // Return file as download with proper headers
    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${sanitizeFilename(filename)}`,
        'Access-Control-Expose-Headers': 'Content-Disposition',
      },
    });
  } catch (error) {
    log.error('Excel export error:', error);
    return errorResponse('خطا در تولید فایل اکسل', 500);
  }
}

// Keep POST for backward compatibility
export async function POST(request: NextRequest) {
  try {
    // ── C1 FIX: Require EXPORT_DATA permission (ADMIN + MANAGER only) ──
    const authResult = await requirePermission(request, 'EXPORT_DATA');
    if (authResult instanceof NextResponse) return authResult;

    const body = await parseRequestBody(request);
    const { module, filters, format = 'summary', ids } = body;

    if (!module) {
      return errorResponse('نوع گزارش مشخص نشده', 400);
    }

    // Convert POST body to ExportParams and delegate to GET logic
    const params: ExportParams = {
      module,
      format: format as ExportFormat,
      ids,
      ...filters,
    };

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CRM املاک اصفهان';
    workbook.created = new Date();

    let filename = '';

    switch (module) {
      case 'properties-rental':
        filename = await exportPropertiesRental(workbook, params);
        break;
      case 'properties-sale':
        filename = await exportPropertiesSale(workbook, params);
        break;
      case 'customers':
        filename = await exportCustomers(workbook, params);
        break;
      case 'customers-divar':
        filename = await exportCustomersDivar(workbook, params);
        break;
      case 'customers-internal':
        filename = await exportCustomersInternal(workbook, params);
        break;
      case 'requirements':
        filename = await exportRequirements(workbook, params);
        break;
      case 'unreviewed-requirements':
        filename = await exportUnreviewedRequirements(workbook, params);
        break;
      case 'urgent-requirements':
        filename = await exportUrgentRequirements(workbook, params);
        break;
      case 'matches':
        filename = await exportMatches(workbook, params);
        break;
      case 'contracts':
        filename = await exportContracts(workbook, params);
        break;
      case 'deadlines':
        filename = await exportDeadlines(workbook, params);
        break;
      case 'followups':
        filename = await exportFollowups(workbook, params);
        break;
      case 'search-results':
        filename = await exportSearchResults(workbook, params);
        break;
      case 'filtered-results':
        filename = await exportFilteredResults(workbook, params);
        break;
      // Backward compat: 'properties' maps to rental
      case 'properties':
        params.listingType = 'rental';
        filename = await exportPropertiesRental(workbook, params);
        break;
      default:
        return errorResponse('نوع گزارش نامعتبر', 400);
    }

    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${sanitizeFilename(filename)}`,
      },
    });
  } catch (error) {
    log.error('Excel export error:', error);
    return errorResponse('خطا در تولید فایل اکسل', 500);
  }
}

// ==================== PROPERTY RENTAL EXPORT ====================

async function exportPropertiesRental(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = { deletedAt: null, listingType: 'rental' };

  // Apply ID filter for selected rows
  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }

  // Search query — same code/title matching as the list view
  if (params.searchQuery) {
    where.OR = buildPropertySearchConditions(params.searchQuery);
  }

  // Active filter
  if (params.active === 'true') where.isActive = true;
  else if (params.active === 'false') where.isActive = false;

  // Region/neighborhood filters
  if (params.regionId) where.regionId = params.regionId;
  if (params.neighborhoodId) where.neighborhoodId = params.neighborhoodId;

  // Property type filter
  if (params.propertyType) where.propertyType = params.propertyType;

  // Direction filter
  if (params.direction) where.direction = params.direction;

  // Boolean feature filters
  if (params.hasParking === 'true') where.hasParking = true;
  if (params.hasElevator === 'true') where.hasElevator = true;

  // Numeric range filters — safeIntParam: invalid input is skipped
  const bedroomsMin = safeIntParam(params.bedroomsMin);
  const bedroomsMax = safeIntParam(params.bedroomsMax);
  if (bedroomsMin !== undefined || bedroomsMax !== undefined) {
    const bedWhere: Record<string, unknown> = {};
    if (bedroomsMin !== undefined) bedWhere.gte = bedroomsMin;
    if (bedroomsMax !== undefined) bedWhere.lte = bedroomsMax;
    where.bedrooms = bedWhere;
  }
  const areaMin = safeIntParam(params.areaMin);
  const areaMax = safeIntParam(params.areaMax);
  if (areaMin !== undefined || areaMax !== undefined) {
    const areaWhere: Record<string, unknown> = {};
    if (areaMin !== undefined) areaWhere.gte = areaMin;
    if (areaMax !== undefined) areaWhere.lte = areaMax;
    where.buildingArea = areaWhere;
  }

  // Rental-specific filters via nested rentalInfo
  // FIX: where.rentalInfo must receive rentalNested (mortgage/rent ranges were
  // previously built into rentalNested but then silently dropped).
  const rentalNested: Record<string, unknown> = {};
  if (params.status) rentalNested.fileStatus = params.status;

  const mortgageMin = safeBigIntParam(params.mortgageMin);
  const mortgageMax = safeBigIntParam(params.mortgageMax);
  if (mortgageMin !== undefined || mortgageMax !== undefined) {
    const mortWhere: Record<string, unknown> = {};
    if (mortgageMin !== undefined) mortWhere.gte = mortgageMin;
    if (mortgageMax !== undefined) mortWhere.lte = mortgageMax;
    rentalNested.mortgageAmount = mortWhere;
  }
  const rentMin = safeBigIntParam(params.rentMin);
  const rentMax = safeBigIntParam(params.rentMax);
  if (rentMin !== undefined || rentMax !== undefined) {
    const rentWhere: Record<string, unknown> = {};
    if (rentMin !== undefined) rentWhere.gte = rentMin;
    if (rentMax !== undefined) rentWhere.lte = rentMax;
    rentalNested.rentAmount = rentWhere;
  }

  if (Object.keys(rentalNested).length > 0) where.rentalInfo = rentalNested;

  const includeBase = {
    region: { select: { name: true } },
    neighborhood: { select: { name: true } },
    landlord: { select: { fullName: true, phonePrimary: true } },
    rentalInfo: true,
    consultant: { select: { name: true } },
    createdBy: { select: { name: true } },
    statusHistory: { orderBy: { changedAt: 'desc' as const }, take: 5 },
  };

  const includeFull = {
    ...includeBase,
  };

  const properties = await db.property.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: params.format === 'full' ? includeFull : includeBase,
    orderBy: { createdAt: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('املاک اجاره');

  // Summary headers (key fields)
  const summaryHeaders = [
    'کد', 'عنوان', 'نوع ملک', 'منطقه', 'محله', 'آدرس',
    'متراژ', 'خواب', 'طبقه', 'سال ساخت', 'جهت', 'پارکینگ', 'آسانسور',
    'رهن', 'اجاره', 'وضعیت فایل', 'مالک', 'تلفن مالک', 'تاریخ ایجاد',
  ];

  // Full headers (all fields including owner info, contract info, status history)
  const fullHeaders = [
    'کد', 'عنوان', 'نوع ملک', 'منطقه', 'محله', 'آدرس',
    'متراژ', 'متراژ زمین', 'متراژ reception', 'خواب', 'طبقه', 'تعداد طبقات',
    'واحد در طبقه', 'شماره واحد', 'سال ساخت', 'جهت', 'عرض عبور',
    'پارکینگ', 'تعداد پارکینگ', 'آسانسور', 'انباری', 'بالکن', 'تلفن',
    'وضعیت سکونت', 'حداکثر سکنه', 'نمای ساختمان', 'توال ایرانی', 'توال فرنگی',
    'کابینت', 'شیرآلات', 'پرده', 'کاغذ دیواری', 'کمد دیواری', 'تصویری',
    'بازسازی شده', 'سرویس بهداشتی', 'سیستم گرمایش', 'سیستم سرمایش',
    'نوع آشپزخانه', 'نوع کف', 'امکانات دیگر',
    'رهن', 'اجاره', 'نوع انتقال', 'تبدیل‌پذیر', 'حداقل رهن', 'حداکثر اجاره',
    'شرایط پرداخت', 'روش پرداخت', 'فقط خانواده', 'مجوز مجرد', 'مجوز حیوان',
    'محدودیت کسب‌وکار', 'شرایط موجر', 'وضعیت فایل',
    'مالک', 'تلفن اصلی مالک', 'تلفن دوم مالک',
    'مشاور مسئول', 'ایجادکننده', 'منبع', 'لینک دیوار',
    'توضیحات داخل', 'توضیحات عمومی', 'یادداشت',
    'تاریخ ایجاد', 'تاریخ آخرین پیگیری',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  // Column widths
  const summaryWidths = [10, 25, 12, 15, 15, 30, 10, 8, 8, 10, 12, 8, 8, 15, 15, 15, 20, 15, 15];
  const fullWidths = [
    10, 25, 12, 15, 15, 30, // basic
    10, 10, 10, 8, 8, 8, 8, 10, 10, 12, 10, // dimensions
    8, 8, 8, 8, 8, 8, // features booleans
    12, 8, 12, 8, 8, // occupancy & toilet
    8, 8, 8, 8, 8, 8, // interior features
    8, 12, 12, 12, 12, 12, // systems
    20, // other features
    15, 15, 12, 8, 15, 15, // rental amounts
    15, 12, 8, 8, 8, // rental conditions
    15, 15, 15, // rental restrictions
    20, 15, 15, // owner
    15, 15, 12, 20, // consultant/source
    30, 30, 30, // descriptions
    15, 15, // dates
  ];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const prop of properties) {
    const ri = prop.rentalInfo;

    if (isFull) {
      const row = sheet.addRow([
        prop.code,
        prop.title,
        PROPERTY_TYPE_MAP[prop.propertyType] || prop.propertyType,
        prop.region?.name || '',
        prop.neighborhood?.name || '',
        prop.address || '',
        prop.buildingArea || '',
        prop.landArea || '',
        prop.receptionArea || '',
        prop.bedrooms || '',
        prop.floor || '',
        prop.totalFloors || '',
        prop.unitsPerFloor || '',
        prop.unitNumber || '',
        prop.yearBuilt || '',
        DIRECTION_MAP_CRM[prop.direction || ''] || prop.direction || '',
        prop.passageWidth || '',
        prop.hasParking ? '✓' : '✗',
        prop.parkingCount || 0,
        prop.hasElevator ? '✓' : '✗',
        prop.hasStorage ? '✓' : '✗',
        prop.hasBalcony ? '✓' : '✗',
        prop.hasPhone ? '✓' : '✗',
        prop.occupancyStatus || '',
        prop.maxOccupants || '',
        prop.buildingFacade || '',
        prop.hasIranianToilet ? '✓' : '✗',
        prop.hasWesternToilet ? '✓' : '✗',
        prop.hasCabinet ? '✓' : '✗',
        prop.hasFaucets ? '✓' : '✗',
        prop.hasCurtain ? '✓' : '✗',
        prop.hasWallpaper ? '✓' : '✗',
        prop.hasWallCloset ? '✓' : '✗',
        prop.hasVideoIntercom ? '✓' : '✗',
        prop.isRenovated ? '✓' : '✗',
        prop.bathroomType || '',
        prop.heatingType || '',
        prop.coolingType || '',
        prop.kitchenType || '',
        prop.floorType || '',
        prop.otherFeatures || '',
        ri ? safeBigInt(ri.mortgageAmount) : 0,
        ri ? safeBigInt(ri.rentAmount) : 0,
        ri?.transferType || '',
        ri?.convertible ? '✓' : '✗',
        ri ? safeBigInt(ri.minMortgage) : 0,
        ri ? safeBigInt(ri.maxRent) : 0,
        ri?.paymentConditions || '',
        ri?.paymentMethod || '',
        ri?.onlyFamily ? '✓' : '✗',
        ri?.singlesAllowed ? '✓' : '✗',
        ri?.petAllowed ? '✓' : '✗',
        ri?.businessRestriction || '',
        ri?.landlordConditions || '',
        ri ? (RENTAL_STATUS_MAP[ri.fileStatus] || ri.fileStatus) : '',
        prop.landlord?.fullName || '',
        prop.landlordPhonePrimary || prop.landlord?.phonePrimary || '',
        prop.landlordPhoneSecondary || '',
        prop.consultant?.name || '',
        prop.createdBy?.name || '',
        prop.source || '',
        prop.divarLink || '',
        prop.internalNotes || '',
        prop.publicDescription || '',
        prop.publicDescription || '',
        toJalaliReadable(prop.createdAt),
        prop.lastFollowUpAt ? toJalaliReadable(prop.lastFollowUpAt) : '',
      ]);

      // Ensure numeric cells are proper numbers
      const numericCols = [7, 8, 9, 10, 11, 12, 13, 15, 24, 43, 44, 47, 48]; // area, bedrooms, floor, amounts
      for (const colIdx of numericCols) {
        const cell = row.getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) {
          cell.numFmt = '#,##0';
        }
      }
    } else {
      const row = sheet.addRow([
        prop.code,
        prop.title,
        PROPERTY_TYPE_MAP[prop.propertyType] || prop.propertyType,
        prop.region?.name || '',
        prop.neighborhood?.name || '',
        prop.address || '',
        prop.buildingArea || '',
        prop.bedrooms || '',
        prop.floor || '',
        prop.yearBuilt || '',
        DIRECTION_MAP_CRM[prop.direction || ''] || prop.direction || '',
        prop.hasParking ? '✓' : '✗',
        prop.hasElevator ? '✓' : '✗',
        ri ? safeBigInt(ri.mortgageAmount) : 0,
        ri ? safeBigInt(ri.rentAmount) : 0,
        ri ? (RENTAL_STATUS_MAP[ri.fileStatus] || ri.fileStatus) : '',
        prop.landlord?.fullName || '',
        prop.landlord?.phonePrimary || '',
        toJalaliReadable(prop.createdAt),
      ]);

      // Numeric cells: meter, mortgage, rent
      const numericCols = [7, 8, 9, 10, 14, 15];
      for (const colIdx of numericCols) {
        const cell = row.getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) {
          cell.numFmt = '#,##0';
        }
      }
    }
  }

  applyDataStyle(sheet);

  // In full export, add status history as separate sheet
  if (isFull && properties.length > 0) {
    const histSheet = workbook.addWorksheet('تاریخچه وضعیت');
    const histHeaders = ['کد ملک', 'وضعیت قبلی', 'وضعیت جدید', 'تاریخ تغییر', 'توضیحات'];
    const histHeaderRow = histSheet.addRow(histHeaders);
    applyHeaderStyle(histHeaderRow);
    freezeHeader(histSheet);
    setColumnWidths(histSheet, [12, 15, 15, 18, 30]);

    for (const prop of properties) {
      if (prop.statusHistory && Array.isArray(prop.statusHistory)) {
        for (const hist of prop.statusHistory) {
          histSheet.addRow([
            prop.code,
            hist.oldStatus ? (RENTAL_STATUS_MAP[hist.oldStatus] || hist.oldStatus) : '',
            RENTAL_STATUS_MAP[hist.newStatus] || hist.newStatus,
            toJalaliReadable(hist.changedAt),
            hist.note || '',
          ]);
        }
      }
    }
    applyDataStyle(histSheet);
  }

  return buildFilename('املاک_اجاره', params.format);
}

// ==================== PROPERTY SALE EXPORT ====================

async function exportPropertiesSale(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = { deletedAt: null, listingType: 'sale' };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }

  // Search query — same code/title matching as the list view
  if (params.searchQuery) {
    where.OR = buildPropertySearchConditions(params.searchQuery);
  }

  if (params.active === 'true') where.isActive = true;
  if (params.regionId) where.regionId = params.regionId;
  if (params.neighborhoodId) where.neighborhoodId = params.neighborhoodId;
  if (params.propertyType) where.propertyType = params.propertyType;
  if (params.direction) where.direction = params.direction;
  if (params.hasParking === 'true') where.hasParking = true;
  if (params.hasElevator === 'true') where.hasElevator = true;

  const bedroomsMin = safeIntParam(params.bedroomsMin);
  const bedroomsMax = safeIntParam(params.bedroomsMax);
  if (bedroomsMin !== undefined || bedroomsMax !== undefined) {
    const bedWhere: Record<string, unknown> = {};
    if (bedroomsMin !== undefined) bedWhere.gte = bedroomsMin;
    if (bedroomsMax !== undefined) bedWhere.lte = bedroomsMax;
    where.bedrooms = bedWhere;
  }
  const areaMin = safeIntParam(params.areaMin);
  const areaMax = safeIntParam(params.areaMax);
  if (areaMin !== undefined || areaMax !== undefined) {
    const areaWhere: Record<string, unknown> = {};
    if (areaMin !== undefined) areaWhere.gte = areaMin;
    if (areaMax !== undefined) areaWhere.lte = areaMax;
    where.buildingArea = areaWhere;
  }

  // Sale-specific filters via nested saleInfo
  const saleNested: Record<string, unknown> = {};
  if (params.status) saleNested.fileStatus = params.status;
  const priceMin = safeBigIntParam(params.priceMin);
  const priceMax = safeBigIntParam(params.priceMax);
  if (priceMin !== undefined || priceMax !== undefined) {
    const priceWhere: Record<string, unknown> = {};
    if (priceMin !== undefined) priceWhere.gte = priceMin;
    if (priceMax !== undefined) priceWhere.lte = priceMax;
    saleNested.totalPrice = priceWhere;
  }
  if (Object.keys(saleNested).length > 0) where.saleInfo = saleNested;

  const includeBase = {
    region: { select: { name: true } },
    neighborhood: { select: { name: true } },
    landlord: { select: { fullName: true, phonePrimary: true } },
    saleInfo: true,
    consultant: { select: { name: true } },
    createdBy: { select: { name: true } },
    statusHistory: { orderBy: { changedAt: 'desc' as const }, take: 5 },
  };

  const includeFull = {
    ...includeBase,
  };

  const properties = await db.property.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: params.format === 'full' ? includeFull : includeBase,
    orderBy: { createdAt: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('املاک فروش');

  const summaryHeaders = [
    'کد', 'عنوان', 'نوع ملک', 'منطقه', 'محله', 'آدرس',
    'متراژ', 'خواب', 'طبقه', 'سال ساخت', 'جهت', 'پارکینگ', 'آسانسور',
    'قیمت فروش', 'قیمت متری', 'وضعیت فایل', 'مالک', 'تلفن مالک', 'تاریخ ایجاد',
  ];

  const fullHeaders = [
    'کد', 'عنوان', 'نوع ملک', 'منطقه', 'محله', 'آدرس',
    'متراژ', 'متراژ زمین', 'خواب', 'طبقه', 'تعداد طبقات',
    'سال ساخت', 'جهت', 'عرض عبور',
    'پارکینگ', 'تعداد پارکینگ', 'آسانسور', 'انباری', 'بالکن',
    'وضعیت سکونت', 'نمای ساختمان',
    'قیمت فروش', 'قیمت متری', 'قیمت متری دستی', 'وام', 'مبلغ وام',
    'تبدیل‌پذیر', 'شرایط تبدیل', 'نوع سند', 'تاریخ تخلیه', 'وضعیت سکونت فروش',
    'وضعیت فایل',
    'مالک', 'تلفن اصلی مالک', 'تلفن دوم مالک',
    'مشاور مسئول', 'ایجادکننده', 'منبع', 'لینک دیوار',
    'توضیحات داخل', 'توضیحات عمومی',
    'تاریخ ایجاد', 'تاریخ آخرین پیگیری',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [10, 25, 12, 15, 15, 30, 10, 8, 8, 10, 12, 8, 8, 15, 15, 15, 20, 15, 15];
  const fullWidths = [
    10, 25, 12, 15, 15, 30, 10, 10, 8, 8, 8, 10, 12, 10,
    8, 8, 8, 8, 8, 12, 12,
    15, 15, 8, 8, 15, 8, 15, 12, 12,
    15, 20, 15, 15, 15, 15, 12, 20,
    30, 30, 15, 15,
  ];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const prop of properties) {
    const si = prop.saleInfo;

    if (isFull) {
      const row = sheet.addRow([
        prop.code,
        prop.title,
        PROPERTY_TYPE_MAP[prop.propertyType] || prop.propertyType,
        prop.region?.name || '',
        prop.neighborhood?.name || '',
        prop.address || '',
        prop.buildingArea || '',
        prop.landArea || '',
        prop.bedrooms || '',
        prop.floor || '',
        prop.totalFloors || '',
        prop.yearBuilt || '',
        DIRECTION_MAP_CRM[prop.direction || ''] || prop.direction || '',
        prop.passageWidth || '',
        prop.hasParking ? '✓' : '✗',
        prop.parkingCount || 0,
        prop.hasElevator ? '✓' : '✗',
        prop.hasStorage ? '✓' : '✗',
        prop.hasBalcony ? '✓' : '✗',
        prop.occupancyStatus || '',
        prop.buildingFacade || '',
        si ? safeBigInt(si.totalPrice) : 0,
        si ? safeBigInt(si.pricePerSqm) : 0,
        si?.manualPricePerSqm ? '✓' : '✗',
        si?.hasLoan ? '✓' : '✗',
        si ? safeBigInt(si.loanAmount) : 0,
        si?.exchangeable ? '✓' : '✗',
        si?.exchangeConditions || '',
        si?.deedType || '',
        si?.evacuationDate || '',
        si?.occupancyStatus || '',
        si ? (SALE_STATUS_MAP[si.fileStatus] || si.fileStatus) : '',
        prop.landlord?.fullName || '',
        prop.landlordPhonePrimary || prop.landlord?.phonePrimary || '',
        prop.landlordPhoneSecondary || '',
        prop.consultant?.name || '',
        prop.createdBy?.name || '',
        prop.source || '',
        prop.divarLink || '',
        prop.internalNotes || '',
        prop.publicDescription || '',
        toJalaliReadable(prop.createdAt),
        prop.lastFollowUpAt ? toJalaliReadable(prop.lastFollowUpAt) : '',
      ]);

      const numericCols = [7, 8, 9, 10, 11, 12, 16, 22, 23, 25];
      for (const colIdx of numericCols) {
        const cell = row.getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    } else {
      const row = sheet.addRow([
        prop.code,
        prop.title,
        PROPERTY_TYPE_MAP[prop.propertyType] || prop.propertyType,
        prop.region?.name || '',
        prop.neighborhood?.name || '',
        prop.address || '',
        prop.buildingArea || '',
        prop.bedrooms || '',
        prop.floor || '',
        prop.yearBuilt || '',
        DIRECTION_MAP_CRM[prop.direction || ''] || prop.direction || '',
        prop.hasParking ? '✓' : '✗',
        prop.hasElevator ? '✓' : '✗',
        si ? safeBigInt(si.totalPrice) : 0,
        si ? safeBigInt(si.pricePerSqm) : 0,
        si ? (SALE_STATUS_MAP[si.fileStatus] || si.fileStatus) : '',
        prop.landlord?.fullName || '',
        prop.landlord?.phonePrimary || '',
        toJalaliReadable(prop.createdAt),
      ]);

      const numericCols = [7, 8, 9, 10, 14, 15];
      for (const colIdx of numericCols) {
        const cell = row.getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    }
  }

  applyDataStyle(sheet);

  // Full export: separate status history sheet
  if (isFull && properties.length > 0) {
    const histSheet = workbook.addWorksheet('تاریخچه وضعیت');
    const histHeaders = ['کد ملک', 'وضعیت قبلی', 'وضعیت جدید', 'تاریخ تغییر', 'توضیحات'];
    const histHeaderRow = histSheet.addRow(histHeaders);
    applyHeaderStyle(histHeaderRow);
    freezeHeader(histSheet);
    setColumnWidths(histSheet, [12, 15, 15, 18, 30]);

    for (const prop of properties) {
      if (prop.statusHistory && Array.isArray(prop.statusHistory)) {
        for (const hist of prop.statusHistory) {
          histSheet.addRow([
            prop.code,
            hist.oldStatus ? (SALE_STATUS_MAP[hist.oldStatus] || hist.oldStatus) : '',
            SALE_STATUS_MAP[hist.newStatus] || hist.newStatus,
            toJalaliReadable(hist.changedAt),
            hist.note || '',
          ]);
        }
      }
    }
    applyDataStyle(histSheet);
  }

  return buildFilename('املاک_فروش', params.format);
}

// ==================== CUSTOMER EXPORT ====================

async function exportCustomers(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = { deletedAt: null };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  // Mirror the customers list view: inactive customers are hidden by default
  if (params.active !== 'false') where.isActive = true;
  if (params.regionId) where.regionId = params.regionId;
  if (params.role) where.roles = { some: { role: params.role } };
  const importanceMin = safeIntParam(params.importanceMin);
  const importanceMax = safeIntParam(params.importanceMax);
  if (importanceMin !== undefined || importanceMax !== undefined) {
    const impWhere: Record<string, unknown> = {};
    if (importanceMin !== undefined) impWhere.gte = importanceMin;
    if (importanceMax !== undefined) impWhere.lte = importanceMax;
    where.importance = impWhere;
  }
  if (params.cooperationStatus) where.cooperationStatus = params.cooperationStatus;
  if (params.source) where.source = { source: params.source };

  // Search query — mirrors the customers list route (name/code contains + phone/nationalId hash)
  if (params.searchQuery) {
    const search = params.searchQuery;
    const searchBy = params.searchBy || 'all';
    let searchOrConditions: Record<string, unknown>[];
    if (searchBy === 'code') {
      searchOrConditions = [{ code: { contains: search } }];
    } else if (searchBy === 'name') {
      searchOrConditions = [
        { fullName: { contains: search } },
        { firstName: { contains: search } },
        { lastName: { contains: search } },
      ];
    } else if (searchBy === 'phone') {
      const normalizedSearch = search.replace(/\D/g, '');
      searchOrConditions = [{ phoneHash: hashField(normalizedSearch) }];
    } else {
      searchOrConditions = [
        { fullName: { contains: search } },
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { code: { contains: search } },
      ];
      const normalizedSearch = search.replace(/\D/g, '');
      // Phone search: if looks like a phone number (digits, length > 8)
      if (normalizedSearch.length > 8 && /^\d+$/.test(normalizedSearch)) {
        searchOrConditions.push({ phoneHash: hashField(normalizedSearch) });
      }
      // National ID search: exactly 10 digits
      if (normalizedSearch.length === 10 && /^\d{10}$/.test(normalizedSearch)) {
        searchOrConditions.push({ nationalIdHash: hashField(normalizedSearch) });
      }
    }
    if (params.source) {
      // Both search AND source: combine with AND
      delete where.source;
      where.AND = [{ OR: searchOrConditions }, { source: { source: params.source } }];
    } else {
      where.OR = searchOrConditions;
    }
  }

  const includeBase = {
    region: { select: { name: true } },
    roles: true,
    source: true,
    createdBy: { select: { name: true } },
    divarInfo: true,
    internalInfo: true,
  };

  const includeFull = {
    ...includeBase,
  };

  const customers = await db.customer.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: params.format === 'full' ? includeFull : includeBase,
    orderBy: { createdAt: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('مشتریان');

  const summaryHeaders = [
    'کد', 'نام', 'تلفن اصلی', 'تلفن دوم', 'منطقه', 'نقش‌ها',
    'منبع', 'اهمیت', 'وضعیت همکاری', 'تاریخ ایجاد',
  ];

  const fullHeaders = [
    'کد', 'نام', 'نام خانوادگی', 'تلفن اصلی', 'تلفن دوم', 'تلفن ثابت',
    'کد ملی', 'منطقه', 'نقش‌ها', 'منبع', 'اهمیت', 'وضعیت همکاری',
    'آدرس', 'تاریخ تولد', 'جنسیت', 'توضیحات',
    'تاریخ آخر تماس', 'تاریخ پیگیری بعدی',
    'ایجادکننده', 'تاریخ ایجاد', 'تاریخ به‌روزرسانی',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [10, 25, 15, 15, 15, 20, 15, 10, 15, 15];
  const fullWidths = [10, 20, 20, 15, 15, 15, 12, 15, 20, 15, 10, 15, 30, 12, 10, 30, 15, 15, 15, 15, 15];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const cust of customers) {
    if (isFull) {
      sheet.addRow([
        cust.code,
        cust.firstName,
        cust.lastName,
        cust.phonePrimary,
        cust.phoneSecondary || '',
        cust.phoneFixed || '',
        cust.nationalId || '',
        cust.region?.name || '',
        cust.roles.map((r) => CUSTOMER_ROLE_MAP[r.role] || r.role).join('، '),
        cust.source?.source ? (CUSTOMER_SOURCE_MAP[cust.source.source] || cust.source.source) : '',
        getImportanceLabel(cust.importance),
        cust.cooperationStatus || '',
        cust.address || '',
        cust.birthDate || '',
        cust.gender || '',
        cust.description || '',
        cust.lastContactDate ? toJalaliReadable(cust.lastContactDate) : '',
        cust.nextFollowUpDate ? toJalaliReadable(cust.nextFollowUpDate) : '',
        cust.createdBy?.name || '',
        toJalaliReadable(cust.createdAt),
        toJalaliReadable(cust.updatedAt),
      ]);
    } else {
      sheet.addRow([
        cust.code,
        cust.fullName,
        cust.phonePrimary,
        cust.phoneSecondary || '',
        cust.region?.name || '',
        cust.roles.map((r) => CUSTOMER_ROLE_MAP[r.role] || r.role).join('، '),
        cust.source?.source ? (CUSTOMER_SOURCE_MAP[cust.source.source] || cust.source.source) : '',
        getImportanceLabel(cust.importance),
        cust.cooperationStatus || '',
        toJalaliReadable(cust.createdAt),
      ]);
    }
  }

  applyDataStyle(sheet);

  // Full: add divar & internal info sheets if applicable
  if (isFull) {
    const divarCustomers = customers.filter((c) => c.divarInfo);
    if (divarCustomers.length > 0) {
      const dSheet = workbook.addWorksheet('اطلاعات دیوار');
      const dHeaders = [
        'کد مشتری', 'نام', 'کد آگهی دیوار', 'لینک آگهی', 'عنوان آگهی',
        'تاریخ مشاهده', 'تاریخ ورود', 'تماس شده', 'پیامک فرستاده',
        'روش اول تماس', 'پیشنهاد همکاری', 'نتیجه همکاری', 'نوع همکاری',
        'نتیجه مذاکره', 'پیگیری بعدی', 'مشاور مسئول',
      ];
      const dHeaderRow = dSheet.addRow(dHeaders);
      applyHeaderStyle(dHeaderRow);
      freezeHeader(dSheet);
      setColumnWidths(dSheet, [12, 20, 15, 30, 25, 15, 15, 8, 8, 15, 8, 15, 15, 20, 15, 15]);

      for (const cust of divarCustomers) {
        const di = cust.divarInfo!;
        dSheet.addRow([
          cust.code,
          cust.fullName,
          di.divarAdCode || '',
          di.divarAdLink || '',
          di.divarAdTitle || '',
          di.divarViewDate || '',
          di.entryDate || '',
          di.contacted ? '✓' : '✗',
          di.smsSent ? '✓' : '✗',
          di.firstContactMethod || '',
          di.cooperationOffered ? '✓' : '✗',
          di.cooperationResult || '',
          di.cooperationType || '',
          di.conversationResult || '',
          di.nextFollowUpDate || '',
          di.consultantId || '',
        ]);
      }
      applyDataStyle(dSheet);
    }

    const internalCustomers = customers.filter((c) => c.internalInfo);
    if (internalCustomers.length > 0) {
      const iSheet = workbook.addWorksheet('اطلاعات داخلی');
      const iHeaders = [
        'کد مشتری', 'نام', 'علت مراجعه', 'نتیجه مراجعه',
        'تاریخ مراجعه', 'پیگیری بعدی', 'مشاور مسئول',
      ];
      const iHeaderRow = iSheet.addRow(iHeaders);
      applyHeaderStyle(iHeaderRow);
      freezeHeader(iSheet);
      setColumnWidths(iSheet, [12, 20, 20, 20, 15, 15, 15]);

      for (const cust of internalCustomers) {
        const ii = cust.internalInfo!;
        iSheet.addRow([
          cust.code,
          cust.fullName,
          ii.visitReason || '',
          ii.visitResult || '',
          ii.visitDate || '',
          ii.nextFollowUpDate || '',
          ii.consultantId || '',
        ]);
      }
      applyDataStyle(iSheet);
    }
  }

  return buildFilename('مشتریان', params.format);
}

// ==================== DIVAR CUSTOMER EXPORT ====================

async function exportCustomersDivar(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = { deletedAt: null, divarInfo: { isNot: null } };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.active === 'true') where.isActive = true;
  if (params.regionId) where.regionId = params.regionId;
  if (params.contacted === 'true') where.divarInfo = { isNot: null, contacted: true };
  if (params.contacted === 'false') where.divarInfo = { isNot: null, contacted: false };
  if (params.cooperationResult) where.divarInfo = { isNot: null, cooperationResult: params.cooperationResult };

  const customers = await db.customer.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: {
      region: { select: { name: true } },
      roles: true,
      source: true,
      divarInfo: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('مشتریان دیوار');

  const summaryHeaders = [
    'کد', 'نام', 'تلفن اصلی', 'عنوان آگهی', 'تماس شده',
    'نتیجه همکاری', 'نوع همکاری', 'مشاور مسئول', 'تاریخ ایجاد',
  ];

  const fullHeaders = [
    'کد', 'نام', 'تلفن اصلی', 'تلفن دوم', 'منطقه',
    'کد آگهی دیوار', 'لینک آگهی', 'عنوان آگهی', 'تاریخ مشاهده',
    'تاریخ ورود', 'تماس شده', 'پیامک فرستاده', 'روش اول تماس',
    'پیشنهاد همکاری', 'نتیجه همکاری', 'نوع همکاری',
    'نتیجه مذاکره', 'پیگیری بعدی', 'مشاور مسئول',
    'اهمیت', 'وضعیت همکاری', 'تاریخ ایجاد',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [10, 25, 15, 25, 8, 15, 15, 15, 15];
  const fullWidths = [10, 20, 15, 15, 15, 15, 30, 25, 15, 15, 8, 8, 15, 8, 15, 15, 20, 15, 15, 10, 15, 15];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const cust of customers) {
    const di = cust.divarInfo;
    if (isFull) {
      sheet.addRow([
        cust.code, cust.fullName, cust.phonePrimary, cust.phoneSecondary || '',
        cust.region?.name || '',
        di?.divarAdCode || '', di?.divarAdLink || '', di?.divarAdTitle || '',
        di?.divarViewDate || '', di?.entryDate || '',
        di?.contacted ? '✓' : '✗', di?.smsSent ? '✓' : '✗',
        di?.firstContactMethod || '', di?.cooperationOffered ? '✓' : '✗',
        di?.cooperationResult || '', di?.cooperationType || '',
        di?.conversationResult || '', di?.nextFollowUpDate || '',
        di?.consultantId || '',
        getImportanceLabel(cust.importance), cust.cooperationStatus || '',
        toJalaliReadable(cust.createdAt),
      ]);
    } else {
      sheet.addRow([
        cust.code, cust.fullName, cust.phonePrimary,
        di?.divarAdTitle || '', di?.contacted ? '✓' : '✗',
        di?.cooperationResult || '', di?.cooperationType || '',
        di?.consultantId || '', toJalaliReadable(cust.createdAt),
      ]);
    }
  }

  applyDataStyle(sheet);
  return buildFilename('مشتریان_دیوار', params.format);
}

// ==================== INTERNAL CUSTOMER EXPORT ====================

async function exportCustomersInternal(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = { deletedAt: null, internalInfo: { isNot: null } };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.active === 'true') where.isActive = true;
  if (params.regionId) where.regionId = params.regionId;

  const customers = await db.customer.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: {
      region: { select: { name: true } },
      roles: true,
      source: true,
      internalInfo: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('مشتریان داخلی');

  const summaryHeaders = [
    'کد', 'نام', 'تلفن اصلی', 'علت مراجعه', 'نتیجه مراجعه',
    'مشاور مسئول', 'تاریخ ایجاد',
  ];

  const fullHeaders = [
    'کد', 'نام', 'تلفن اصلی', 'تلفن دوم', 'منطقه', 'نقش‌ها',
    'علت مراجعه', 'نتیجه مراجعه', 'تاریخ مراجعه',
    'پیگیری بعدی', 'مشاور مسئول', 'اهمیت', 'وضعیت همکاری', 'تاریخ ایجاد',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [10, 25, 15, 20, 20, 15, 15];
  const fullWidths = [10, 20, 15, 15, 15, 20, 20, 20, 15, 15, 15, 10, 15, 15];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const cust of customers) {
    const ii = cust.internalInfo;
    if (isFull) {
      sheet.addRow([
        cust.code, cust.fullName, cust.phonePrimary, cust.phoneSecondary || '',
        cust.region?.name || '',
        cust.roles.map((r) => CUSTOMER_ROLE_MAP[r.role] || r.role).join('، '),
        ii?.visitReason || '', ii?.visitResult || '', ii?.visitDate || '',
        ii?.nextFollowUpDate || '', ii?.consultantId || '',
        getImportanceLabel(cust.importance), cust.cooperationStatus || '',
        toJalaliReadable(cust.createdAt),
      ]);
    } else {
      sheet.addRow([
        cust.code, cust.fullName, cust.phonePrimary,
        ii?.visitReason || '', ii?.visitResult || '',
        ii?.consultantId || '', toJalaliReadable(cust.createdAt),
      ]);
    }
  }

  applyDataStyle(sheet);
  return buildFilename('مشتریان_داخلی', params.format);
}

// ==================== REQUIREMENT EXPORT ====================

async function exportRequirements(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = { isActive: true };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.requirementType) where.requirementType = params.requirementType;
  if (params.status) where.status = params.status;
  if (params.regionId) {
    where.regions = { some: { regionId: params.regionId } };
  }
  const urgencyMin = safeIntParam(params.urgencyMin);
  const urgencyMax = safeIntParam(params.urgencyMax);
  if (urgencyMin !== undefined || urgencyMax !== undefined) {
    const urgWhere: Record<string, unknown> = {};
    if (urgencyMin !== undefined) urgWhere.gte = urgencyMin;
    if (urgencyMax !== undefined) urgWhere.lte = urgencyMax;
    where.urgency = urgWhere;
  }

  const includeBase = {
    customer: { select: { fullName: true, phonePrimary: true } },
    regions: { include: { region: true } },
    consultant: { select: { name: true } },
    neighborhoods: { include: { neighborhood: true } },
    reviewer: { select: { name: true } },
    requiredAmenities: true,
    matches: {
      include: {
        property: { select: { code: true, title: true } },
      },
      orderBy: { matchScore: 'desc' as const },
    },
  };

  const includeFull = {
    ...includeBase,
  };

  const requirements = await db.customerRequirement.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: params.format === 'full' ? includeFull : includeBase,
    orderBy: { createdAt: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('درخواست‌ها');

  const summaryHeaders = [
    'کد', 'مشتری', 'تلفن مشتری', 'نوع درخواست', 'نوع ملک',
    'حداقل متراژ', 'حداکثر متراژ', 'خواب', 'مناطق مطلوب',
    'حداقل رهن', 'حداکثر رهن', 'حداقل اجاره', 'حداکثر اجاره',
    'بودجه خرید', 'وضعیت', 'فوریتی', 'مشاور', 'تاریخ ایجاد',
  ];

  const fullHeaders = [
    'کد', 'مشتری', 'تلفن مشتری', 'نوع درخواست', 'نوع ملک',
    'حداقل متراژ', 'حداکثر متراژ', 'متراژ مطلوب',
    'حداقل خواب', 'حداکثر خواب', 'خواب مطلوب',
    'طبقات مجاز', 'طبقات غیرمجاز', 'حداقل سال ساخت', 'حداکثر سال ساخت',
    'جهت‌های مطلوب',
    'مناطق مطلوب', 'محله‌های مطلوب',
    'حداقل رهن', 'حداکثر رهن', 'حداقل اجاره', 'حداکثر اجاره',
    'حداقل بودجه خرید', 'حداکثر بودجه خرید',
    'تبدیل‌پذیر', 'پارکینگ', 'آسانسور', 'انباری', 'بالکن',
    'امکانات موردنیاز', 'امکانات مطلوب', 'موارد غیرقابل‌قبول',
    'تعداد سکنه', 'خانواده/مجرد', 'حیوان',
    'وضعیت', 'فوریتی', 'مهلت', 'علت مهلت',
    'مشاور مسئول', 'بررسی‌کننده', 'تاریخ بررسی',
    'توضیحات', 'تاریخ ایجاد',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [10, 20, 15, 10, 12, 10, 10, 8, 20, 15, 15, 15, 15, 15, 12, 10, 15, 15];
  const fullWidths = Array(headers.length).fill(15);
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const req of requirements) {
    if (isFull) {
      sheet.addRow([
        req.code,
        req.customer?.fullName || '',
        req.customer?.phonePrimary || '',
        REQUIREMENT_TYPE_MAP[req.requirementType] || req.requirementType,
        PROPERTY_TYPE_MAP[req.propertyType || ''] || req.propertyType || '',
        req.minArea || '',
        req.maxArea || '',
        req.preferredArea || '',
        req.minBedrooms || '',
        req.maxBedrooms || '',
        req.preferredBedrooms || '',
        req.allowedFloors || '',
        req.disallowedFloors || '',
        req.minYearBuilt || '',
        req.maxYearBuilt || '',
        req.preferredDirections || '',
        req.regions.map((r) => r.region?.name).join('، '),
        (req.neighborhoods as Array<{ neighborhood: { name: string } }>)?.map((n) => n.neighborhood?.name).join('، ') || '',
        req.minMortgage ? safeBigInt(req.minMortgage) : 0,
        req.maxMortgage ? safeBigInt(req.maxMortgage) : 0,
        req.minRent ? safeBigInt(req.minRent) : 0,
        req.maxRent ? safeBigInt(req.maxRent) : 0,
        req.minBuyBudget ? safeBigInt(req.minBuyBudget) : 0,
        req.maxBuyBudget ? safeBigInt(req.maxBuyBudget) : 0,
        req.convertible ? '✓' : '✗',
        req.parkingRequired ? '✓' : '✗',
        req.elevatorRequired ? '✓' : '✗',
        req.storageRequired ? '✓' : '✗',
        req.balconyRequired ? '✓' : '✗',
        (req.requiredAmenities as Array<{ amenity: string; isRequired: boolean }>)?.filter((a) => a.isRequired).map((a) => a.amenity).join('، ') || '',
        (req.requiredAmenities as Array<{ amenity: string; isRequired: boolean }>)?.filter((a) => !a.isRequired).map((a) => a.amenity).join('، ') || '',
        req.unacceptableItems || '',
        req.occupantCount || '',
        req.familyOrSingle || '',
        req.petAllowed ? '✓' : '✗',
        REQUIREMENT_STATUS_MAP[req.status] || req.status,
        getUrgencyLabel(req.urgency),
        req.deadline ? toJalaliReadable(req.deadline) : '',
        req.deadlineReason || '',
        req.consultant?.name || '',
        req.reviewer?.name || '',
        req.reviewedAt ? toJalaliReadable(req.reviewedAt) : '',
        req.description || '',
        toJalaliReadable(req.createdAt),
      ]);

      // Numeric formatting for amounts
      const amountCols = [6, 7, 8, 9, 10, 11, 19, 20, 21, 22, 23, 24];
      for (const colIdx of amountCols) {
        const lastRow = sheet.rowCount;
        const cell = sheet.getRow(lastRow).getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    } else {
      const row = sheet.addRow([
        req.code,
        req.customer?.fullName || '',
        req.customer?.phonePrimary || '',
        REQUIREMENT_TYPE_MAP[req.requirementType] || req.requirementType,
        PROPERTY_TYPE_MAP[req.propertyType || ''] || req.propertyType || '',
        req.minArea || '',
        req.maxArea || '',
        req.minBedrooms || '',
        req.regions.map((r) => r.region?.name).join('، '),
        req.minMortgage ? safeBigInt(req.minMortgage) : 0,
        req.maxMortgage ? safeBigInt(req.maxMortgage) : 0,
        req.minRent ? safeBigInt(req.minRent) : 0,
        req.maxRent ? safeBigInt(req.maxRent) : 0,
        req.maxBuyBudget ? safeBigInt(req.maxBuyBudget) : 0,
        REQUIREMENT_STATUS_MAP[req.status] || req.status,
        getUrgencyLabel(req.urgency),
        req.consultant?.name || '',
        toJalaliReadable(req.createdAt),
      ]);

      const numericCols = [6, 7, 8, 10, 11, 12, 13, 14];
      for (const colIdx of numericCols) {
        const cell = row.getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    }
  }

  applyDataStyle(sheet);

  // Full: add matches sheet
  if (isFull && requirements.length > 0) {
    const matchSheet = workbook.addWorksheet('پیشنهادهای ملک');
    const mHeaders = [
      'کد درخواست', 'مشتری', 'کد ملک', 'عنوان ملک',
      'امتیاز تطابق', 'معیارهای تطابق', 'معیارهای عدم تطابق',
      'علت تطابق', 'وضعیت', 'تاریخ پیشنهاد', 'تاریخ بررسی', 'علت رد',
    ];
    const mHeaderRow = matchSheet.addRow(mHeaders);
    applyHeaderStyle(mHeaderRow);
    freezeHeader(matchSheet);
    setColumnWidths(matchSheet, [12, 20, 12, 25, 10, 30, 30, 20, 12, 15, 15, 20]);

    for (const req of requirements) {
      if (req.matches && Array.isArray(req.matches)) {
        for (const m of req.matches) {
          matchSheet.addRow([
            req.code,
            req.customer?.fullName || '',
            m.property?.code || '',
            m.property?.title || '',
            m.matchScore,
            m.matchedCriteria || '',
            m.unmatchedCriteria || '',
            m.matchReason || '',
            m.status,
            m.proposedAt ? toJalaliReadable(m.proposedAt) : '',
            m.reviewedAt ? toJalaliReadable(m.reviewedAt) : '',
            m.rejectedReason || '',
          ]);
        }
      }
    }
    applyDataStyle(matchSheet);
  }

  return buildFilename('درخواست‌ها', params.format);
}

// ==================== UNREVIEWED REQUIREMENTS EXPORT ====================

async function exportUnreviewedRequirements(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = {
    isActive: true,
    status: 'UNREVIEWED',
    reviewedAt: null,
  };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.requirementType) where.requirementType = params.requirementType;
  if (params.regionId) {
    where.regions = { some: { regionId: params.regionId } };
  }

  const requirements = await db.customerRequirement.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: {
      customer: { select: { fullName: true, phonePrimary: true } },
      regions: { include: { region: true } },
      consultant: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const sheet = workbook.addWorksheet('درخواست‌های بررسی‌نشده');

  const headers = [
    'کد', 'مشتری', 'تلفن مشتری', 'نوع درخواست', 'نوع ملک',
    'حداقل متراژ', 'حداکثر متراژ', 'مناطق مطلوب',
    'حداقل رهن', 'حداکثر رهن', 'حداقل اجاره', 'حداکثر اجاره',
    'بودجه خرید', 'فوریتی', 'مشاور', 'تاریخ ایجاد',
  ];

  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);
  setColumnWidths(sheet, [10, 20, 15, 10, 12, 10, 10, 20, 15, 15, 15, 15, 15, 10, 15, 15]);

  for (const req of requirements) {
    const row = sheet.addRow([
      req.code,
      req.customer?.fullName || '',
      req.customer?.phonePrimary || '',
      REQUIREMENT_TYPE_MAP[req.requirementType] || req.requirementType,
      PROPERTY_TYPE_MAP[req.propertyType || ''] || req.propertyType || '',
      req.minArea || '',
      req.maxArea || '',
      req.regions.map((r) => r.region?.name).join('، '),
      req.minMortgage ? safeBigInt(req.minMortgage) : 0,
      req.maxMortgage ? safeBigInt(req.maxMortgage) : 0,
      req.minRent ? safeBigInt(req.minRent) : 0,
      req.maxRent ? safeBigInt(req.maxRent) : 0,
      req.maxBuyBudget ? safeBigInt(req.maxBuyBudget) : 0,
      getUrgencyLabel(req.urgency),
      req.consultant?.name || '',
      toJalaliReadable(req.createdAt),
    ]);

    const numericCols = [6, 7, 9, 10, 11, 12, 13];
    for (const colIdx of numericCols) {
      const cell = row.getCell(colIdx);
      if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
    }
  }

  applyDataStyle(sheet);
  return buildFilename('درخواست‌های_بررسی‌نشده', params.format);
}

// ==================== URGENT REQUIREMENTS EXPORT ====================

async function exportUrgentRequirements(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = { isActive: true, urgency: { gte: 3 } };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.requirementType) where.requirementType = params.requirementType;
  if (params.regionId) {
    where.regions = { some: { regionId: params.regionId } };
  }

  // Also include requirements with near deadlines
  const deadlineDays = safeIntParam(params.deadlineNear);
  if (deadlineDays !== undefined) {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + deadlineDays);
    where.OR = [
      { urgency: { gte: 3 } },
      { deadline: { lte: futureDate, not: null } },
    ];
  }

  const requirements = await db.customerRequirement.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: {
      customer: { select: { fullName: true, phonePrimary: true } },
      regions: { include: { region: true } },
      consultant: { select: { name: true } },
    },
    orderBy: [{ urgency: 'desc' }, { deadline: 'asc' }],
  });

  const sheet = workbook.addWorksheet('درخواست‌های فوری');

  const headers = [
    'کد', 'مشتری', 'تلفن مشتری', 'نوع درخواست', 'نوع ملک',
    'مناطق مطلوب', 'حداقل رهن', 'حداکثر رهن',
    'حداقل اجاره', 'حداکثر اجاره', 'بودجه خرید',
    'وضعیت', 'فوریتی', 'مهلت', 'مشاور', 'تاریخ ایجاد',
  ];

  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);
  setColumnWidths(sheet, [10, 20, 15, 10, 12, 20, 15, 15, 15, 15, 15, 12, 10, 15, 15, 15]);

  for (const req of requirements) {
    const row = sheet.addRow([
      req.code,
      req.customer?.fullName || '',
      req.customer?.phonePrimary || '',
      REQUIREMENT_TYPE_MAP[req.requirementType] || req.requirementType,
      PROPERTY_TYPE_MAP[req.propertyType || ''] || req.propertyType || '',
      req.regions.map((r) => r.region?.name).join('، '),
      req.minMortgage ? safeBigInt(req.minMortgage) : 0,
      req.maxMortgage ? safeBigInt(req.maxMortgage) : 0,
      req.minRent ? safeBigInt(req.minRent) : 0,
      req.maxRent ? safeBigInt(req.maxRent) : 0,
      req.maxBuyBudget ? safeBigInt(req.maxBuyBudget) : 0,
      REQUIREMENT_STATUS_MAP[req.status] || req.status,
      getUrgencyLabel(req.urgency),
      req.deadline ? toJalaliReadable(req.deadline) : '',
      req.consultant?.name || '',
      toJalaliReadable(req.createdAt),
    ]);

    const numericCols = [7, 8, 9, 10, 11];
    for (const colIdx of numericCols) {
      const cell = row.getCell(colIdx);
      if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
    }
  }

  applyDataStyle(sheet);
  return buildFilename('درخواست‌های_فوری', params.format);
}

// ==================== MATCH EXPORT ====================

async function exportMatches(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = {};

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.status) where.status = params.status;
  if (params.regionId) {
    where.requirement = { regions: { some: { regionId: params.regionId } } };
  }

  const matches = await db.propertyMatch.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: {
      requirement: {
        include: {
          customer: { select: { fullName: true, phonePrimary: true } },
          regions: { include: { region: true } },
        },
      },
      property: {
        include: {
          region: { select: { name: true } },
          rentalInfo: true,
          saleInfo: true,
        },
      },
    },
    orderBy: { matchScore: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('پیشنهادهای ملک');

  const summaryHeaders = [
    'کد درخواست', 'مشتری', 'کد ملک', 'عنوان ملک', 'منطقه',
    'امتیاز تطابق', 'وضعیت', 'تاریخ پیشنهاد',
  ];

  const fullHeaders = [
    'کد درخواست', 'مشتری', 'تلفن مشتری', 'نوع درخواست', 'مناطق درخواست',
    'کد ملک', 'عنوان ملک', 'منطقه ملک', 'متراژ', 'خواب',
    'رهن', 'اجاره', 'قیمت فروش',
    'امتیاز تطابق', 'معیارهای تطابق', 'معیارهای عدم تطابق',
    'علت تطابق', 'وضعیت', 'نتیجه ارائه',
    'تاریخ پیشنهاد', 'تاریخ بررسی', 'علت رد',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [12, 20, 12, 25, 15, 10, 12, 15];
  const fullWidths = [12, 20, 15, 10, 20, 12, 25, 15, 10, 8, 15, 15, 15, 10, 30, 30, 20, 12, 15, 15, 15, 20];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const m of matches) {
    if (isFull) {
      sheet.addRow([
        m.requirement?.code || '',
        m.requirement?.customer?.fullName || '',
        m.requirement?.customer?.phonePrimary || '',
        m.requirement ? (REQUIREMENT_TYPE_MAP[m.requirement.requirementType] || m.requirement.requirementType) : '',
        m.requirement?.regions?.map((r) => r.region?.name).join('، ') || '',
        m.property?.code || '',
        m.property?.title || '',
        m.property?.region?.name || '',
        m.property?.buildingArea || '',
        m.property?.bedrooms || '',
        m.property?.rentalInfo ? safeBigInt(m.property.rentalInfo.mortgageAmount) : 0,
        m.property?.rentalInfo ? safeBigInt(m.property.rentalInfo.rentAmount) : 0,
        m.property?.saleInfo ? safeBigInt(m.property.saleInfo.totalPrice) : 0,
        m.matchScore,
        m.matchedCriteria || '',
        m.unmatchedCriteria || '',
        m.matchReason || '',
        m.status,
        m.introducedResult || '',
        m.proposedAt ? toJalaliReadable(m.proposedAt) : '',
        m.reviewedAt ? toJalaliReadable(m.reviewedAt) : '',
        m.rejectedReason || '',
      ]);

      const lastRow = sheet.rowCount;
      const numericCols = [9, 10, 11, 12, 13, 14];
      for (const colIdx of numericCols) {
        const cell = sheet.getRow(lastRow).getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    } else {
      sheet.addRow([
        m.requirement?.code || '',
        m.requirement?.customer?.fullName || '',
        m.property?.code || '',
        m.property?.title || '',
        m.property?.region?.name || '',
        m.matchScore,
        m.status,
        m.proposedAt ? toJalaliReadable(m.proposedAt) : '',
      ]);
    }
  }

  applyDataStyle(sheet);
  return buildFilename('پیشنهادهای_ملک', params.format);
}

// ==================== CONTRACT EXPORT ====================

async function exportContracts(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = {};

  // Mirror the list view: archived + soft-deleted contracts are not part of
  // the module's default view, so they must not appear in the export either.
  if (!params.ids || params.ids.length === 0) {
    where.status = { not: 'ARCHIVED' };
    where.deletedAt = null;
  }

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  // The exports module sends the status filter as `status`; the contracts list
  // toolbar sends `contractStatus`. Accept both so neither is silently dropped.
  const contractStatus = params.contractStatus || params.status;
  if (contractStatus) where.status = contractStatus;
  if (params.propertyId) where.propertyId = params.propertyId;
  if (params.consultantId) where.consultantId = params.consultantId;

  // Search — same semantics as the list route (code, description, conditions,
  // landlord, tenant, property title/code).
  if (params.searchQuery) {
    const q = params.searchQuery;
    where.OR = [
      { code: { contains: q } },
      { description: { contains: q } },
      { conditions: { contains: q } },
      { landlord: { fullName: { contains: q } } },
      { tenant: { fullName: { contains: q } } },
      { property: { title: { contains: q } } },
      { property: { code: { contains: q } } },
    ];
  }

  const nearEndMonths = safeIntParam(params.nearEndMonths);
  if (nearEndMonths !== undefined) {
    const futureDate = new Date();
    futureDate.setMonth(futureDate.getMonth() + nearEndMonths);
    where.endDate = { lte: futureDate };
    where.status = { in: ['ACTIVE', 'NEAR_END'] };
  }

  const includeBase = {
    property: { select: { code: true, title: true } },
    landlord: { select: { fullName: true, phonePrimary: true } },
    tenant: { select: { fullName: true, phonePrimary: true } },
    consultant: { select: { name: true } },
    createdBy: { select: { name: true } },
    requirement: { select: { code: true } },
    followUps: { orderBy: { dueDate: 'desc' as const }, take: 5 },
  };

  const includeFull = {
    ...includeBase,
  };

  const contracts = await db.rentalContract.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: params.format === 'full' ? includeFull : includeBase,
    orderBy: { createdAt: 'desc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('قراردادها');

  const summaryHeaders = [
    'کد', 'ملک', 'مالک', 'مستاجر', 'مشاور',
    'شروع', 'پایان', 'ماه', 'رهن', 'اجاره', 'وضعیت', 'تاریخ ایجاد',
  ];

  const fullHeaders = [
    'کد', 'ملک', 'کد ملک', 'مالک', 'تلفن مالک', 'مستاجر', 'تلفن مستاجر',
    'مشاور', 'کد درخواست', 'شروع', 'پایان', 'تاریخ تخلیه', 'تاریخ تحویل',
    'ماه', 'رهن', 'اجاره', 'روش پرداخت',
    'شروط', 'توضیحات', 'وضعیت', 'تمدید شده',
    'ایجادکننده', 'تاریخ ایجاد',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [10, 25, 20, 20, 15, 15, 15, 8, 15, 15, 12, 15];
  const fullWidths = [10, 25, 12, 20, 15, 20, 15, 15, 12, 15, 15, 15, 15, 8, 15, 15, 12, 30, 30, 12, 8, 15, 15];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const cn of contracts) {
    if (isFull) {
      sheet.addRow([
        cn.code,
        cn.property?.title || '',
        cn.property?.code || '',
        cn.landlord?.fullName || '',
        cn.landlord?.phonePrimary || '',
        cn.tenant?.fullName || '',
        cn.tenant?.phonePrimary || '',
        cn.consultant?.name || '',
        cn.requirement?.code || '',
        cn.startDate ? toJalaliReadable(cn.startDate) : '',
        cn.endDate ? toJalaliReadable(cn.endDate) : '',
        cn.evacuationDate ? toJalaliReadable(cn.evacuationDate) : '',
        cn.deliveryDate ? toJalaliReadable(cn.deliveryDate) : '',
        cn.durationMonths,
        safeBigInt(cn.mortgageAmount),
        safeBigInt(cn.rentAmount),
        cn.paymentMethod || '',
        cn.conditions || '',
        cn.description || '',
        CONTRACT_STATUS_MAP[cn.status] || cn.status,
        cn.isExtended ? '✓' : '✗',
        cn.createdBy?.name || '',
        toJalaliReadable(cn.createdAt),
      ]);

      const lastRow = sheet.rowCount;
      const numericCols = [14, 15, 16]; // months, mortgage, rent
      for (const colIdx of numericCols) {
        const cell = sheet.getRow(lastRow).getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    } else {
      const row = sheet.addRow([
        cn.code,
        cn.property?.title || '',
        cn.landlord?.fullName || '',
        cn.tenant?.fullName || '',
        cn.consultant?.name || '',
        cn.startDate ? toJalaliReadable(cn.startDate) : '',
        cn.endDate ? toJalaliReadable(cn.endDate) : '',
        cn.durationMonths,
        safeBigInt(cn.mortgageAmount),
        safeBigInt(cn.rentAmount),
        CONTRACT_STATUS_MAP[cn.status] || cn.status,
        toJalaliReadable(cn.createdAt),
      ]);

      const numericCols = [8, 9, 10];
      for (const colIdx of numericCols) {
        const cell = row.getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    }
  }

  applyDataStyle(sheet);

  // Full: add follow-ups sheet
  if (isFull && contracts.length > 0) {
    const fuSheet = workbook.addWorksheet('پیگیری‌های قرارداد');
    const fuHeaders = [
      'کد قرارداد', 'نوع', 'توضیحات', 'تاریخ موعد',
      'انجام شده', 'تاریخ انجام', 'مخاطب', 'پاسخ داده',
      'نتیجه تماس', 'خلاصه تماس', 'پیگیری بعدی',
    ];
    const fuHeaderRow = fuSheet.addRow(fuHeaders);
    applyHeaderStyle(fuHeaderRow);
    freezeHeader(fuSheet);
    setColumnWidths(fuSheet, [12, 12, 30, 15, 8, 15, 15, 8, 15, 20, 15]);

    for (const cn of contracts) {
      if (cn.followUps && Array.isArray(cn.followUps)) {
        for (const fu of cn.followUps) {
          fuSheet.addRow([
            cn.code,
            fu.type,
            fu.description || '',
            fu.dueDate ? toJalaliReadable(fu.dueDate) : '',
            fu.completed ? '✓' : '✗',
            fu.completedAt ? toJalaliReadable(fu.completedAt) : '',
            fu.contactedPerson || '',
            fu.wasAnswered ? '✓' : '✗',
            fu.callResult || '',
            fu.callSummary || '',
            fu.nextFollowUpDate ? toJalaliReadable(fu.nextFollowUpDate) : '',
          ]);
        }
      }
    }
    applyDataStyle(fuSheet);
  }

  return buildFilename('قراردادها', params.format);
}

// ==================== DEADLINE (CONTRACT NEAR-END) EXPORT ====================

async function exportDeadlines(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = {
    status: { in: ['ACTIVE', 'NEAR_END'] },
  };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }

  // Default: contracts ending within 3 months (invalid input falls back to 3)
  const months = safeIntParam(params.nearEndMonths) ?? 3;
  const futureDate = new Date();
  futureDate.setMonth(futureDate.getMonth() + months);
  where.endDate = { lte: futureDate };

  const contracts = await db.rentalContract.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: {
      property: { select: { code: true, title: true } },
      landlord: { select: { fullName: true, phonePrimary: true } },
      tenant: { select: { fullName: true, phonePrimary: true } },
      consultant: { select: { name: true } },
      followUps: { where: { completed: false }, orderBy: { dueDate: 'asc' }, take: 3 },
    },
    orderBy: { endDate: 'asc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('سررسیدها');

  const summaryHeaders = [
    'کد', 'ملک', 'مالک', 'تلفن مالک', 'مستاجر', 'تلفن مستاجر',
    'شروع', 'پایان', 'روزهای باقی‌مانده', 'رهن', 'اجاره',
    'وضعیت', 'مشاور',
  ];

  const fullHeaders = [
    'کد', 'ملک', 'مالک', 'تلفن مالک', 'مستاجر', 'تلفن مستاجر',
    'شروع', 'پایان', 'روزهای باقی‌مانده', 'ماه',
    'رهن', 'اجاره', 'وضعیت', 'تمدید شده',
    'مشاور', 'تخلیه', 'شروط', 'توضیحات',
    'تاریخ ایجاد',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [10, 25, 20, 15, 20, 15, 15, 15, 15, 15, 15, 12, 15];
  const fullWidths = [10, 25, 20, 15, 20, 15, 15, 15, 15, 8, 15, 15, 12, 8, 15, 15, 30, 30, 15];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const cn of contracts) {
    const remainingDays = cn.endDate
      ? Math.ceil((new Date(cn.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : 0;

    if (isFull) {
      sheet.addRow([
        cn.code,
        cn.property?.title || '',
        cn.landlord?.fullName || '',
        cn.landlord?.phonePrimary || '',
        cn.tenant?.fullName || '',
        cn.tenant?.phonePrimary || '',
        cn.startDate ? toJalaliReadable(cn.startDate) : '',
        cn.endDate ? toJalaliReadable(cn.endDate) : '',
        remainingDays,
        cn.durationMonths,
        safeBigInt(cn.mortgageAmount),
        safeBigInt(cn.rentAmount),
        CONTRACT_STATUS_MAP[cn.status] || cn.status,
        cn.isExtended ? '✓' : '✗',
        cn.consultant?.name || '',
        cn.evacuationDate ? toJalaliReadable(cn.evacuationDate) : '',
        cn.conditions || '',
        cn.description || '',
        toJalaliReadable(cn.createdAt),
      ]);

      const lastRow = sheet.rowCount;
      const numericCols = [9, 10, 11, 12]; // days, months, mortgage, rent
      for (const colIdx of numericCols) {
        const cell = sheet.getRow(lastRow).getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    } else {
      const row = sheet.addRow([
        cn.code,
        cn.property?.title || '',
        cn.landlord?.fullName || '',
        cn.landlord?.phonePrimary || '',
        cn.tenant?.fullName || '',
        cn.tenant?.phonePrimary || '',
        cn.startDate ? toJalaliReadable(cn.startDate) : '',
        cn.endDate ? toJalaliReadable(cn.endDate) : '',
        remainingDays,
        safeBigInt(cn.mortgageAmount),
        safeBigInt(cn.rentAmount),
        CONTRACT_STATUS_MAP[cn.status] || cn.status,
        cn.consultant?.name || '',
      ]);

      const numericCols = [9, 10, 11]; // days, mortgage, rent
      for (const colIdx of numericCols) {
        const cell = row.getCell(colIdx);
        if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
      }
    }
  }

  applyDataStyle(sheet);

  // Full: add upcoming follow-ups sheet
  if (isFull && contracts.length > 0) {
    const fuSheet = workbook.addWorksheet('پیگیری‌های سررسید');
    const fuHeaders = [
      'کد قرارداد', 'ملک', 'نوع پیگیری', 'توضیحات', 'تاریخ موعد',
      'انجام شده', 'مخاطب', 'نتیجه تماس',
    ];
    const fuHeaderRow = fuSheet.addRow(fuHeaders);
    applyHeaderStyle(fuHeaderRow);
    freezeHeader(fuSheet);
    setColumnWidths(fuSheet, [12, 25, 12, 30, 15, 8, 15, 15]);

    for (const cn of contracts) {
      if (cn.followUps && Array.isArray(cn.followUps)) {
        for (const fu of cn.followUps) {
          fuSheet.addRow([
            cn.code,
            cn.property?.title || '',
            fu.type,
            fu.description || '',
            fu.dueDate ? toJalaliReadable(fu.dueDate) : '',
            fu.completed ? '✓' : '✗',
            fu.contactedPerson || '',
            fu.callResult || '',
          ]);
        }
      }
    }
    applyDataStyle(fuSheet);
  }

  return buildFilename('سررسیدها', params.format);
}

// ==================== FOLLOWUP EXPORT ====================

async function exportFollowups(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  const where: Record<string, unknown> = {};

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.completed === 'true') where.completed = true;
  if (params.completed === 'false') where.completed = false;
  if (params.userId) where.userId = params.userId;

  // Date range filters
  if (params.dueDateFrom || params.dueDateTo) {
    const dateWhere: Record<string, unknown> = {};
    if (params.dueDateFrom) dateWhere.gte = new Date(params.dueDateFrom);
    if (params.dueDateTo) dateWhere.lte = new Date(params.dueDateTo);
    where.dueDate = dateWhere;
  }

  const includeBase = {
    customer: { select: { fullName: true, phonePrimary: true } },
    contract: { select: { code: true } },
    user: { select: { name: true } },
  };

  const includeFull = {
    ...includeBase,
    contract: { select: { code: true, property: { select: { title: true } } } },
  };

  const followups = await db.followUp.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: params.format === 'full' ? includeFull : includeBase,
    orderBy: { dueDate: 'asc' },
  });

  const isFull = params.format === 'full';
  const sheet = workbook.addWorksheet('پیگیری‌ها');

  const summaryHeaders = [
    'نوع', 'مشتری', 'تلفن مشتری', 'قرارداد', 'توضیحات',
    'تاریخ موعد', 'انجام شده', 'کاربر', 'تاریخ ایجاد',
  ];

  const fullHeaders = [
    'نوع', 'مشتری', 'تلفن مشتری', 'قرارداد', 'ملک قرارداد',
    'توضیحات', 'تاریخ موعد', 'انجام شده', 'تاریخ انجام',
    'مخاطب', 'پاسخ داده', 'نتیجه تماس', 'خلاصه تماس',
    'پیگیری بعدی', 'کاربر',
  ];

  const headers = isFull ? fullHeaders : summaryHeaders;
  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);

  const summaryWidths = [12, 20, 15, 12, 30, 15, 8, 15, 15];
  const fullWidths = [12, 20, 15, 12, 25, 30, 15, 8, 15, 15, 8, 15, 20, 15, 15];
  setColumnWidths(sheet, isFull ? fullWidths : summaryWidths);

  for (const fu of followups) {
    if (isFull) {
      sheet.addRow([
        fu.type,
        fu.customer?.fullName || '',
        fu.customer?.phonePrimary || '',
        fu.contract?.code || '',
        (fu.contract as any)?.property?.title || '',
        fu.description || '',
        fu.dueDate ? toJalaliReadable(fu.dueDate) : '',
        fu.completed ? '✓' : '✗',
        fu.completedAt ? toJalaliReadable(fu.completedAt) : '',
        fu.contactedPerson || '',
        fu.wasAnswered ? '✓' : '✗',
        fu.callResult || '',
        fu.callSummary || '',
        fu.nextFollowUpDate ? toJalaliReadable(fu.nextFollowUpDate) : '',
        fu.user?.name || '',
      ]);
    } else {
      sheet.addRow([
        fu.type,
        fu.customer?.fullName || '',
        fu.customer?.phonePrimary || '',
        fu.contract?.code || '',
        fu.description || '',
        fu.dueDate ? toJalaliReadable(fu.dueDate) : '',
        fu.completed ? '✓' : '✗',
        fu.user?.name || '',
        fu.dueDate ? toJalaliReadable(fu.dueDate) : '',
      ]);
    }
  }

  applyDataStyle(sheet);
  return buildFilename('پیگیری‌ها', params.format);
}

// ==================== SEARCH RESULTS EXPORT ====================

async function exportSearchResults(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  // Search results are essentially filtered properties/requirements/customers
  // based on a search query. We apply the search across multiple entities.
  const query = params.searchQuery || '';

  // Search properties
  const propertyWhere: Record<string, unknown> = { deletedAt: null, isActive: true };
  if (params.ids && params.ids.length > 0) {
    propertyWhere.id = { in: params.ids };
  }
  if (query) {
    propertyWhere.OR = [
      { code: { contains: query } },
      { title: { contains: query } },
      { address: { contains: query } },
      { publicDescription: { contains: query } },
      { landlord: { fullName: { contains: query } } },
    ];
  }
  if (params.regionId) propertyWhere.regionId = params.regionId;
  if (params.listingType) propertyWhere.listingType = params.listingType;
  if (params.propertyType) propertyWhere.propertyType = params.propertyType;
  if (params.status) {
    if (params.listingType === 'sale') {
      propertyWhere.saleInfo = { fileStatus: params.status };
    } else {
      propertyWhere.rentalInfo = { fileStatus: params.status };
    }
  }

  const properties = await db.property.findMany({
    where: propertyWhere,
    take: MAX_EXPORT_ROWS,
    include: {
      region: { select: { name: true } },
      neighborhood: { select: { name: true } },
      landlord: { select: { fullName: true, phonePrimary: true } },
      rentalInfo: true,
      saleInfo: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const sheet = workbook.addWorksheet('نتایج جست‌وجو');

  const headers = [
    'کد', 'عنوان', 'نوع ملک', 'نوع لیست', 'منطقه', 'محله', 'آدرس',
    'متراژ', 'خواب', 'طبقه', 'سال ساخت',
    'رهن', 'اجاره', 'قیمت فروش', 'وضعیت فایل',
    'مالک', 'تلفن مالک', 'تاریخ ایجاد',
  ];

  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);
  setColumnWidths(sheet, [10, 25, 12, 12, 15, 15, 30, 10, 8, 8, 10, 15, 15, 15, 15, 20, 15, 15]);

  for (const prop of properties) {
    const ri = prop.rentalInfo;
    const si = prop.saleInfo;
    const row = sheet.addRow([
      prop.code,
      prop.title,
      PROPERTY_TYPE_MAP[prop.propertyType] || prop.propertyType,
      prop.listingType === 'rental' ? 'رهن و اجاره' : 'فروش',
      prop.region?.name || '',
      prop.neighborhood?.name || '',
      prop.address || '',
      prop.buildingArea || '',
      prop.bedrooms || '',
      prop.floor || '',
      prop.yearBuilt || '',
      ri ? safeBigInt(ri.mortgageAmount) : 0,
      ri ? safeBigInt(ri.rentAmount) : 0,
      si ? safeBigInt(si.totalPrice) : 0,
      ri ? (RENTAL_STATUS_MAP[ri.fileStatus] || ri.fileStatus) : si ? (SALE_STATUS_MAP[si.fileStatus] || si.fileStatus) : '',
      prop.landlord?.fullName || '',
      prop.landlord?.phonePrimary || '',
      toJalaliReadable(prop.createdAt),
    ]);

    const numericCols = [8, 9, 10, 11, 12, 13, 14];
    for (const colIdx of numericCols) {
      const cell = row.getCell(colIdx);
      if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
    }
  }

  applyDataStyle(sheet);

  // Also search customers if relevant
  if (!params.listingType || params.listingType === 'customers') {
    const customerWhere: Record<string, unknown> = { deletedAt: null, isActive: true };
    if (query) {
      customerWhere.OR = [
        { fullName: { contains: query } },
        { phonePrimary: { contains: query } },
        { code: { contains: query } },
      ];
    }
    if (params.regionId) customerWhere.regionId = params.regionId;

    const customers = await db.customer.findMany({
      where: customerWhere,
      take: MAX_EXPORT_ROWS,
      include: {
        region: { select: { name: true } },
        roles: true,
        source: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (customers.length > 0) {
      const custSheet = workbook.addWorksheet('مشتریان یافت‌شده');
      const custHeaders = [
        'کد', 'نام', 'تلفن اصلی', 'منطقه', 'نقش‌ها',
        'منبع', 'اهمیت', 'وضعیت همکاری', 'تاریخ ایجاد',
      ];
      const custHeaderRow = custSheet.addRow(custHeaders);
      applyHeaderStyle(custHeaderRow);
      freezeHeader(custSheet);
      setColumnWidths(custSheet, [10, 25, 15, 15, 20, 15, 10, 15, 15]);

      for (const cust of customers) {
        custSheet.addRow([
          cust.code, cust.fullName, cust.phonePrimary,
          cust.region?.name || '',
          cust.roles.map((r) => CUSTOMER_ROLE_MAP[r.role] || r.role).join('، '),
          cust.source?.source ? (CUSTOMER_SOURCE_MAP[cust.source.source] || cust.source.source) : '',
          getImportanceLabel(cust.importance),
          cust.cooperationStatus || '',
          toJalaliReadable(cust.createdAt),
        ]);
      }
      applyDataStyle(custSheet);
    }
  }

  return buildFilename('نتایج_جست‌وجو', params.format);
}

// ==================== FILTERED RESULTS EXPORT ====================

async function exportFilteredResults(workbook: ExcelJS.Workbook, params: ExportParams): Promise<string> {
  // This module respects ALL active filters from any module and exports
  // whatever is currently shown on the filtered view. We delegate based
  // on listingType or module context.

  // If listingType is specified, delegate to property exports
  if (params.listingType === 'rental') {
    return await exportPropertiesRental(workbook, params);
  }
  if (params.listingType === 'sale') {
    return await exportPropertiesSale(workbook, params);
  }

  // Default: export all properties with whatever filters are provided
  const where: Record<string, unknown> = { deletedAt: null };

  if (params.ids && params.ids.length > 0) {
    where.id = { in: params.ids };
  }
  if (params.active === 'true') where.isActive = true;
  if (params.regionId) where.regionId = params.regionId;
  if (params.neighborhoodId) where.neighborhoodId = params.neighborhoodId;
  if (params.propertyType) where.propertyType = params.propertyType;
  if (params.direction) where.direction = params.direction;
  if (params.hasParking === 'true') where.hasParking = true;
  if (params.hasElevator === 'true') where.hasElevator = true;

  const bedroomsMin = safeIntParam(params.bedroomsMin);
  const bedroomsMax = safeIntParam(params.bedroomsMax);
  if (bedroomsMin !== undefined || bedroomsMax !== undefined) {
    const bedWhere: Record<string, unknown> = {};
    if (bedroomsMin !== undefined) bedWhere.gte = bedroomsMin;
    if (bedroomsMax !== undefined) bedWhere.lte = bedroomsMax;
    where.bedrooms = bedWhere;
  }
  const areaMin = safeIntParam(params.areaMin);
  const areaMax = safeIntParam(params.areaMax);
  if (areaMin !== undefined || areaMax !== undefined) {
    const areaWhere: Record<string, unknown> = {};
    if (areaMin !== undefined) areaWhere.gte = areaMin;
    if (areaMax !== undefined) areaWhere.lte = areaMax;
    where.buildingArea = areaWhere;
  }

  // Rental-specific nested filters
  const rentalNested: Record<string, unknown> = {};
  if (params.status) rentalNested.fileStatus = params.status;
  if (params.mortgageMin || params.mortgageMax) {
    const mortWhere: Record<string, unknown> = {};
    if (params.mortgageMin) mortWhere.gte = BigInt(params.mortgageMin);
    if (params.mortgageMax) mortWhere.lte = BigInt(params.mortgageMax);
    rentalNested.mortgageAmount = mortWhere;
  }
  if (params.rentMin || params.rentMax) {
    const rentWhere: Record<string, unknown> = {};
    if (params.rentMin) rentWhere.gte = BigInt(params.rentMin);
    if (params.rentMax) rentWhere.lte = BigInt(params.rentMax);
    rentalNested.rentAmount = rentWhere;
  }
  if (Object.keys(rentalNested).length > 0) where.rentalInfo = rentalNested;

  // Sale-specific nested filters
  const saleNested: Record<string, unknown> = {};
  if (params.priceMin || params.priceMax) {
    const priceWhere: Record<string, unknown> = {};
    if (params.priceMin) priceWhere.gte = BigInt(params.priceMin);
    if (params.priceMax) priceWhere.lte = BigInt(params.priceMax);
    saleNested.totalPrice = priceWhere;
  }
  if (Object.keys(saleNested).length > 0 && !where.rentalInfo) where.saleInfo = saleNested;

  const properties = await db.property.findMany({
    where,
    take: MAX_EXPORT_ROWS,
    include: {
      region: { select: { name: true } },
      neighborhood: { select: { name: true } },
      landlord: { select: { fullName: true, phonePrimary: true } },
      rentalInfo: true,
      saleInfo: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const sheet = workbook.addWorksheet('نتایج فیلترشده');

  const headers = [
    'کد', 'عنوان', 'نوع ملک', 'نوع لیست', 'منطقه', 'محله', 'آدرس',
    'متراژ', 'خواب', 'طبقه', 'سال ساخت', 'جهت',
    'پارکینگ', 'آسانسور',
    'رهن', 'اجاره', 'قیمت فروش', 'قیمت متری',
    'وضعیت فایل', 'مالک', 'تلفن مالک', 'تاریخ ایجاد',
  ];

  const headerRow = sheet.addRow(headers);
  applyHeaderStyle(headerRow);
  freezeHeader(sheet);
  setColumnWidths(sheet, [10, 25, 12, 12, 15, 15, 30, 10, 8, 8, 10, 12, 8, 8, 15, 15, 15, 15, 15, 20, 15, 15]);

  for (const prop of properties) {
    const ri = prop.rentalInfo;
    const si = prop.saleInfo;
    const row = sheet.addRow([
      prop.code,
      prop.title,
      PROPERTY_TYPE_MAP[prop.propertyType] || prop.propertyType,
      prop.listingType === 'rental' ? 'رهن و اجاره' : 'فروش',
      prop.region?.name || '',
      prop.neighborhood?.name || '',
      prop.address || '',
      prop.buildingArea || '',
      prop.bedrooms || '',
      prop.floor || '',
      prop.yearBuilt || '',
      DIRECTION_MAP_CRM[prop.direction || ''] || prop.direction || '',
      prop.hasParking ? '✓' : '✗',
      prop.hasElevator ? '✓' : '✗',
      ri ? safeBigInt(ri.mortgageAmount) : 0,
      ri ? safeBigInt(ri.rentAmount) : 0,
      si ? safeBigInt(si.totalPrice) : 0,
      si ? safeBigInt(si.pricePerSqm) : 0,
      ri ? (RENTAL_STATUS_MAP[ri.fileStatus] || ri.fileStatus) : si ? (SALE_STATUS_MAP[si.fileStatus] || si.fileStatus) : '',
      prop.landlord?.fullName || '',
      prop.landlord?.phonePrimary || '',
      toJalaliReadable(prop.createdAt),
    ]);

    const numericCols = [8, 9, 10, 11, 15, 16, 17, 18];
    for (const colIdx of numericCols) {
      const cell = row.getCell(colIdx);
      if (cell.value !== '' && cell.value !== null) cell.numFmt = '#,##0';
    }
  }

  applyDataStyle(sheet);
  return buildFilename('نتایج_فیلترشده', params.format);
}
