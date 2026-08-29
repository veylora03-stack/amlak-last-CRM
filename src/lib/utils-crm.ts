// ==================== MONEY INPUT FORMATTING (for form fields) ====================
// Accepts Persian (۰-۹ / U+06F0..U+06F9) and Arabic-Indic (٠-٩ / U+0660..U+0669)
// digits plus Persian/Arabic thousand separators (٬ ، ,) and converts them to
// Latin digits — otherwise typing on a Persian keyboard silently empties the
// field and money inputs appear "broken" (bug reported in requirement form step 3).
const PERSIAN_DIGIT_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};
export function normalizeDigits(value: string): string {
  return (value || '').replace(/[۰-۹٠-٩]/g, (d) => PERSIAN_DIGIT_MAP[d] ?? d);
}

export function formatMoneyInput(value: string): string {
  const num = normalizeDigits(value).replace(/[^0-9]/g, '');
  if (!num) return '';
  return parseInt(num).toLocaleString('en-US');
}
export function parseMoneyInput(value: string): string {
  // Keep only digits; Persian/Arabic digits are converted, all separators (٬ ، , space) dropped.
  return normalizeDigits(value).replace(/[^0-9]/g, '');
}

// ==================== PERSIAN DIGIT CONVERSION ====================
const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(num: number | string): string {
  const str = String(num);
  return str.replace(/[0-9]/g, (d) => PERSIAN_DIGITS[parseInt(d)]);
}

// ==================== ACTIVE FILTER COUNTER ====================
/**
 * Count how many filters are currently active in a flat filter object.
 * - `true` (switches) counts, `false` / '' / null / undefined do not.
 * - Keys ending in 'Custom' are UI-only helper keys (e.g. floorTypeCustom,
 *   reqFloorTypeCustom) that are never sent to the API — excluded from the count.
 * Used to show an active-filter badge on the toolbar filter buttons.
 */
export function countActiveFilters(filters: Record<string, any> | undefined | null): number {
  if (!filters) return 0;
  return Object.entries(filters).filter(([key, v]) => {
    if (key.endsWith('Custom')) return false;
    if (v === true) return true;
    if (typeof v === 'string' && v.trim() !== '') return true;
    return false;
  }).length;
}

// ==================== MONEY FORMATTING ====================
export function formatMoney(amount: number | string | bigint | null | undefined): string {
  if (!amount && amount !== 0) return '—';
  let num: number;
  if (typeof amount === 'bigint') {
    num = Number(amount);
  } else if (typeof amount === 'string') {
    num = parseInt(amount, 10);
  } else {
    num = amount;
  }
  if (isNaN(num)) return '—';
  const formatted = Math.abs(num).toLocaleString('en-US');
  const persianFormatted = toPersianDigits(formatted);
  const sign = num < 0 ? '-' : '';
  return `${sign}${persianFormatted} تومان`;
}

export function formatMoneyShort(amount: number | string | bigint | null | undefined): string {
  if (!amount && amount !== 0) return '—';
  // Handle BigInt from Prisma — convert to Number safely for display
  let num: number;
  if (typeof amount === 'bigint') {
    num = Number(amount);
  } else if (typeof amount === 'string') {
    num = parseInt(amount, 10);
  } else {
    num = amount;
  }
  if (isNaN(num)) return '—';
  if (num >= 1e9) return `${toPersianDigits(Math.round(num / 1e9 * 100) / 100)} میلیارد تومان`;
  if (num >= 1e6) return `${toPersianDigits(Math.round(num / 1e6 * 100) / 100)} میلیون تومان`;
  if (num >= 1e3) return `${toPersianDigits(Math.round(num / 1e3))} هزار تومان`;
  return `${toPersianDigits(num)} تومان`;
}

// ==================== JALALI/SHAMSI DATE ====================
import { toJalaali } from 'jalaali-js';

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '—';
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`;
}

export function formatDateShort(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '—';
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${toPersianDigits(j.jd)}/${toPersianDigits(j.jm)}/${toPersianDigits(j.jy)}`;
}

const JALALI_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

// ==================== REMAINING TIME ====================
export function formatRemainingTime(endDate: Date | string | null | undefined): string {
  if (!endDate) return '—';
  const end = endDate instanceof Date ? endDate : new Date(endDate);
  if (isNaN(end.getTime())) return '—';
  const now = new Date();
  const diffMs = end.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return `${toPersianDigits(Math.abs(diffDays))} روز از مهلت گذشته`;
  if (diffDays === 0) return 'امروز آخرین مهلت';
  if (diffDays < 30) return `${toPersianDigits(diffDays)} روز باقی‌مانده`;
  const diffMonths = Math.floor(diffDays / 30);
  const remainingDays = diffDays % 30;
  if (remainingDays === 0) return `${toPersianDigits(diffMonths)} ماه باقی‌مانده`;
  return `${toPersianDigits(diffMonths)} ماه و ${toPersianDigits(remainingDays)} روز باقی‌مانده`;
}

export function getRemainingDays(endDate: Date | string): number {
  const end = endDate instanceof Date ? endDate : new Date(endDate);
  if (isNaN(end.getTime())) return 0;
  return Math.ceil((end.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
}

// ==================== PROPERTY TYPE MAP ====================
export const PROPERTY_TYPE_MAP: Record<string, string> = {
  APARTMENT: 'آپارتمان',
  VILLA: 'ویلا',
  YARD_HOUSE: 'خانه حیاطدار',
  SHOP: 'مغازه',
  COMMERCIAL: 'تجاری',
  OFFICE: 'دفتر کار',
  LAND: 'زمین',
  GARDEN: 'باغ',
  OLD_HOUSE: 'خانه قدیمی',
  OTHER: 'دیگر',
  // ── Residential Sub-types ──
  STUDIO: 'استودیو',
  DUPLEX: 'دوبلکس',
  PENTHOUSE: 'پنت‌هاوس',
  SUITE: 'سوییت',
  LOFT: 'لفت',
  MANSION: 'عمارت',
  COTTAGE: 'کلبه',
  BUNGALOW: 'بانگالو',
  TOWNHOUSE: 'خانه شهری',
  CONDOMINIUM: 'کاندامینیوم',
  PENTHOUSE_APARTMENT: 'آپارتمان پنت‌هاوس',
  GARDEN_APARTMENT: 'آپارتمان حیاطدار',
  BASEMENT_APARTMENT: 'آپارتمان زیرزمینی',
  ROOFTOP_APARTMENT: 'آپارتمان پشت‌بامی',
  TERRACED_HOUSE: 'خانه تراسی',
  HALF_FLOOR: 'نیم‌طبقه',
  FULL_FLOOR: 'طبقه کامل',
  // ── Commercial Sub-types ──
  STOREFRONT: 'مغازه رو به خیابان',
  SHOWROOM: 'شوروم',
  WAREHOUSE: 'انبار',
  FACTORY: 'کارخانه',
  WORKSHOP: 'کارگاه',
  BOUTIQUE: 'بوتیک',
  KIOSK: 'کیوسک',
  MALL_SHOP: 'مغازه پاساژ',
  MARKET_STALL: 'دکان بازار',
  INDUSTRIAL_UNIT: 'واحد صنعتی',
  COLD_STORAGE: 'سردخانه',
  MINI_WAREHOUSE: 'مینی انبار',
  LOGISTICS_CENTER: 'مرکز لجستیک',
  // ── Office Sub-types ──
  COWORKING: 'فضای کار اشتراکی',
  EXECUTIVE_SUITE: 'سوییت مدیریتی',
  MEDICAL_OFFICE: 'مطب پزشک',
  CLINIC: 'کلینیک',
  DENTAL_OFFICE: 'مطب دندانپزشکی',
  CONSULTING_ROOM: 'اتاق مشاوره',
  // ── Land Sub-types ──
  AGRICULTURAL_LAND: 'زمین کشاورزی',
  RESIDENTIAL_LAND: 'زمین مسکونی',
  COMMERCIAL_LAND: 'زمین تجاری',
  INDUSTRIAL_LAND: 'زمین صنعتی',
  VACANT_LOT: 'زمین بایر',
  ORCHARD: 'باغ میوه',
  VINEYARD: 'تاکستان',
  FARM: 'مزرعه',
  RANCH: 'رنچ',
  // ── Garden/Recreation ──
  RECREATIONAL: 'تفریحی',
  RESORT: 'اقامتگاه',
  HOTEL: 'هتل',
  MOTEL: 'متل',
  GUESTHOUSE: 'مهمانخانه',
  // ── Special Purpose ──
  EDUCATIONAL: 'آموزشی',
  RELIGIOUS: 'مذهبی',
  HEALTHCARE: 'درمانی',
  GOVERNMENT: 'دولتی',
  PARKING_LOT: 'پارکینگ روباز',
  PARKING_GARAGE: 'پارکینگ سرپوشیده',
  SWIMMING_POOL: 'استخر',
  SPORTS_COMPLEX: 'مجموعه ورزشی',
  CINEMA: 'سینما',
  THEATER: 'تئاتر',
  RESTAURANT: 'رستوران',
  CAFE: 'کافه',
  BAKERY: 'نانوایی',
  GYM: 'باشگاه ورزشی',
  BEAUTY_SALON: 'سالن زیبایی',
  BARBERSHOP: 'آرایشگاه',
  PHARMACY: 'داروخانه',
  LABORATORY: 'آزمایشگاه',
  DATA_CENTER: 'مرکز داده',
  GREENHOUSE: 'گلخانه',
  POULTRY_FARM: 'طیور',
  DAIRY_FARM: 'دامداری',
  STABLE: 'اصطبل',
  KENNEL: 'سگ‌خانه',
  NURSERY: 'پرورشگاه',
  KINDERGARTEN: 'مهدکودک',
  // ── Mixed Use ──
  MIXED_USE_RESIDENTIAL_COMMERCIAL: 'مسکونی-تجاری',
  MIXED_USE_OFFICE_COMMERCIAL: 'اداری-تجاری',
  MIXED_USE_HOTEL_COMMERCIAL: 'هتل-تجاری',
  // ── More Residential ──
  SERVICED_APARTMENT: 'آپارتمان مبله',
  ASSISTED_LIVING: 'سالمندان',
  NURSING_HOME: 'خانه سالمندان',
  DORMITORY: 'خوابگاه',
  HOSTEL: 'هستل',
  STUDENT_HOUSING: 'مسکن دانشجویی',
  MILITARY_HOUSING: 'مسکن نظامی',
  STAFF_HOUSING: 'مسکن کارکنان',
  LABOR_CAMP: 'اردوگاه کارگری',
  // ── More Commercial ──
  SUPERMARKET: 'سوپرمارکت',
  HYPERMARKET: 'هایپرمارکت',
  CONVENIENCE_STORE: 'فروشگاه شبانه‌روزی',
  AUTO_DEALER: 'نمایشگاه خودرو',
  GAS_STATION: 'پمپ بنزین',
  CAR_WASH: 'کارواش',
  SERVICE_STATION: 'ایستگاه خدمات',
  LAUNDROMAT: 'خشک‌شویی',
  DRY_CLEANER: 'خشک‌شویی',
  PRINTING_SHOP: 'چاپخانه',
  PHOTO_STUDIO: 'آتلیه',
  TAILOR_SHOP: 'خیاطی',
  JEWELRY_SHOP: 'طلافروشی',
  ELECTRONICS_SHOP: 'لوازم الکترونیکی',
  FURNITURE_SHOP: 'مبلمان',
  CARPET_SHOP: 'فرش‌فروشی',
  HARDWARE_STORE: 'لوازم یدکی',
  BUILDING_MATERIALS: 'مصالح ساختمانی',
  WHOLESALE: 'عمده‌فروشی',
  DISTRIBUTION_CENTER: 'مرکز توزیع',
  // ── More Industrial ──
  STEEL_MILL: 'فولاد',
  CEMENT_PLANT: 'سیمان',
  FOOD_PROCESSING: 'صنایع غذایی',
  TEXTILE_FACTORY: 'کارخانه نساجی',
  CARPET_FACTORY: 'کارخانه فرش',
  CERAMIC_FACTORY: 'سرامیک',
  GLASS_FACTORY: 'شیشه‌سازی',
  WOODWORKING: 'نجاری',
  METALWORKING: 'فلزکاری',
  PLASTIC_FACTORY: 'پلاستیک',
  CHEMICAL_PLANT: 'پتروشیمی',
  PHARMACEUTICAL_FACTORY: 'داروسازی',
  PAINT_FACTORY: 'رنگ‌سازی',
  // ── Agricultural ──
  RICE_FIELD: 'شالیزار',
  WHEAT_FIELD: 'گندمزار',
  COTTON_FIELD: 'پنبه‌زار',
  SUGARCANE_FIELD: 'نیشکر',
  TEA_GARDEN: 'چای‌کار',
  SAFFRON_FARM: 'زعفران‌کار',
  PISTACHIO_ORCHARD: 'پسته‌کار',
  WALNUT_ORCHARD: 'گردوکار',
  ALMOND_ORCHARD: 'بادام‌کار',
  DATE_ORCHARD: 'خرماکار',
  CITRUS_ORCHARD: 'مرکبات',
  APPLE_ORCHARD: 'سیب‌کار',
  GRAPE_ORCHARD: 'انگورکار',
  OLIVE_ORCHARD: 'زیتون‌کار',
  POMEGRANATE_ORCHARD: 'انارکار',
  FIG_ORCHARD: 'انجیرکار',
  CHERRY_ORCHARD: 'گیلاسکار',
  PEACH_ORCHARD: 'هلوکار',
  APRICOT_ORCHARD: 'زردآلوکار',
  // ── Special Real Estate ──
  TIMESHARE: 'تایم‌شر',
  VACATION_HOME: 'ویلای تفریحی',
  BEACH_HOUSE: 'ساحلی',
  MOUNTAIN_CABIN: 'کوهستانی',
  LAKE_HOUSE: 'کنار دریاچه',
  ISLAND_PROPERTY: 'جزیره‌ای',
  HERITAGE_BUILDING: 'ساختمان تاریخی',
  HISTORIC_PROPERTY: 'ملک تاریخی',
  MONUMENT: 'بنیاد تاریخی',
  RUINS: 'ویرانه',
  // ── Underground ──
  BASEMENT: 'زیرزمین',
  CELLAR: 'سردابه',
  UNDERGROUND_STORAGE: 'انبار زیرزمینی',
  TUNNEL: 'تونل',
  // ── Construction ──
  UNDER_CONSTRUCTION: 'در حال ساخت',
  PRE_SALE: 'پیش‌فروش',
  OFF_PLAN: 'طرح‌نما',
  READY_TO_USE: 'آماده بهره‌برداری',
  RENOVATED: 'بازسازی شده',
  NEEDS_RENOVATION: 'نیاز به بازسازی',
  DEMOLITION_CANDIDATE: 'تخریبی',
  // ── Infrastructure ──
  TRANSIT_STATION: 'ایستگاه حمل‌ونقل',
  TELECOM_TOWER: 'برج مخابرات',
  POWER_SUBSTATION: 'پست برق',
  WATER_TREATMENT: 'تصفیه‌خانه',
  WASTE_MANAGEMENT: 'پسماند',
  SOLAR_FARM: 'نیروگاه خورشیدی',
  WIND_FARM: 'نیروگاه بادی',
  // ── More ──
  EVENT_VENUE: 'سالن رویداد',
  CONFERENCE_CENTER: 'مرکز همایش',
  EXHIBITION_HALL: 'نمایشگاه',
  CONVENTION_CENTER: 'مرکز کنوانسیون',
  BANQUET_HALL: 'سالن پذیرایی',
  WEDDING_HALL: 'سالن عروسی',
  NIGHTCLUB: 'باشگاه شبانه',
  LOUNGE: 'لانج',
  CLUB: 'کلاب',
  SPORTS_CLUB: 'باشگاه ورزشی',
  FITNESS_CENTER: 'فیتنس',
  YOGA_STUDIO: 'یوگا',
  MARTIAL_ARTS_STUDIO: 'هنرهای رزمی',
  DANCE_STUDIO: 'رقص',
  MUSIC_STUDIO: 'استودیو موسیقی',
  RECORDING_STUDIO: 'استودیو ضبط',
  ART_STUDIO: 'آتلیه هنری',
  GALLERY: 'گالری',
  MUSEUM: 'موزه',
  LIBRARY: 'کتابخانه',
  ARCHIVE: 'آرشیو',
  RESEARCH_CENTER: 'مرکز تحقیقات',
  INNOVATION_HUB: 'هاب نوآوری',
  ACCELERATOR: 'شتاب‌دهنده',
  INCUBATOR: 'مرکز رشد',
  TECH_PARK: 'پارک فناوری',
  BUSINESS_PARK: 'پارک تجاری',
  INDUSTRIAL_PARK: 'پارک صنعتی',
  FREE_ZONE: 'منطقه آزاد',
  SPECIAL_ECONOMIC_ZONE: 'منطقه ویژه اقتصادی',
  CO_WORKING_SPACE: 'فضای کار اشتراکی',
  VIRTUAL_OFFICE: 'دفتر مجازی',
  EXECUTIVE_CENTER: 'مرکز مدیریتی',
  BUSINESS_CENTER: 'مرکز تجاری',
  TRADE_CENTER: 'مرکز تجارت',
  FINANCIAL_CENTER: 'مرکز مالی',
  BANK_BRANCH: 'شعبه بانک',
  INSURANCE_OFFICE: 'بیمه',
  REAL_ESTATE_OFFICE: 'مشاور املاک',
  TRAVEL_AGENCY: 'آژانس مسافرتی',
  EMPLOYMENT_AGENCY: 'کارجویی',
  NOTARY_OFFICE: 'دفتر اسناد رسمی',
  LAW_FIRM: 'وکالت',
  ACCOUNTING_FIRM: 'حسابداری',
  CONSULTING_FIRM: 'مشاوره',
  ADVERTISING_AGENCY: 'تبلیغات',
  DESIGN_STUDIO: 'طراحی',
  IT_COMPANY: 'شرکت فناوری',
  SOFTWARE_COMPANY: 'شرکت نرم‌افزاری',
  STARTUP_OFFICE: 'استارتاپ',
  // ── More Residential Types ──
  ATTIC_APARTMENT: 'آپارتمان زیرشیروانی',
  GARDEN_LEVEL: 'همکف حیاطدار',
  SPLIT_LEVEL: 'دو سطحی',
  BI_LEVEL: 'دو طبقه',
  TRIPLEX: 'تریپلکس',
  QUADPLEX: 'کوادپلکس',
  MICRO_APARTMENT: 'میکرو آپارتمان',
  CO_LIVING: 'زندگی اشتراکی',
  CO_HOUSING: 'مسکن اشتراکی',
  INTENTIONAL_COMMUNITY: 'جامعه هدفمند',
  ECO_VILLAGE: 'روستای سبز',
  TINY_HOUSE: 'خانه کوچک',
  CONTAINER_HOME: 'کانتینری',
  MODULAR_HOME: 'مدولار',
  PREFAB_HOME: 'پیش‌ساخته',
  MOBILE_HOME: 'خانه متحرک',
  HOUSEBOAT: 'خانه شناور',
  YURT: 'خیمه',
  CABIN: 'کلبه',
  CHALET: 'شاله',
  LODGE: 'لج',
  HUT: 'کلبه چوبی',
  SHELTER: 'پناهگاه',
};

// ==================== BATHROOM / SERVICE TYPES (shared: forms + filters) ====================
export const BATHROOM_TYPES: Record<string, string> = {
  WESTERN: 'فرنگی',
  IRANIAN: 'ایرانی',
  BOTH: 'فرنگی و ایرانی',
  OTHER: 'دیگر',
};

// ==================== FLOOR TYPES (shared: forms + filters) ====================
export const FLOOR_TYPES: Record<string, string> = {
  CERAMIC: 'سرامیک',
  WOOD_PARQUET: 'پارکت چوب',
  PVC: 'کف پوش PVC',
  LAMINATE: 'پارکت لمینت',
  STONE: 'سنگ',
  CARPET: 'موکت',
  MOSAIC: 'موزائیک',
  OTHER: 'سایر (دستی)',
};

// ==================== DIRECTION MAP ====================
export const DIRECTION_MAP: Record<string, string> = {
  NORTH: 'شمالی',
  SOUTH: 'جنوبی',
  EAST: 'شرقی',
  WEST: 'غربی',
  NORTH_SOUTH: 'شمالی-جنوبی',
  MULTI_DIRECTION: 'چندجهتی',
  CORNER: 'گوشه',
  OTHER: 'دیگر',
};

// ==================== STATUS MAPS ====================
export const RENTAL_STATUS_MAP: Record<string, string> = {
  AVAILABLE: 'آزاد',
  UNDER_REVIEW: 'در بررسی',
  RESERVED: 'رزرو شده',
  NEGOTIATING: 'در مذاکره',
  RENTED_BY_US: 'اجاره توسط ما',
  RENTED_BY_OTHERS: 'اجاره توسط دیگران',
  OWNER_WITHDRAWN: 'مالک پس گرفت',
  AD_EXPIRED: 'آگهی منقضی',
  INACTIVE: 'غیرفعال',
  ARCHIVED: 'بایگانی',
};

export const SALE_STATUS_MAP: Record<string, string> = {
  AVAILABLE: 'آزاد',
  UNDER_REVIEW: 'در بررسی',
  RESERVED: 'رزرو شده',
  NEGOTIATING: 'در مذاکره',
  SOLD_BY_US: 'فروش توسط ما',
  SOLD_BY_OTHERS: 'فروش توسط دیگران',
  OWNER_WITHDRAWN: 'مالک پس گرفت',
  INACTIVE: 'غیرفعال',
  ARCHIVED: 'بایگانی',
};

export const REQUIREMENT_STATUS_MAP: Record<string, string> = {
  NEW: 'جدید',
  UNREVIEWED: 'بررسی نشده',
  UNDER_REVIEW: 'در بررسی',
  MATCH_FOUND: 'ملک یافت شد',
  NO_MATCH: 'ملک یافت نشد',
  OPTION_PROPOSED: 'پیشنهاد ارائه شده',
  CUSTOMER_CONTACTED: 'مشتری مطلع شده',
  VISIT_ARRANGED: 'بازدید تنظیم شده',
  AWAITING_DECISION: 'انتظار تصمیم',
  DEAL_DONE: 'معامله انجام شد',
  CANCELLED: 'لغو شده',
  DEADLINE_EXPIRED: 'مهلت منقضی',
  ARCHIVED: 'بایگانی',
};

export const CONTRACT_STATUS_MAP: Record<string, string> = {
  ACTIVE: 'فعال',
  NEAR_END: 'نزدیک پایان',
  EXPIRED: 'منقضی',
  EXTENDED: 'تمدید شده',
  NOT_EXTENDED: 'تمدید نشده',
  DEFINITE_EVACUATION: 'تخلیه قطعی',
  TERMINATED: 'فسخ شده',
  ARCHIVED: 'بایگانی',
};

export const PAYMENT_METHOD_MAP: Record<string, string> = {
  CASH: 'نقدی',
  BANK_TRANSFER: 'انتقال بانکی',
  CARD: 'کارت',
  CHECK: 'چک',
  BANK_DRAFT: 'حواله بانکی',
  OTHER: 'دیگر',
};

// ==================== RENEWAL RESULT MAP (spec §22) ====================
export const RENEWAL_RESULT_MAP_CLIENT: Record<string, string> = {
  WILL_RENEW: 'تمدید می‌شود',
  WILL_NOT_RENEW: 'تمدید نمی‌شود',
  TENANT_EVACUATING: 'مستأجر تخلیه می‌کند',
  OWNER_SELLING: 'موجر قصد فروش دارد',
  NEW_PRICE_PROPOSED: 'مبلغ جدید پیشنهاد شد',
  AWAITING_DECISION: 'در انتظار تصمیم',
  NO_RESPONSE: 'پاسخ نداد',
  NEEDS_FOLLOWUP: 'نیاز به پیگیری مجدد',
};

export const CUSTOMER_SOURCE_MAP: Record<string, string> = {
  DIVAR: 'دیوار',
  IN_PERSON: 'حضوری',
  PREVIOUS_CUSTOMER: 'مشتری قبلی',
  DIRECT_CALL: 'تماس مستقیم',
  CUSTOMER_REFERRAL: 'معرفی مشتری',
  COLLEAGUE_REFERRAL: 'معرفی همکار',
  SOCIAL_MEDIA: 'شبکه اجتماعی',
  WEBSITE: 'وبسایت',
  OTHER: 'دیگر',
};

export const CUSTOMER_ROLE_MAP: Record<string, string> = {
  LANDLORD: 'موجر',
  TENANT: 'اجاره‌گیر',
  SELLER: 'فروشنده',
  BUYER: 'خریدار',
  BUY_REQUESTER: 'درخواست‌کننده فروش',
  RENT_REQUESTER: 'درخواست‌کننده اجاره',
  OWNER: 'صاحب',
  REFERRER: 'معرفی‌کننده',
};

/**
 * نقش‌های استانداردی که در فرم ثبت مشتری و فیلترها نمایش داده می‌شوند.
 * طبق درخواست کاربر فقط ۴ نقش: موجر، فروشنده، درخواست‌کننده اجاره، درخواست‌کننده فروش.
 * نقش‌های دیگر CUSTOMER_ROLE_MAP فقط برای نمایش داده‌های قدیمی نگه داشته شده‌اند.
 */
export const CUSTOMER_ROLE_OPTIONS: Record<string, string> = {
  LANDLORD: 'موجر',
  SELLER: 'فروشنده',
  RENT_REQUESTER: 'درخواست‌کننده اجاره',
  BUY_REQUESTER: 'درخواست‌کننده فروش',
};

/** برچسب فارسی نقش مشتری — نقش‌های دستی (سفارشی) عیناً نمایش داده می‌شوند */
export function getCustomerRoleLabel(role: string): string {
  return CUSTOMER_ROLE_MAP[role] || role;
}

export const COOPERATION_STATUS_MAP: Record<string, string> = {
  COOPERATIVE: 'همکار',
  NEUTRAL: 'خنثی',
  UNCOOPERATIVE: 'غیرهمکار',
  PENDING: 'در انتظار',
};

export const USER_ROLE_MAP: Record<string, string> = {
  ADMIN: 'مدیر',
  MANAGER: 'سرپرست',
  CONSULTANT: 'مشاور',
  VIEWER: 'ناظر',
};

export const REQUIREMENT_TYPE_MAP: Record<string, string> = {
  BUY: 'خرید',
  RENT: 'اجاره',
};

// ==================== V1.1 LABEL MAPS ====================

export const LEAD_STATUS_MAP: Record<string, string> = {
  NEW: 'جدید',
  CONTACTED: 'تماس گرفته شده',
  QUALIFIED: 'واجد شرایط',
  VISIT_SCHEDULED: 'بازدید برنامه‌ریزی شده',
  NEGOTIATION: 'مذاکره',
  WON: 'تبدیل شده',
  LOST: 'از دست رفته',
  ARCHIVED: 'بایگانی',
};

export const LEAD_SOURCE_MAP: Record<string, string> = {
  WEBSITE: 'وبسایت',
  REFERRAL: 'معرفی',
  DIVAR: 'دیوار',
  SOCIAL_MEDIA: 'شبکه اجتماعی',
  DIRECT_CALL: 'تماس مستقیم',
  IN_PERSON: 'مراجعه حضوری',
  COLD_CALL: 'تماس سرد',
  EMAIL: 'ایمیل',
  ADVERTISEMENT: 'تبلیغات',
  OTHER: 'سایر',
};

export const DEAL_STAGE_MAP: Record<string, string> = {
  // Prisma/Backend DealStage enum (6 values — used by Pipeline & API)
  QUALIFICATION: 'صلاحیت‌سنجی',
  PROPOSAL: 'پیشنهاد',
  NEGOTIATION: 'مذاکره',
  CLOSING: 'بستن قرارداد',
  WON: 'موفق',
  LOST: 'از دست رفته',
  // Legacy crm-v11 DealStage values (9 values — kept for backward compat)
  NEW: 'جدید',
  CONTACTED: 'تماس گرفته شده',
  QUALIFIED: 'واجد شرایط',
  VISIT: 'بازدید',
  OFFER: 'پیشنهاد',
  CONTRACT: 'قرارداد',
};

export const ACTIVITY_TYPE_MAP: Record<string, string> = {
  // Prisma/Backend ActivityType enum (11 values — used by API)
  CALL: 'تماس تلفنی',
  SMS: 'پیامک',
  EMAIL: 'ایمیل',
  VISIT: 'بازدید ملک',
  MEETING: 'جلسه',
  NOTE: 'یادداشت',
  FOLLOWUP: 'پیگیری',
  TASK_COMPLETED: 'تکمیل وظیفه',
  DEAL_UPDATED: 'بروزرسانی معامله',
  LEAD_UPDATED: 'بروزرسانی لید',
  OTHER: 'سایر',
};

export const TASK_STATUS_MAP: Record<string, string> = {
  // Prisma/Backend TaskStatus enum (4 values — used by API)
  TODO: 'در انتظار',
  IN_PROGRESS: 'در حال انجام',
  DONE: 'تکمیل شده',
  CANCELLED: 'لغو شده',
  // Legacy crm-v11 values (kept for backward compat)
  PENDING: 'در انتظار',
  COMPLETED: 'تکمیل شده',
};

export const TASK_PRIORITY_MAP: Record<string, string> = {
  LOW: 'کم',
  MEDIUM: 'متوسط',
  HIGH: 'زیاد',
  URGENT: 'فوری',
};

// ==================== V1.1 BADGE HELPER FUNCTIONS ====================

/** Lead status → crm-badge class */
export function getLeadStatusBadge(status: string): string {
  switch (status) {
    case 'NEW': return 'crm-badge-lead-new';
    case 'CONTACTED': return 'crm-badge-lead-contacted';
    case 'QUALIFIED': return 'crm-badge-lead-qualified';
    case 'VISIT_SCHEDULED': return 'crm-badge-lead-visit-scheduled';
    case 'NEGOTIATION': return 'crm-badge-lead-negotiation';
    case 'WON': return 'crm-badge-lead-won';
    case 'LOST': return 'crm-badge-lead-lost';
    case 'ARCHIVED': return 'crm-badge-lead-archived';
    default: return 'crm-badge-internal';
  }
}

/** Lead source → crm-badge class */
export function getLeadSourceBadge(source: string): string {
  switch (source) {
    case 'WEBSITE': return 'crm-badge-active';
    case 'REFERRAL': return 'crm-badge-available';
    case 'DIVAR': return 'crm-badge-divar';
    case 'SOCIAL_MEDIA': return 'crm-badge-brand';
    case 'DIRECT_CALL': return 'crm-badge-negotiating';
    case 'IN_PERSON': return 'crm-badge-warning';
    case 'COLD_CALL': return 'crm-badge-negotiating';
    case 'EMAIL': return 'crm-badge-active';
    case 'ADVERTISEMENT': return 'crm-badge-brand';
    case 'OTHER': return 'crm-badge-internal';
    default: return 'crm-badge-internal';
  }
}

/** Deal stage → crm-badge class */
export function getDealStageBadge(stage: string): string {
  switch (stage) {
    // Prisma/Backend DealStage enum (6 values)
    case 'QUALIFICATION': return 'crm-badge-stage-qualified';
    case 'PROPOSAL': return 'crm-badge-stage-offer';
    case 'NEGOTIATION': return 'crm-badge-stage-negotiation';
    case 'CLOSING': return 'crm-badge-stage-contract';
    case 'WON': return 'crm-badge-stage-won';
    case 'LOST': return 'crm-badge-stage-lost';
    // Legacy crm-v11 values
    case 'NEW': return 'crm-badge-stage-new';
    case 'CONTACTED': return 'crm-badge-stage-contacted';
    case 'QUALIFIED': return 'crm-badge-stage-qualified';
    case 'VISIT': return 'crm-badge-stage-visit';
    case 'OFFER': return 'crm-badge-stage-offer';
    case 'CONTRACT': return 'crm-badge-stage-contract';
    default: return 'crm-badge-internal';
  }
}

/** Activity type → crm-badge class */
export function getActivityTypeBadge(type: string): string {
  switch (type) {
    case 'CALL': return 'crm-badge-activity-call';
    case 'SMS': return 'crm-badge-activity-sms';
    case 'EMAIL': return 'crm-badge-activity-call';
    case 'VISIT': return 'crm-badge-activity-visit';
    case 'MEETING': return 'crm-badge-activity-meeting';
    case 'NOTE': return 'crm-badge-activity-note';
    case 'FOLLOWUP': return 'crm-badge-activity-call';
    case 'TASK_COMPLETED': return 'crm-badge-task-completed';
    case 'DEAL_UPDATED': return 'crm-badge-activity-note';
    case 'LEAD_UPDATED': return 'crm-badge-activity-note';
    case 'OTHER': return 'crm-badge-internal';
    default: return 'crm-badge-internal';
  }
}

/** Task status → crm-badge class */
export function getTaskStatusBadge(status: string): string {
  switch (status) {
    case 'TODO': return 'crm-badge-task-pending';
    case 'IN_PROGRESS': return 'crm-badge-task-in-progress';
    case 'DONE': return 'crm-badge-task-completed';
    case 'CANCELLED': return 'crm-badge-task-cancelled';
    default: return 'crm-badge-internal';
  }
}

/** Task priority → crm-badge class */
export function getTaskPriorityBadge(priority: string): string {
  switch (priority) {
    case 'LOW': return 'crm-badge-task-low';
    case 'MEDIUM': return 'crm-badge-task-medium';
    case 'HIGH': return 'crm-badge-task-high';
    case 'URGENT': return 'crm-badge-task-urgent';
    default: return 'crm-badge-internal';
  }
}

/** Lead score → color class */
export function getLeadScoreBadge(score: number): string {
  if (score >= 80) return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40';
  if (score >= 60) return 'bg-green-500/20 text-green-400 border border-green-500/40';
  if (score >= 30) return 'bg-amber-500/20 text-amber-400 border border-amber-500/40';
  return 'bg-red-500/20 text-red-400 border border-red-500/40';
}

// ==================== STATUS COLOR MAPPING ====================
export function getStatusColor(status: string): string {
  const greenStatuses = ['AVAILABLE', 'ACTIVE', 'DEAL_DONE'];
  const redStatuses = ['RENTED_BY_US', 'RENTED_BY_OTHERS', 'SOLD_BY_US', 'SOLD_BY_OTHERS', 'EXPIRED', 'CANCELLED', 'DEADLINE_EXPIRED', 'NOT_EXTENDED', 'TERMINATED', 'DEFINITE_EVACUATION', 'OWNER_WITHDRAWN'];
  const yellowStatuses = ['RESERVED', 'NEGOTIATING', 'UNDER_REVIEW', 'NEAR_END', 'AWAITING_DECISION', 'CUSTOMER_CONTACTED', 'VISIT_ARRANGED'];
  const blueStatuses = ['MATCH_FOUND', 'OPTION_PROPOSED', 'EXTENDED'];

  // CRM semantic color tokens with opacity — auto-switch with theme
  if (greenStatuses.includes(status)) return 'bg-crm-success/20 text-crm-success border border-crm-success/40';
  if (redStatuses.includes(status)) return 'bg-crm-danger/20 text-crm-danger border border-crm-danger/40';
  if (yellowStatuses.includes(status)) return 'bg-crm-warning/20 text-crm-warning border border-crm-warning/40';
  if (blueStatuses.includes(status)) return 'bg-crm-primary/20 text-crm-primary border border-crm-primary/40';
  return 'bg-gray-500/20 text-gray-400 border border-gray-500/40';
}

// ==================== CRM STATUS BADGE HELPER ====================
export function getCrmStatusBadgeClass(status: string): string {
  if (['AVAILABLE', 'ACTIVE', 'DEAL_DONE'].includes(status)) return 'crm-badge-available';
  if (['RENTED_BY_US', 'SOLD_BY_US'].includes(status)) return 'crm-badge-rented-by-us';
  if (['RENTED_BY_OTHERS', 'SOLD_BY_OTHERS'].includes(status)) return 'crm-badge-rented-by-others';
  if (['RESERVED'].includes(status)) return 'crm-badge-reserved';
  if (['NEGOTIATING', 'UNDER_REVIEW'].includes(status)) return 'crm-badge-negotiating';
  if (['EXPIRED', 'CANCELLED', 'TERMINATED', 'DEADLINE_EXPIRED', 'NOT_EXTENDED', 'DEFINITE_EVACUATION', 'OWNER_WITHDRAWN'].includes(status)) return 'crm-badge-urgent';
  if (['NEAR_END', 'AWAITING_DECISION'].includes(status)) return 'crm-badge-warning';
  if (['MATCH_FOUND', 'OPTION_PROPOSED', 'EXTENDED'].includes(status)) return 'crm-badge-active';
  return 'crm-badge-internal';
}

// Legacy mapping kept for backward compat
export function getStatusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (['AVAILABLE', 'ACTIVE', 'DEAL_DONE'].includes(status)) return 'default';
  if (['RENTED_BY_US', 'RENTED_BY_OTHERS', 'SOLD_BY_US', 'SOLD_BY_OTHERS', 'EXPIRED', 'CANCELLED'].includes(status)) return 'destructive';
  return 'secondary';
}

// ==================== PHONE NORMALIZATION ====================
export function normalizePhone(phone: string): string {
  let normalized = phone.replace(/\s/g, '').replace(/-/g, '');
  if (normalized.startsWith('0')) normalized = normalized;
  else if (normalized.startsWith('98')) normalized = '0' + normalized.slice(2);
  else if (normalized.startsWith('+98')) normalized = '0' + normalized.slice(3);
  return normalized;
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '—';
  const n = normalizePhone(phone);
  if (n.length === 11) {
    return `${n.slice(0, 4)}-${n.slice(4, 7)}-${n.slice(7, 11)}`;
  }
  return n;
}

// ==================== URGENCY LEVEL ====================
export function getUrgencyLabel(urgency: number): string {
  if (urgency >= 3) return 'فوری';
  if (urgency >= 2) return 'مهم';
  if (urgency >= 1) return 'عادی';
  return 'کم اهمیت';
}

export function getUrgencyColor(urgency: number): string {
  // CRM semantic color tokens with opacity — auto-switch with theme
  if (urgency >= 3) return 'bg-crm-danger/20 text-crm-danger border border-crm-danger/40';
  if (urgency >= 2) return 'bg-crm-warning/20 text-crm-warning border border-crm-warning/40';
  if (urgency >= 1) return 'bg-crm-success/20 text-crm-success border border-crm-success/40';
  return 'bg-gray-500/20 text-gray-400 border border-gray-500/40';
}

// ==================== IMPORTANCE ====================
export function getImportanceLabel(importance: number): string {
  // Consistent with the customer form's 1-5 scale
  if (importance >= 5) return 'حیاتی';
  if (importance >= 4) return 'بسیار مهم';
  if (importance >= 3) return 'مهم';
  if (importance >= 2) return 'عادی';
  if (importance >= 1) return 'کم اهمیت';
  return 'کم اهمیت';
}

export function getImportanceColor(importance: number): string {
  // CRM color tokens
  if (importance >= 4) return 'text-crm-danger font-bold';
  if (importance >= 3) return 'text-crm-warning font-medium';
  if (importance >= 2) return 'text-crm-primary';
  return 'text-gray-400';
}

// ==================== FEATURE ICONS MAP ====================
export const FEATURE_LABELS: Record<string, string> = {
  hasParking: 'پارکینگ',
  hasElevator: 'آسانسور',
  hasStorage: 'انباری',
  hasBalcony: 'بالکن',
  hasPhone: 'تلفن',
  hasCabinet: 'کابینت',
  hasFaucets: 'شیرآلات',
  hasCurtain: 'پرده',
  hasWallpaper: 'کاغذ دیواری',
  hasWallCloset: 'کمد دیواری',
  hasVideoIntercom: 'تصویری',
  hasBasement: 'زیرزمین',
  hasIranianToilet: 'توال ایرانی',
  hasWesternToilet: 'توال فرنگی',
  isRenovated: 'بازسازی شده',
};

// ==================== UNIFIED CRM BADGE FUNCTIONS ====================
// All badge/status→CSS mappings centralized here. No duplicates in components.

/** Rental file status → crm-badge class */
export function getRentalBadge(status: string): string {
  switch (status) {
    case 'AVAILABLE': return 'crm-badge-available';
    case 'RENTED_BY_US': return 'crm-badge-rented-by-us';
    case 'RENTED_BY_OTHERS': return 'crm-badge-rented-by-others';
    case 'RESERVED': return 'crm-badge-reserved';
    case 'NEGOTIATING': return 'crm-badge-negotiating';
    case 'UNDER_REVIEW': return 'crm-badge-warning';
    case 'AD_EXPIRED': return 'crm-badge-expired';
    case 'OWNER_WITHDRAWN': return 'crm-badge-urgent';
    case 'INACTIVE': return 'crm-badge-expired';
    case 'ARCHIVED': return 'crm-badge-expired';
    default: return 'crm-badge-internal';
  }
}

/** Sale file status → crm-badge class */
export function getSaleBadge(status: string): string {
  switch (status) {
    case 'AVAILABLE': return 'crm-badge-available';
    case 'SOLD_BY_US': return 'crm-badge-rented-by-us';
    case 'SOLD_BY_OTHERS': return 'crm-badge-rented-by-others';
    case 'RESERVED': return 'crm-badge-reserved';
    case 'NEGOTIATING': return 'crm-badge-negotiating';
    case 'UNDER_REVIEW': return 'crm-badge-warning';
    case 'OWNER_WITHDRAWN': return 'crm-badge-urgent';
    case 'INACTIVE': return 'crm-badge-expired';
    case 'ARCHIVED': return 'crm-badge-expired';
    default: return 'crm-badge-internal';
  }
}

/** Contract status → crm-badge class */
export function getContractBadge(status: string): string {
  switch (status) {
    case 'ACTIVE': return 'crm-badge-active';
    case 'NEAR_END': return 'crm-badge-warning';
    case 'EXPIRED': return 'crm-badge-urgent';
    case 'EXTENDED': return 'crm-badge-available';
    case 'NOT_EXTENDED': return 'crm-badge-urgent';
    case 'DEFINITE_EVACUATION': return 'crm-badge-urgent';
    case 'TERMINATED': return 'crm-badge-urgent';
    case 'ARCHIVED': return 'crm-badge-expired';
    default: return 'crm-badge-negotiating';
  }
}

/** Requirement status → crm-badge class */
export function getRequirementBadge(status: string): string {
  switch (status) {
    case 'NEW': return 'crm-badge-active';
    case 'UNREVIEWED': return 'crm-badge-negotiating';
    case 'UNDER_REVIEW': return 'crm-badge-warning';
    case 'MATCH_FOUND': return 'crm-badge-available';
    case 'NO_MATCH': return 'crm-badge-expired';
    case 'OPTION_PROPOSED': return 'crm-badge-active';
    case 'CUSTOMER_CONTACTED': return 'crm-badge-negotiating';
    case 'VISIT_ARRANGED': return 'crm-badge-negotiating';
    case 'AWAITING_DECISION': return 'crm-badge-warning';
    case 'DEAL_DONE': return 'crm-badge-available';
    case 'CANCELLED': return 'crm-badge-urgent';
    case 'DEADLINE_EXPIRED': return 'crm-badge-urgent';
    case 'ARCHIVED': return 'crm-badge-expired';
    default: return 'crm-badge-internal';
  }
}

/** Match score → crm-badge class */
export function getMatchBadge(score: number): string {
  if (score >= 80) return 'crm-match-high';
  if (score >= 60) return 'crm-match-medium';
  if (score >= 40) return 'crm-match-low';
  return 'crm-match-poor';
}

/** Urgency (number 1-5) → crm-badge class */
export function getUrgencyBadge(urgency: number): string {
  if (urgency >= 4) return 'crm-badge-urgent';
  if (urgency >= 3) return 'crm-badge-warning';
  if (urgency >= 2) return 'crm-badge-negotiating';
  return 'crm-badge-active';
}

/** Remaining days → text color class */
export function getRemainingColor(days: number): string {
  if (days < 0) return 'text-crm-danger font-bold';
  if (days < 30) return 'text-crm-danger';
  if (days < 90) return 'text-crm-warning';
  return 'text-crm-success';
}

/** Customer source → crm-badge class */
export function getSourceBadge(source: string): string {
  if (source === 'DIVAR') return 'crm-badge-divar';
  if (source === 'IN_PERSON') return 'crm-badge-internal';
  if (source === 'CUSTOMER_REFERRAL') return 'crm-badge-available';
  if (source === 'COLLEAGUE_REFERRAL') return 'crm-badge-available';
  return 'crm-badge-internal';
}

// ==================== ROLE-BASED ACCESS ====================
export function canCreate(role: string | undefined): boolean {
  if (!role) return false;
  return ['ADMIN', 'MANAGER', 'CONSULTANT'].includes(role);
}

export function canEdit(role: string | undefined): boolean {
  if (!role) return false;
  return ['ADMIN', 'MANAGER', 'CONSULTANT'].includes(role);
}

export function canDelete(role: string | undefined): boolean {
  if (!role) return false;
  return ['ADMIN', 'MANAGER'].includes(role);
}

export function canManageUsers(role: string | undefined): boolean {
  if (!role) return false;
  return role === 'ADMIN';
}

export function canManageSettings(role: string | undefined): boolean {
  if (!role) return false;
  return ['ADMIN', 'MANAGER'].includes(role);
}

export function canViewAuditLogs(role: string | undefined): boolean {
  if (!role) return false;
  return ['ADMIN', 'MANAGER'].includes(role);
}

export function canArchive(role: string | undefined): boolean {
  if (!role) return false;
  return ['ADMIN', 'MANAGER'].includes(role);
}

export function canExport(role: string | undefined): boolean {
  if (!role) return false;
  return ['ADMIN', 'MANAGER', 'CONSULTANT'].includes(role);
}

export function isViewerOnly(role: string | undefined): boolean {
  if (!role) return false;
  return role === 'VIEWER';
}
