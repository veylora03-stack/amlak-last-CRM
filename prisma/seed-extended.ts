import { PrismaClient, UserRole, CustomerSource, CustomerRoleType, PropertyType, PropertyDirection, OccupancyStatus, RentalTransferType, RentalFileStatus, SaleFileStatus, DeedType, RequirementType, RequirementStatus } from '@prisma/client';

const prisma = new PrismaClient();

// ─── Helper Utilities ───
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function randChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randBool(prob = 0.5): boolean {
  return Math.random() < prob;
}
function randSubset<T>(arr: T[], minCount: number, maxCount: number): T[] {
  const count = randInt(minCount, Math.min(maxCount, arr.length));
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

// ─── Region & Neighborhood Data ───
interface RegionDef {
  name: string;
  neighborhoods: { name: string; subNeighborhood?: string }[];
  priceMultiplier: number; // 1.0 = average, higher = more expensive
}

const REGION_DEFS: RegionDef[] = [
  { name: 'ولیعصر', neighborhoods: [{ name: 'چهارباغ بالا' }, { name: 'میدان نقش جهان' }, { name: 'خیابان ولیعصر' }], priceMultiplier: 1.3 },
  { name: 'منظریه', neighborhoods: [{ name: 'منظریه شمالی' }, { name: 'منظریه جنوبی' }, { name: 'کوهستان' }], priceMultiplier: 1.2 },
  { name: 'آبرسان', neighborhoods: [{ name: 'آبرسان اول' }, { name: 'آبرسان دوم' }, { name: 'آبرسان سوم' }], priceMultiplier: 1.1 },
  { name: 'خمینی‌شهر', neighborhoods: [{ name: 'خمینی‌شهر مرکزی' }, { name: 'فاز ۱ خمینی‌شهر' }, { name: 'فاز ۲ خمینی‌شهر' }], priceMultiplier: 0.7 },
  { name: 'جی', neighborhoods: [{ name: 'جی جدید' }, { name: 'جی قدیم' }], priceMultiplier: 0.85 },
  { name: 'دروازه شیراز', neighborhoods: [{ name: 'دروازه شیراز شمالی' }, { name: 'دروازه شیراز جنوبی' }, { name: 'پل خواجو' }], priceMultiplier: 1.0 },
  { name: 'توحید', neighborhoods: [{ name: 'میدان توحید' }, { name: 'خیابان توحید' }, { name: 'امام حسین' }], priceMultiplier: 0.95 },
  { name: 'چهارباغ', neighborhoods: [{ name: 'چهارباغ عباسی' }, { name: 'چهارباغ پایین' }, { name: 'سی‌وسه‌پل' }], priceMultiplier: 1.15 },
  { name: 'آمادگاه', neighborhoods: [{ name: 'آمادگاه اول' }, { name: 'آمادگاه دوم' }], priceMultiplier: 0.9 },
  { name: 'میدان امام حسین', neighborhoods: [{ name: 'امام حسین شمالی' }, { name: 'امام حسین جنوبی' }, { name: 'هفت خوان' }], priceMultiplier: 0.95 },
  { name: 'شیخ صدوق', neighborhoods: [{ name: 'شیخ صدوق غربی' }, { name: 'شیخ صدوق شرقی' }], priceMultiplier: 0.8 },
  { name: 'هشت بهشت', neighborhoods: [{ name: 'هشت بهشت شمالی' }, { name: 'هشت بهشت جنوبی' }, { name: 'نواب' }], priceMultiplier: 1.05 },
  { name: 'کوهپایه', neighborhoods: [{ name: 'کوهپایه مرکزی' }, { name: 'کوهپایه جدید' }], priceMultiplier: 0.6 },
  { name: 'زارچ', neighborhoods: [{ name: 'زارچ قدیم' }, { name: 'زارچ جدید' }], priceMultiplier: 0.65 },
  { name: 'خوراسگان', neighborhoods: [{ name: 'خوراسگان شرقی' }, { name: 'خوراسگان غربی' }, { name: 'بلوار استقلال' }], priceMultiplier: 1.0 },
  { name: 'فلاورجان', neighborhoods: [{ name: 'فلاورجان مرکزی' }, { name: 'اشترجان' }], priceMultiplier: 0.55 },
  { name: 'مبارکه', neighborhoods: [{ name: 'مبارکه مرکزی' }, { name: 'مبارکه صنعتی' }], priceMultiplier: 0.5 },
  { name: 'شاهین‌شهر', neighborhoods: [{ name: 'شاهین‌شهر فاز ۱' }, { name: 'شاهین‌شهر فاز ۲' }, { name: 'شاهین‌شهر فاز ۳' }], priceMultiplier: 0.6 },
  { name: 'نجف‌آباد', neighborhoods: [{ name: 'نجف‌آباد مرکزی' }, { name: 'گلدشت نجف‌آباد' }, { name: 'بلوار امام خمینی' }], priceMultiplier: 0.55 },
  { name: 'گلپایگان', neighborhoods: [{ name: 'گلپایگان مرکزی' }, { name: 'گلپایگان جدید' }], priceMultiplier: 0.45 },
];

// ─── Persian Name Data ───
const FIRST_NAMES_MALE = [
  'محمد', 'علی', 'حسین', 'رضا', 'مهدی', 'احمد', 'امیر', 'سعید', 'مجید', 'کامران',
  'بهروز', 'داود', 'فرهاد', 'غلام', 'حبیب', 'جavad', 'نصرت', 'پرویز', 'منصور', 'اکبر',
  'جواد', 'حمید', 'ابراهیم', 'یوسف', 'مصطفی', 'حسن', 'کاظم', 'سلمان', 'عسکر', 'طاهر',
];
const FIRST_NAMES_FEMALE = [
  'فاطمه', 'زهرا', 'مریم', 'سارا', 'نرگس', 'لیلا', 'شیما', 'پریسا', 'ندا', 'مینا',
  'آزاده', 'شهلا', 'فرزانه', 'زینب', 'خدیجه', 'عاطفه', 'بتول', 'سکینه', 'ندا', 'هما',
];
const LAST_NAMES = [
  'محمدی', 'حسینی', 'رضایی', 'علیزاده', 'کریمی', 'موحد', 'نجفی', 'عباسی', 'صادقی', 'فرهادی',
  'کمالی', 'احمدی', 'هاشمی', 'باقری', 'موسوی', 'جعفری', 'تقوی', 'نوری', 'رستمی', 'شریفی',
  'خدایی', 'رحیمی', 'یوسفی', 'امیری', 'قاسمی', 'شاهی', 'مرادی', 'فلاحی', 'داودی', 'عباسی',
  'سپهری', 'بهرامی', 'کاشانی', 'اصفهانی', 'مختاری', 'خوشنام', 'پورمنصوری', 'طاهری', 'زمانی', 'قنبری',
];
const STREETS = [
  'خیابان ولیعصر', 'خیابان چهارباغ', 'خیابان هشت بهشت', 'خیابان توحید', 'خیابان شیخ صدوق',
  'بلوار آمادگاه', 'خیابان جی', 'خیابان دروازه شیراز', 'بلوار استقلال', 'خیابان سی‌وسه‌پل',
  'خیابان خمینی‌شهر', 'بلوار کشاورز', 'خیابان شهید بهشتی', 'خیابان شهید مطهری', 'کوچه بهار',
  'خیابان امام حسین', 'کوچه گلستان', 'کوچه آزادی', 'خیابان نواب', 'بلوار سلامت',
  'خیابان شهید چمران', 'کوچه سروش', 'خیابان فیض', 'کوچه مهر', 'بلوار نور',
];

// ─── Property Type Definitions ───
const PROPERTY_TYPES_RENTAL: PropertyType[] = [
  PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT,
  PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT,
  PropertyType.VILLA, PropertyType.GARDEN_APARTMENT,
  PropertyType.STUDIO, PropertyType.DUPLEX,
  PropertyType.SHOP, PropertyType.OFFICE, PropertyType.COMMERCIAL,
  PropertyType.LAND, PropertyType.GARDEN,
  PropertyType.YARD_HOUSE, PropertyType.PENTHOUSE_APARTMENT, PropertyType.FULL_FLOOR,
];

const PROPERTY_TYPES_SALE: PropertyType[] = [
  PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT,
  PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT,
  PropertyType.VILLA, PropertyType.VILLA,
  PropertyType.LAND, PropertyType.RESIDENTIAL_LAND, PropertyType.AGRICULTURAL_LAND,
  PropertyType.SHOP, PropertyType.COMMERCIAL, PropertyType.OFFICE,
  PropertyType.GARDEN, PropertyType.YARD_HOUSE,
  PropertyType.GARDEN_APARTMENT, PropertyType.DUPLEX, PropertyType.PENTHOUSE_APARTMENT,
];

const DIRECTIONS: PropertyDirection[] = [
  PropertyDirection.NORTH, PropertyDirection.SOUTH, PropertyDirection.EAST,
  PropertyDirection.WEST, PropertyDirection.NORTH_SOUTH, PropertyDirection.CORNER,
  PropertyDirection.MULTI_DIRECTION,
];

const HEATING_TYPES = ['پکیج', 'پکیج', 'پکیج', 'رادیاتور', 'بخاری', 'کف‌پوش'];
const COOLING_TYPES = ['اسپلیت', 'اسپلیت', 'کولر آبی', 'کولر گازی', 'چیلر', 'کولر آبی و اسپلیت'];
const BATHROOM_TYPES = ['فرنگی', 'فرنگی', 'فرنگی و ایرانی', 'ایرانی'];
const FLOOR_TYPES = ['سرامیک', 'سرامیک', 'پارکت', 'موکت', 'سنگ', 'سرامیک چوبی'];
const BUILDING_FACADES = ['سنگ', 'سنگ', 'آجر', 'شیشه‌ای', 'سیمان', 'ترکیبی'];
const KITCHEN_TYPES = ['مدرن', 'مدرن', 'کلاسیک', 'نیمه‌مدرن'];
const OCCUPANCY_STATUSES: OccupancyStatus[] = [OccupancyStatus.EMPTY, OccupancyStatus.OWNER_OCCUPIED, OccupancyStatus.TENANT_OCCUPIED, OccupancyStatus.UNKNOWN];
const DEED_TYPES: DeedType[] = [DeedType.SINGLE_PAGE_UNIQUE, DeedType.SINGLE_PAGE_NO_UNIQUE, DeedType.BOOKLET, DeedType.SALE_CONTRACT, DeedType.SIX_DANG, DeedType.POWER_OF_ATTORNEY, DeedType.PROMISSORY, DeedType.JOINT];
const RENTAL_FILE_STATUSES: RentalFileStatus[] = [RentalFileStatus.AVAILABLE, RentalFileStatus.AVAILABLE, RentalFileStatus.AVAILABLE, RentalFileStatus.AVAILABLE, RentalFileStatus.AVAILABLE, RentalFileStatus.AVAILABLE, RentalFileStatus.UNDER_REVIEW, RentalFileStatus.NEGOTIATING, RentalFileStatus.RENTED_BY_US, RentalFileStatus.RENTED_BY_OTHERS, RentalFileStatus.RESERVED];
const SALE_FILE_STATUSES: SaleFileStatus[] = [SaleFileStatus.AVAILABLE, SaleFileStatus.AVAILABLE, SaleFileStatus.AVAILABLE, SaleFileStatus.AVAILABLE, SaleFileStatus.AVAILABLE, SaleFileStatus.AVAILABLE, SaleFileStatus.UNDER_REVIEW, SaleFileStatus.NEGOTIATING, SaleFileStatus.SOLD_BY_US, SaleFileStatus.RESERVED];
const REQUIREMENT_STATUSES: RequirementStatus[] = [RequirementStatus.NEW, RequirementStatus.UNREVIEWED, RequirementStatus.UNDER_REVIEW, RequirementStatus.MATCH_FOUND, RequirementStatus.OPTION_PROPOSED, RequirementStatus.CUSTOMER_CONTACTED, RequirementStatus.VISIT_ARRANGED, RequirementStatus.AWAITING_DECISION, RequirementStatus.DEAL_DONE];

const AMENITIES = ['پارکینگ', 'آسانسور', 'انباری', 'بالکن', 'پکیج', 'اسپلیت', 'کولر آبی', 'کابینت', 'سرامیک', 'پارکت', 'پاساژ', 'درب ریموت', 'اینترکام تصویری', 'کمد دیواری', 'پوشش دوربین', 'استخر', 'سونا', 'جکوزی', 'باربیکیو', 'باغچه'];

// ─── Property Generation Config ───
interface PropertyConfig {
  type: PropertyType;
  listingType: 'rental' | 'sale';
  minArea: number;
  maxArea: number;
  hasLandArea: boolean;
  minBedrooms: number;
  maxBedrooms: number;
  minFloors: number;
  maxFloors: number;
  hasBasementProb: number;
  hasParkingProb: number;
  hasElevatorProb: number;
  hasStorageProb: number;
  hasBalconyProb: number;
}

function getConfigForType(type: PropertyType, listingType: 'rental' | 'sale'): PropertyConfig {
  const base: PropertyConfig = {
    type, listingType,
    minArea: 50, maxArea: 200,
    hasLandArea: false,
    minBedrooms: 1, maxBedrooms: 3,
    minFloors: 1, maxFloors: 6,
    hasBasementProb: 0.15,
    hasParkingProb: 0.6,
    hasElevatorProb: 0.6,
    hasStorageProb: 0.6,
    hasBalconyProb: 0.5,
  };

  switch (type) {
    case PropertyType.APARTMENT:
      return { ...base, minArea: 60, maxArea: 200, minBedrooms: 1, maxBedrooms: 4, hasElevatorProb: 0.7, hasParkingProb: 0.5 };
    case PropertyType.STUDIO:
      return { ...base, minArea: 35, maxArea: 70, minBedrooms: 0, maxBedrooms: 1, hasParkingProb: 0.2, hasElevatorProb: 0.5, hasBalconyProb: 0.3 };
    case PropertyType.DUPLEX:
      return { ...base, minArea: 150, maxArea: 300, minBedrooms: 3, maxBedrooms: 5, hasParkingProb: 0.8, hasElevatorProb: 0.4, hasBasementProb: 0.3 };
    case PropertyType.PENTHOUSE_APARTMENT:
      return { ...base, minArea: 140, maxArea: 280, minBedrooms: 3, maxBedrooms: 5, hasParkingProb: 0.9, hasElevatorProb: 1.0, hasBalconyProb: 0.9 };
    case PropertyType.GARDEN_APARTMENT:
      return { ...base, minArea: 100, maxArea: 220, minBedrooms: 2, maxBedrooms: 4, hasParkingProb: 0.7, hasElevatorProb: 0.5, hasBalconyProb: 0.7 };
    case PropertyType.FULL_FLOOR:
      return { ...base, minArea: 120, maxArea: 250, minBedrooms: 2, maxBedrooms: 4, hasParkingProb: 0.5, hasElevatorProb: 0.6 };
    case PropertyType.VILLA:
      return { ...base, minArea: 200, maxArea: 500, hasLandArea: true, minBedrooms: 3, maxBedrooms: 5, minFloors: 1, maxFloors: 3, hasParkingProb: 0.9, hasElevatorProb: 0.2, hasBasementProb: 0.4, hasBalconyProb: 0.6 };
    case PropertyType.YARD_HOUSE:
      return { ...base, minArea: 120, maxArea: 350, hasLandArea: true, minBedrooms: 2, maxBedrooms: 4, minFloors: 1, maxFloors: 2, hasParkingProb: 0.7, hasElevatorProb: 0.05, hasBasementProb: 0.3 };
    case PropertyType.SHOP:
      return { ...base, minArea: 30, maxArea: 150, minBedrooms: 0, maxBedrooms: 0, hasParkingProb: 0.3, hasElevatorProb: 0.2, hasStorageProb: 0.4, hasBalconyProb: 0.05 };
    case PropertyType.COMMERCIAL:
      return { ...base, minArea: 50, maxArea: 300, minBedrooms: 0, maxBedrooms: 0, hasParkingProb: 0.4, hasElevatorProb: 0.3, hasStorageProb: 0.5, hasBalconyProb: 0.1 };
    case PropertyType.OFFICE:
      return { ...base, minArea: 50, maxArea: 200, minBedrooms: 0, maxBedrooms: 1, hasParkingProb: 0.5, hasElevatorProb: 0.7, hasStorageProb: 0.4, hasBalconyProb: 0.2 };
    case PropertyType.LAND:
      return { ...base, minArea: 100, maxArea: 1000, hasLandArea: true, minBedrooms: 0, maxBedrooms: 0, hasParkingProb: 0.0, hasElevatorProb: 0.0, hasStorageProb: 0.0, hasBalconyProb: 0.0 };
    case PropertyType.RESIDENTIAL_LAND:
      return { ...base, minArea: 150, maxArea: 800, hasLandArea: true, minBedrooms: 0, maxBedrooms: 0, hasParkingProb: 0.0, hasElevatorProb: 0.0, hasStorageProb: 0.0, hasBalconyProb: 0.0 };
    case PropertyType.AGRICULTURAL_LAND:
      return { ...base, minArea: 500, maxArea: 5000, hasLandArea: true, minBedrooms: 0, maxBedrooms: 0, hasParkingProb: 0.0, hasElevatorProb: 0.0, hasStorageProb: 0.0, hasBalconyProb: 0.0 };
    case PropertyType.GARDEN:
      return { ...base, minArea: 200, maxArea: 2000, hasLandArea: true, minBedrooms: 1, maxBedrooms: 3, minFloors: 1, maxFloors: 2, hasParkingProb: 0.5, hasElevatorProb: 0.0, hasBasementProb: 0.2, hasBalconyProb: 0.3 };
    default:
      return base;
  }
}

// ─── Title Generation ───
function generatePropertyTitle(type: PropertyType, listingType: 'rental' | 'sale', bedrooms: number, area: number, regionName: string): string {
  const listLabel = listingType === 'rental' ? 'اجاره' : 'فروش';
  const typeLabel = getTypeLabel(type);
  const bedLabel = bedrooms > 0 ? ` ${bedrooms === 1 ? 'یک‌خوابه' : bedrooms === 2 ? 'دوخوابه' : bedrooms === 3 ? 'سه‌خوابه' : bedrooms === 4 ? 'چهارخوابه' : 'پنج‌خوابه'}` : '';
  return `${listLabel} ${typeLabel} ${regionName}${bedLabel}`;
}

function getTypeLabel(type: PropertyType): string {
  const map: Record<string, string> = {
    [PropertyType.APARTMENT]: 'آپارتمان',
    [PropertyType.VILLA]: 'ویلایی',
    [PropertyType.YARD_HOUSE]: 'خانه حیاط‌دار',
    [PropertyType.SHOP]: 'مغازه',
    [PropertyType.COMMERCIAL]: 'تجاری',
    [PropertyType.OFFICE]: 'دفتر کار',
    [PropertyType.LAND]: 'زمین',
    [PropertyType.GARDEN]: 'باغ',
    [PropertyType.STUDIO]: 'استودیو',
    [PropertyType.DUPLEX]: 'دوبلکس',
    [PropertyType.PENTHOUSE_APARTMENT]: 'پنت‌هاوس',
    [PropertyType.GARDEN_APARTMENT]: 'آپارتمان باغچه‌دار',
    [PropertyType.FULL_FLOOR]: 'طبقه کامل',
    [PropertyType.RESIDENTIAL_LAND]: 'زمین مسکونی',
    [PropertyType.AGRICULTURAL_LAND]: 'زمین کشاورزی',
    [PropertyType.HALF_FLOOR]: 'نیم‌طبقه',
    [PropertyType.OLD_HOUSE]: 'خانه قدیمی',
    [PropertyType.PENTHOUSE]: 'پنت‌هاوس',
    [PropertyType.SUITE]: 'سوئیت',
    [PropertyType.STOREFRONT]: 'مغازه',
    [PropertyType.WAREHOUSE]: 'انبار',
    [PropertyType.COWORKING]: 'فضای کار اشتراکی',
    [PropertyType.CLINIC]: 'کلینیک',
  };
  return map[type] || 'ملک';
}

// ─── Address Generation ───
function generateAddress(regionName: string, neighborhoodName: string): string {
  const street = randChoice(STREETS);
  const alley = randInt(1, 30);
  const building = randInt(1, 120);
  const patterns = [
    `اصفهان، ${regionName}، ${neighborhoodName}، ${street}، کوچه ${alley}، پلاک ${building}`,
    `اصفهان، ${regionName}، ${street}، فرعی ${alley}،_building ${building}`,
    `${regionName}، ${neighborhoodName}، ${street}، پلاک ${building}`,
    `اصفهان، خیابان ${regionName}، ${street}، کوچه ${alley}`,
  ];
  return randChoice(patterns);
}

// ─── Description Generation ───
function generateDescription(type: PropertyType, listingType: 'rental' | 'sale', bedrooms: number, area: number, regionName: string, features: string[]): string {
  const listLabel = listingType === 'rental' ? 'اجاره' : 'فروش';
  const typeLabel = getTypeLabel(type);
  const bedStr = bedrooms > 0 ? `${bedrooms} خوابه` : '';
  const featureStr = features.length > 0 ? `دارای ${features.slice(0, 4).join('، ')}` : '';

  const descriptions = [
    `${listLabel} ${typeLabel} ${bedStr} در ${regionName} اصفهان با متراژ ${area} متر. ${featureStr}. موقعیت عالی و دسترسی آسان.`,
    `${typeLabel} ${bedStr} ${area} متری در منطقه ${regionName}. ${featureStr}. سند تک‌برگ و وضعیت عالی.`,
    `فرصت استثنایی ${listLabel} ${typeLabel} ${bedStr || ''} در ${regionName}. متراژ ${area} متر. ${featureStr}.`,
    `${typeLabel} ${area} متری در ${regionName} اصفهان. ${featureStr}. مناسب سکونت و سرمایه‌گذاری.`,
  ];
  return randChoice(descriptions);
}

// ─── Price Calculation ───
function calculateRentalPrices(area: number, priceMultiplier: number, isFullMortgage: boolean): { mortgageAmount: bigint; rentAmount: bigint } {
  const baseMortgagePerSqm = 3000000; // 3 million toman per sqm base
  const baseRentPerSqm = 150000; // 150k toman per sqm base

  const mortgage = BigInt(Math.round(area * baseMortgagePerSqm * priceMultiplier * (0.8 + Math.random() * 0.4)));
  const rent = isFullMortgage ? 0n : BigInt(Math.round(area * baseRentPerSqm * priceMultiplier * (0.8 + Math.random() * 0.4)));

  // Round to nearest 10 million
  const roundedMortgage = (mortgage / 10000000n) * 10000000n;
  const roundedRent = rent === 0n ? 0n : (rent / 1000000n) * 1000000n;

  return { mortgageAmount: roundedMortgage, rentAmount: roundedRent };
}

function calculateSalePrices(area: number, priceMultiplier: number): { totalPrice: bigint; pricePerSqm: bigint } {
  const basePricePerSqm = 30000000; // 30 million toman per sqm base
  const pricePerSqm = BigInt(Math.round(basePricePerSqm * priceMultiplier * (0.7 + Math.random() * 0.6)));
  const totalPrice = pricePerSqm * BigInt(area);

  // Round total to nearest 100 million
  const roundedTotal = (totalPrice / 100000000n) * 100000000n;

  return { totalPrice: roundedTotal, pricePerSqm };
}

// ─── Main Seed Function ───
async function main() {
  console.log('🔄 Starting extended seed script...');

  // Step 1: Delete existing property matches and property data before re-seeding
  console.log('🗑️ Cleaning existing property and requirement data...');
  // Must delete in correct order to respect foreign key constraints
  await prisma.propertyMatch.deleteMany();
  await prisma.requirementAmenity.deleteMany();
  await prisma.requirementNeighborhood.deleteMany();
  await prisma.requirementRegion.deleteMany();
  await prisma.followUp.deleteMany({ where: { propertyId: { not: undefined } } });
  await prisma.rentalContract.deleteMany();
  await prisma.customerRequirement.deleteMany();
  await prisma.propertyStatusHistory.deleteMany();
  await prisma.rentalInfo.deleteMany();
  await prisma.saleInfo.deleteMany();
  await prisma.attachment.deleteMany({ where: { propertyId: { not: undefined } } });
  await prisma.property.deleteMany();

  // Step 2: Find or create users
  console.log('👤 Finding or creating users...');
  let admin = await prisma.user.findFirst({ where: { email: 'admin@crm.ir' } });
  if (!admin) {
    const { hash } = await import('bcryptjs');
    admin = await prisma.user.create({ data: { email: 'admin@crm.ir', password: await hash('admin123', 12), name: 'مدیر سیستم', role: UserRole.ADMIN } });
  }
  let manager = await prisma.user.findFirst({ where: { email: 'manager@crm.ir' } });
  if (!manager) {
    const { hash } = await import('bcryptjs');
    manager = await prisma.user.create({ data: { email: 'manager@crm.ir', password: await hash('manager123', 12), name: 'احمد رضایی', role: UserRole.MANAGER } });
  }
  let consultant1 = await prisma.user.findFirst({ where: { email: 'consultant1@crm.ir' } });
  if (!consultant1) {
    const { hash } = await import('bcryptjs');
    consultant1 = await prisma.user.create({ data: { email: 'consultant1@crm.ir', password: await hash('cons123', 12), name: 'فاطمه محمدی', role: UserRole.CONSULTANT } });
  }
  let consultant2 = await prisma.user.findFirst({ where: { email: 'consultant2@crm.ir' } });
  if (!consultant2) {
    const { hash } = await import('bcryptjs');
    consultant2 = await prisma.user.create({ data: { email: 'consultant2@crm.ir', password: await hash('cons123', 12), name: 'رضا کریمی', role: UserRole.CONSULTANT } });
  }
  // Add more consultants
  const consultants = [consultant1, consultant2];
  let consultant3 = await prisma.user.findFirst({ where: { email: 'consultant3@crm.ir' } });
  if (!consultant3) {
    const { hash } = await import('bcryptjs');
    consultant3 = await prisma.user.create({ data: { email: 'consultant3@crm.ir', password: await hash('cons123', 12), name: 'علی حسینی', role: UserRole.CONSULTANT } });
  }
  consultants.push(consultant3);

  let consultant4 = await prisma.user.findFirst({ where: { email: 'consultant4@crm.ir' } });
  if (!consultant4) {
    const { hash } = await import('bcryptjs');
    consultant4 = await prisma.user.create({ data: { email: 'consultant4@crm.ir', password: await hash('cons123', 12), name: 'مریم باقری', role: UserRole.CONSULTANT } });
  }
  consultants.push(consultant4);

  // Step 3: Create or find regions and neighborhoods
  console.log('🏘️ Creating regions and neighborhoods...');
  const regionMap: Map<string, { id: string; name: string; priceMultiplier: number }> = new Map();
  const neighborhoodMap: Map<string, { id: string; name: string; regionId: string }> = new Map();

  for (const rDef of REGION_DEFS) {
    let region = await prisma.region.findFirst({ where: { city: 'اصفهان', name: rDef.name } });
    if (!region) {
      region = await prisma.region.create({ data: { city: 'اصفهان', name: rDef.name, sortOrder: REGION_DEFS.indexOf(rDef) + 1 } });
    }
    regionMap.set(rDef.name, { id: region.id, name: rDef.name, priceMultiplier: rDef.priceMultiplier });

    for (const nDef of rDef.neighborhoods) {
      let nh = await prisma.neighborhood.findFirst({ where: { regionId: region.id, name: nDef.name } });
      if (!nh) {
        nh = await prisma.neighborhood.create({ data: { regionId: region.id, name: nDef.name, subNeighborhood: nDef.subNeighborhood, sortOrder: rDef.neighborhoods.indexOf(nDef) + 1 } });
      }
      neighborhoodMap.set(`${rDef.name}:${nDef.name}`, { id: nh.id, name: nDef.name, regionId: region.id });
    }
  }

  // Step 4: Create or find customers
  console.log('👥 Creating customers...');
  const existingCustomers = await prisma.customer.findMany();
  const customerIds: string[] = existingCustomers.map(c => c.id);

  // Create landlord customers (20)
  const landlordCustomers: { id: string; fullName: string }[] = [];
  for (let i = 0; i < 20; i++) {
    const isMale = randBool();
    const firstName = isMale ? randChoice(FIRST_NAMES_MALE) : randChoice(FIRST_NAMES_FEMALE);
    const lastName = randChoice(LAST_NAMES);
    const fullName = `${firstName} ${lastName}`;
    const code = `C-EXT-L${String(i + 1).padStart(3, '0')}`;
    const regionArr = Array.from(regionMap.values());
    const region = randChoice(regionArr);

    const existing = await prisma.customer.findFirst({ where: { code } });
    if (existing) {
      landlordCustomers.push({ id: existing.id, fullName: existing.fullName });
      continue;
    }

    const customer = await prisma.customer.create({
      data: {
        code,
        firstName,
        lastName,
        fullName,
        phonePrimary: `0913${randInt(1000000, 9999999)}`,
        phoneSecondary: randBool(0.3) ? `0913${randInt(1000000, 9999999)}` : undefined,
        description: `موجر ${getTypeLabel(randChoice([PropertyType.APARTMENT, PropertyType.VILLA, PropertyType.SHOP]))}`,
        importance: randInt(1, 5),
        createdById: randChoice(consultants).id,
        regionId: region.id,
        address: `اصفهان، ${region.name}`,
        roles: { create: [{ role: CustomerRoleType.LANDLORD }] },
        tags: { create: [{ tag: 'موجر' }] },
        source: { create: { source: randChoice([CustomerSource.DIRECT_CALL, CustomerSource.IN_PERSON, CustomerSource.CUSTOMER_REFERRAL]) } },
      }
    });
    landlordCustomers.push({ id: customer.id, fullName: customer.fullName });
  }

  // Create seller customers (10)
  const sellerCustomers: { id: string; fullName: string }[] = [];
  for (let i = 0; i < 10; i++) {
    const isMale = randBool();
    const firstName = isMale ? randChoice(FIRST_NAMES_MALE) : randChoice(FIRST_NAMES_FEMALE);
    const lastName = randChoice(LAST_NAMES);
    const fullName = `${firstName} ${lastName}`;
    const code = `C-EXT-S${String(i + 1).padStart(3, '0')}`;
    const regionArr = Array.from(regionMap.values());
    const region = randChoice(regionArr);

    const existing = await prisma.customer.findFirst({ where: { code } });
    if (existing) {
      sellerCustomers.push({ id: existing.id, fullName: existing.fullName });
      continue;
    }

    const customer = await prisma.customer.create({
      data: {
        code,
        firstName,
        lastName,
        fullName,
        phonePrimary: `0913${randInt(1000000, 9999999)}`,
        phoneSecondary: randBool(0.3) ? `0913${randInt(1000000, 9999999)}` : undefined,
        description: `فروشنده ملک`,
        importance: randInt(2, 5),
        createdById: randChoice(consultants).id,
        regionId: region.id,
        address: `اصفهان، ${region.name}`,
        roles: { create: [{ role: CustomerRoleType.SELLER }] },
        tags: { create: [{ tag: 'فروشنده' }] },
        source: { create: { source: randChoice([CustomerSource.DIRECT_CALL, CustomerSource.CUSTOMER_REFERRAL, CustomerSource.COLLEAGUE_REFERRAL]) } },
      }
    });
    sellerCustomers.push({ id: customer.id, fullName: customer.fullName });
  }

  // Create rent-requester customers (15)
  const rentRequesterCustomers: { id: string; fullName: string }[] = [];
  for (let i = 0; i < 15; i++) {
    const isMale = randBool();
    const firstName = isMale ? randChoice(FIRST_NAMES_MALE) : randChoice(FIRST_NAMES_FEMALE);
    const lastName = randChoice(LAST_NAMES);
    const fullName = `${firstName} ${lastName}`;
    const code = `C-EXT-R${String(i + 1).padStart(3, '0')}`;
    const regionArr = Array.from(regionMap.values());
    const region = randChoice(regionArr);

    const existing = await prisma.customer.findFirst({ where: { code } });
    if (existing) {
      rentRequesterCustomers.push({ id: existing.id, fullName: existing.fullName });
      continue;
    }

    const customer = await prisma.customer.create({
      data: {
        code,
        firstName,
        lastName,
        fullName,
        phonePrimary: `0913${randInt(1000000, 9999999)}`,
        description: `متقاضی اجاره`,
        importance: randInt(1, 5),
        createdById: randChoice(consultants).id,
        regionId: region.id,
        cooperationStatus: randChoice(['نیازمند پیگیری', 'در حال بررسی', 'مشتاق به همکاری']),
        roles: { create: [{ role: CustomerRoleType.RENT_REQUESTER }] },
        tags: { create: [{ tag: 'متقاضی اجاره' }] },
        source: { create: { source: randChoice([CustomerSource.DIRECT_CALL, CustomerSource.IN_PERSON, CustomerSource.DIVAR, CustomerSource.SOCIAL_MEDIA]) } },
      }
    });
    rentRequesterCustomers.push({ id: customer.id, fullName: customer.fullName });
  }

  // Create buy-requester customers (15)
  const buyRequesterCustomers: { id: string; fullName: string }[] = [];
  for (let i = 0; i < 15; i++) {
    const isMale = randBool();
    const firstName = isMale ? randChoice(FIRST_NAMES_MALE) : randChoice(FIRST_NAMES_FEMALE);
    const lastName = randChoice(LAST_NAMES);
    const fullName = `${firstName} ${lastName}`;
    const code = `C-EXT-B${String(i + 1).padStart(3, '0')}`;
    const regionArr = Array.from(regionMap.values());
    const region = randChoice(regionArr);

    const existing = await prisma.customer.findFirst({ where: { code } });
    if (existing) {
      buyRequesterCustomers.push({ id: existing.id, fullName: existing.fullName });
      continue;
    }

    const customer = await prisma.customer.create({
      data: {
        code,
        firstName,
        lastName,
        fullName,
        phonePrimary: `0913${randInt(1000000, 9999999)}`,
        description: `متقاضی خرید`,
        importance: randInt(2, 5),
        createdById: randChoice(consultants).id,
        regionId: region.id,
        cooperationStatus: randChoice(['نیازمند پیگیری', 'در حال بررسی', 'مشتاق به همکاری']),
        roles: { create: [{ role: CustomerRoleType.BUY_REQUESTER }] },
        tags: { create: [{ tag: 'متقاضی خرید' }] },
        source: { create: { source: randChoice([CustomerSource.DIRECT_CALL, CustomerSource.IN_PERSON, CustomerSource.WEBSITE, CustomerSource.CUSTOMER_REFERRAL]) } },
      }
    });
    buyRequesterCustomers.push({ id: customer.id, fullName: customer.fullName });
  }

  const allLandlordCustomers = [...landlordCustomers];
  const allSellerCustomers = [...sellerCustomers];

  console.log(`👥 Created/found customers: ${landlordCustomers.length} landlords, ${sellerCustomers.length} sellers, ${rentRequesterCustomers.length} rent-requesters, ${buyRequesterCustomers.length} buy-requesters`);

  // Step 5: Generate 300+ properties
  console.log('🏠 Generating 300+ properties...');
  const regionArr = Array.from(regionMap.values());
  const neighborhoodArr = Array.from(neighborhoodMap.values());

  let propertyCount = 0;
  let rentalCount = 0;
  let saleCount = 0;

  // Generate 180 rental properties
  for (let i = 0; i < 180; i++) {
    const type = randChoice(PROPERTY_TYPES_RENTAL);
    const config = getConfigForType(type, 'rental');
    const region = randChoice(regionArr);
    const regionNhs = neighborhoodArr.filter(n => n.regionId === region.id);
    const nh = regionNhs.length > 0 ? randChoice(regionNhs) : undefined;

    const area = randInt(config.minArea, config.maxArea);
    const bedrooms = randInt(config.minBedrooms, config.maxBedrooms);
    const totalFloors = randInt(config.minFloors, config.maxFloors);
    const floor = type === PropertyType.VILLA || type === PropertyType.GARDEN || type === PropertyType.LAND || type === PropertyType.YARD_HOUSE
      ? undefined
      : randInt(1, totalFloors);
    const yearBuilt = type === PropertyType.LAND || type === PropertyType.RESIDENTIAL_LAND || type === PropertyType.AGRICULTURAL_LAND
      ? undefined
      : randInt(1390, 1403);
    const landArea = config.hasLandArea ? Math.round(area * (1.2 + Math.random() * 1.5)) : undefined;
    const receptionArea = bedrooms > 0 ? randInt(Math.round(area * 0.15), Math.round(area * 0.3)) : undefined;

    const hasParking = randBool(config.hasParkingProb);
    const hasElevator = randBool(config.hasElevatorProb);
    const hasStorage = randBool(config.hasStorageProb);
    const hasBalcony = randBool(config.hasBalconyProb);
    const hasBasement = randBool(config.hasBasementProb);
    const hasCabinet = type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randBool(0.7) : false;
    const hasFaucets = hasCabinet ? randBool(0.8) : false;
    const hasWesternToilet = bedrooms > 0 ? randBool(0.85) : false;
    const hasIranianToilet = bedrooms > 0 ? randBool(0.4) : false;
    const hasWallCloset = bedrooms > 0 ? randBool(0.5) : false;
    const hasVideoIntercom = randBool(0.35);
    const hasCurtain = bedrooms > 0 ? randBool(0.3) : false;
    const hasWallpaper = bedrooms > 0 ? randBool(0.2) : false;
    const isRenovated = yearBuilt && yearBuilt < 1395 ? randBool(0.3) : false;

    const isFullMortgage = randBool(0.25);
    const { mortgageAmount, rentAmount } = calculateRentalPrices(area, region.priceMultiplier, isFullMortgage);

    const landlord = randChoice(allLandlordCustomers);
    const consultant = randChoice(consultants);

    const code = `RE-${String(i + 1).padStart(4, '0')}`;
    const title = generatePropertyTitle(type, 'rental', bedrooms, area, region.name);
    const address = generateAddress(region.name, nh?.name || '');
    const features: string[] = [];
    if (hasParking) features.push('پارکینگ');
    if (hasElevator) features.push('آسانسور');
    if (hasStorage) features.push('انباری');
    if (hasBalcony) features.push('بالکن');
    if (hasCabinet) features.push('کابینت');
    const description = generateDescription(type, 'rental', bedrooms, area, region.name, features);

    try {
      await prisma.property.create({
        data: {
          code,
          title,
          propertyType: type,
          listingType: 'rental',
          regionId: region.id,
          neighborhoodId: nh?.id,
          address,
          direction: randChoice(DIRECTIONS),
          yearBuilt,
          buildingFacade: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(BUILDING_FACADES) : undefined,
          buildingArea: area,
          landArea,
          receptionArea,
          bedrooms: bedrooms > 0 ? bedrooms : undefined,
          floor,
          totalFloors: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? totalFloors : undefined,
          hasBasement,
          occupancyStatus: randChoice(OCCUPANCY_STATUSES),
          hasParking,
          parkingCount: hasParking ? randInt(1, 2) : 0,
          hasElevator,
          hasStorage,
          storageArea: hasStorage ? randInt(3, 10) : undefined,
          hasBalcony,
          balconyArea: hasBalcony ? randInt(4, 15) : undefined,
          heatingType: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(HEATING_TYPES) : undefined,
          coolingType: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(COOLING_TYPES) : undefined,
          bathroomType: bedrooms > 0 ? randChoice(BATHROOM_TYPES) : undefined,
          hasIranianToilet,
          hasWesternToilet,
          kitchenType: hasCabinet ? randChoice(KITCHEN_TYPES) : undefined,
          hasCabinet,
          hasFaucets,
          floorType: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(FLOOR_TYPES) : undefined,
          hasCurtain,
          hasWallpaper,
          hasWallCloset,
          hasVideoIntercom,
          isRenovated,
          publicDescription: description,
          internalNotes: randBool(0.3) ? `ملک ${randChoice(['خوب', 'متوسط', 'نیاز به بازسازی'])}` : undefined,
          landlordId: landlord.id,
          consultantId: consultant.id,
          createdById: consultant.id,
          rentalInfo: {
            create: {
              transferType: isFullMortgage ? RentalTransferType.FULL_MORTGAGE : RentalTransferType.MORTGAGE_AND_RENT,
              mortgageAmount,
              rentAmount,
              convertible: isFullMortgage ? false : randBool(0.2),
              onlyFamily: randBool(0.15),
              singlesAllowed: randBool(0.25),
              petAllowed: randBool(0.05),
              fileStatus: randChoice(RENTAL_FILE_STATUSES),
            }
          }
        }
      });
      rentalCount++;
      propertyCount++;
    } catch (error) {
      console.error(`❌ Error creating rental property ${code}:`, error);
    }

    // Progress log every 50 properties
    if ((i + 1) % 50 === 0) {
      console.log(`  📊 Created ${i + 1}/180 rental properties...`);
    }
  }

  // Generate 150 sale properties
  for (let i = 0; i < 150; i++) {
    const type = randChoice(PROPERTY_TYPES_SALE);
    const config = getConfigForType(type, 'sale');
    const region = randChoice(regionArr);
    const regionNhs = neighborhoodArr.filter(n => n.regionId === region.id);
    const nh = regionNhs.length > 0 ? randChoice(regionNhs) : undefined;

    const area = randInt(config.minArea, config.maxArea);
    const bedrooms = randInt(config.minBedrooms, config.maxBedrooms);
    const totalFloors = randInt(config.minFloors, config.maxFloors);
    const floor = type === PropertyType.VILLA || type === PropertyType.GARDEN || type === PropertyType.LAND || type === PropertyType.YARD_HOUSE
      ? undefined
      : randInt(1, totalFloors);
    const yearBuilt = type === PropertyType.LAND || type === PropertyType.RESIDENTIAL_LAND || type === PropertyType.AGRICULTURAL_LAND
      ? undefined
      : randInt(1390, 1403);
    const landArea = config.hasLandArea ? Math.round(area * (1.2 + Math.random() * 1.5)) : undefined;
    const receptionArea = bedrooms > 0 ? randInt(Math.round(area * 0.15), Math.round(area * 0.3)) : undefined;

    const hasParking = randBool(config.hasParkingProb);
    const hasElevator = randBool(config.hasElevatorProb);
    const hasStorage = randBool(config.hasStorageProb);
    const hasBalcony = randBool(config.hasBalconyProb);
    const hasBasement = randBool(config.hasBasementProb);
    const hasCabinet = type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randBool(0.7) : false;
    const hasFaucets = hasCabinet ? randBool(0.8) : false;
    const hasWesternToilet = bedrooms > 0 ? randBool(0.85) : false;
    const hasIranianToilet = bedrooms > 0 ? randBool(0.4) : false;
    const hasWallCloset = bedrooms > 0 ? randBool(0.5) : false;
    const hasVideoIntercom = randBool(0.35);
    const hasCurtain = bedrooms > 0 ? randBool(0.3) : false;
    const hasWallpaper = bedrooms > 0 ? randBool(0.2) : false;
    const isRenovated = yearBuilt && yearBuilt < 1395 ? randBool(0.3) : false;

    const { totalPrice, pricePerSqm } = calculateSalePrices(area, region.priceMultiplier);
    const hasLoan = randBool(0.15);
    const loanAmount = hasLoan ? BigInt(Math.round(Number(totalPrice) * (0.1 + Math.random() * 0.2))) : undefined;

    const seller = randChoice(allSellerCustomers);
    const consultant = randChoice(consultants);

    const code = `SE-${String(i + 1).padStart(4, '0')}`;
    const title = generatePropertyTitle(type, 'sale', bedrooms, area, region.name);
    const address = generateAddress(region.name, nh?.name || '');
    const features: string[] = [];
    if (hasParking) features.push('پارکینگ');
    if (hasElevator) features.push('آسانسور');
    if (hasStorage) features.push('انباری');
    if (hasBalcony) features.push('بالکن');
    if (hasCabinet) features.push('کابینت');
    const description = generateDescription(type, 'sale', bedrooms, area, region.name, features);

    try {
      await prisma.property.create({
        data: {
          code,
          title,
          propertyType: type,
          listingType: 'sale',
          regionId: region.id,
          neighborhoodId: nh?.id,
          address,
          direction: randChoice(DIRECTIONS),
          yearBuilt,
          buildingFacade: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(BUILDING_FACADES) : undefined,
          buildingArea: area,
          landArea,
          receptionArea,
          bedrooms: bedrooms > 0 ? bedrooms : undefined,
          floor,
          totalFloors: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? totalFloors : undefined,
          hasBasement,
          occupancyStatus: randChoice(OCCUPANCY_STATUSES),
          hasParking,
          parkingCount: hasParking ? randInt(1, 3) : 0,
          hasElevator,
          hasStorage,
          storageArea: hasStorage ? randInt(3, 10) : undefined,
          hasBalcony,
          balconyArea: hasBalcony ? randInt(4, 15) : undefined,
          heatingType: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(HEATING_TYPES) : undefined,
          coolingType: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(COOLING_TYPES) : undefined,
          bathroomType: bedrooms > 0 ? randChoice(BATHROOM_TYPES) : undefined,
          hasIranianToilet,
          hasWesternToilet,
          kitchenType: hasCabinet ? randChoice(KITCHEN_TYPES) : undefined,
          hasCabinet,
          hasFaucets,
          floorType: type !== PropertyType.LAND && type !== PropertyType.RESIDENTIAL_LAND && type !== PropertyType.AGRICULTURAL_LAND ? randChoice(FLOOR_TYPES) : undefined,
          hasCurtain,
          hasWallpaper,
          hasWallCloset,
          hasVideoIntercom,
          isRenovated,
          publicDescription: description,
          internalNotes: randBool(0.3) ? `ملک ${randChoice(['خوب', 'متوسط', 'نیاز به بازسازی'])}` : undefined,
          landlordId: seller.id,
          consultantId: consultant.id,
          createdById: consultant.id,
          saleInfo: {
            create: {
              totalPrice,
              pricePerSqm,
              deedType: randChoice(DEED_TYPES),
              hasLoan,
              loanAmount,
              exchangeable: randBool(0.1),
              fileStatus: randChoice(SALE_FILE_STATUSES),
            }
          }
        }
      });
      saleCount++;
      propertyCount++;
    } catch (error) {
      console.error(`❌ Error creating sale property ${code}:`, error);
    }

    // Progress log every 50 properties
    if ((i + 1) % 50 === 0) {
      console.log(`  📊 Created ${i + 1}/150 sale properties...`);
    }
  }

  console.log(`✅ Total properties created: ${propertyCount} (${rentalCount} rental, ${saleCount} sale)`);

  // Step 6: Generate 40+ customer requirements
  console.log('📋 Generating 40+ customer requirements...');

  // 20 rent requirements
  for (let i = 0; i < 20; i++) {
    const customer = rentRequesterCustomers[i % rentRequesterCustomers.length];
    const type = randChoice([PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.VILLA, PropertyType.GARDEN_APARTMENT, PropertyType.DUPLEX, PropertyType.STUDIO]);
    const config = getConfigForType(type, 'rental');

    const preferredArea = randInt(config.minArea, config.maxArea);
    const areaTolerance = randInt(10, 30);
    const preferredBedrooms = randInt(config.minBedrooms, config.maxBedrooms);

    // Pick 1-3 preferred regions
    const preferredRegions = randSubset(regionArr, 1, 3);
    const preferredRegionIds = preferredRegions.map(r => r.id);
    const avgPriceMultiplier = preferredRegions.reduce((sum, r) => sum + r.priceMultiplier, 0) / preferredRegions.length;

    // Calculate budget based on preferred regions
    const baseMortgage = BigInt(Math.round(preferredArea * 3000000 * avgPriceMultiplier * (0.8 + Math.random() * 0.5)));
    const maxMortgage = (baseMortgage / 10000000n) * 10000000n;
    const baseRent = BigInt(Math.round(preferredArea * 150000 * avgPriceMultiplier * (0.8 + Math.random() * 0.5)));
    const maxRent = (baseRent / 1000000n) * 1000000n;

    // Pick neighborhoods for preferred regions
    const preferredNhIds: string[] = [];
    for (const region of preferredRegions) {
      const regionNhs = neighborhoodArr.filter(n => n.regionId === region.id);
      if (regionNhs.length > 0) {
        preferredNhIds.push(...randSubset(regionNhs, 1, regionNhs.length).map(n => n.id));
      }
    }

    const code = `REQ-RE-${String(i + 1).padStart(3, '0')}`;
    const consultant = randChoice(consultants);

    try {
      await prisma.customerRequirement.create({
        data: {
          code,
          customerId: customer.id,
          requirementType: RequirementType.RENT,
          propertyType: type,
          minArea: preferredArea - areaTolerance,
          maxArea: preferredArea + areaTolerance,
          preferredArea,
          minBedrooms: preferredBedrooms > 0 ? Math.max(1, preferredBedrooms - 1) : undefined,
          maxBedrooms: preferredBedrooms > 0 ? preferredBedrooms + 1 : undefined,
          preferredBedrooms: preferredBedrooms > 0 ? preferredBedrooms : undefined,
          minYearBuilt: 1390,
          maxYearBuilt: 1403,
          preferredDirections: randChoice(['NORTH', 'NORTH_SOUTH', 'NORTH', 'EAST', null]),
          maxMortgage,
          maxRent,
          convertible: randBool(0.2),
          parkingRequired: randBool(0.6),
          elevatorRequired: randBool(0.5),
          storageRequired: randBool(0.4),
          balconyRequired: randBool(0.3),
          familyOrSingle: randChoice(['family', 'single', 'family', 'family']),
          petAllowed: randBool(0.1),
          urgency: randInt(1, 5),
          deadline: randBool(0.4) ? new Date(Date.now() + randInt(7, 60) * 24 * 60 * 60 * 1000) : undefined,
          deadlineReason: randChoice(['تخلیه خانه فعلی', 'فروش ملک فعلی', 'شروع ترم جدید', 'انتقال شغلی', null]),
          status: randChoice(REQUIREMENT_STATUSES),
          consultantId: consultant.id,
          description: `نیاز به ${getTypeLabel(type)} ${preferredBedrooms > 0 ? `${preferredBedrooms} خوابه` : ''} در ${preferredRegions.map(r => r.name).join(' و ')}`,
          regions: {
            create: preferredRegionIds.map(regionId => ({ regionId }))
          },
          neighborhoods: preferredNhIds.length > 0 ? {
            create: preferredNhIds.slice(0, 5).map(neighborhoodId => ({ neighborhoodId }))
          } : undefined,
          requiredAmenities: {
            create: randSubset(AMENITIES, 2, 5).map(amenity => ({ amenity, isRequired: randBool(0.7) }))
          }
        }
      });
    } catch (error) {
      console.error(`❌ Error creating rent requirement ${code}:`, error);
    }
  }

  // 20 buy requirements
  for (let i = 0; i < 20; i++) {
    const customer = buyRequesterCustomers[i % buyRequesterCustomers.length];
    const type = randChoice([PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.APARTMENT, PropertyType.VILLA, PropertyType.GARDEN_APARTMENT, PropertyType.DUPLEX, PropertyType.LAND, PropertyType.RESIDENTIAL_LAND]);
    const config = getConfigForType(type, 'sale');

    const preferredArea = randInt(config.minArea, config.maxArea);
    const areaTolerance = randInt(10, 40);
    const preferredBedrooms = randInt(config.minBedrooms, config.maxBedrooms);

    // Pick 1-3 preferred regions
    const preferredRegions = randSubset(regionArr, 1, 3);
    const preferredRegionIds = preferredRegions.map(r => r.id);
    const avgPriceMultiplier = preferredRegions.reduce((sum, r) => sum + r.priceMultiplier, 0) / preferredRegions.length;

    // Calculate budget based on preferred regions
    const basePricePerSqm = 30000000 * avgPriceMultiplier * (0.8 + Math.random() * 0.5);
    const maxBudget = BigInt(Math.round(basePricePerSqm * preferredArea * 1.2));
    const minBudget = BigInt(Math.round(basePricePerSqm * preferredArea * 0.6));
    const roundedMaxBudget = (maxBudget / 100000000n) * 100000000n;
    const roundedMinBudget = (minBudget / 100000000n) * 100000000n;

    // Pick neighborhoods for preferred regions
    const preferredNhIds: string[] = [];
    for (const region of preferredRegions) {
      const regionNhs = neighborhoodArr.filter(n => n.regionId === region.id);
      if (regionNhs.length > 0) {
        preferredNhIds.push(...randSubset(regionNhs, 1, regionNhs.length).map(n => n.id));
      }
    }

    const code = `REQ-BU-${String(i + 1).padStart(3, '0')}`;
    const consultant = randChoice(consultants);

    try {
      await prisma.customerRequirement.create({
        data: {
          code,
          customerId: customer.id,
          requirementType: RequirementType.BUY,
          propertyType: type,
          minArea: preferredArea - areaTolerance,
          maxArea: preferredArea + areaTolerance,
          preferredArea,
          minBedrooms: preferredBedrooms > 0 ? Math.max(1, preferredBedrooms - 1) : undefined,
          maxBedrooms: preferredBedrooms > 0 ? preferredBedrooms + 1 : undefined,
          preferredBedrooms: preferredBedrooms > 0 ? preferredBedrooms : undefined,
          minYearBuilt: 1390,
          maxYearBuilt: 1403,
          preferredDirections: randChoice(['NORTH', 'NORTH_SOUTH', 'NORTH', 'EAST', null]),
          minBuyBudget: roundedMinBudget,
          maxBuyBudget: roundedMaxBudget,
          parkingRequired: randBool(0.6),
          elevatorRequired: randBool(0.5),
          storageRequired: randBool(0.4),
          balconyRequired: randBool(0.3),
          familyOrSingle: randChoice(['family', 'single', 'family', 'family']),
          urgency: randInt(1, 5),
          deadline: randBool(0.3) ? new Date(Date.now() + randInt(14, 90) * 24 * 60 * 60 * 1000) : undefined,
          deadlineReason: randChoice(['سرمایه‌گذاری', 'سکونت', 'تغییر مسکن', null]),
          status: randChoice(REQUIREMENT_STATUSES),
          consultantId: consultant.id,
          description: `نیاز به خرید ${getTypeLabel(type)} ${preferredBedrooms > 0 ? `${preferredBedrooms} خوابه` : ''} در ${preferredRegions.map(r => r.name).join(' و ')}`,
          regions: {
            create: preferredRegionIds.map(regionId => ({ regionId }))
          },
          neighborhoods: preferredNhIds.length > 0 ? {
            create: preferredNhIds.slice(0, 5).map(neighborhoodId => ({ neighborhoodId }))
          } : undefined,
          requiredAmenities: {
            create: randSubset(AMENITIES, 2, 5).map(amenity => ({ amenity, isRequired: randBool(0.7) }))
          }
        }
      });
    } catch (error) {
      console.error(`❌ Error creating buy requirement ${code}:`, error);
    }
  }

  // 5 specific requirements designed to match many properties (for testing matching)
  const specificRequirements = [
    {
      description: 'آپارتمان دوخوابه ولیعصر یا منظریه - بودجه متوسط',
      type: PropertyType.APARTMENT,
      reqType: RequirementType.RENT,
      regions: ['ولیعصر', 'منظریه'],
      minArea: 80, maxArea: 140, preferredArea: 110,
      bedrooms: 2,
      maxMortgage: 700000000n, maxRent: 25000000n,
      parking: true, elevator: true,
      urgency: 4,
    },
    {
      description: 'آپارتمان سه‌خوابه فروش ولیعصر - بودجه بالا',
      type: PropertyType.APARTMENT,
      reqType: RequirementType.BUY,
      regions: ['ولیعصر'],
      minArea: 120, maxArea: 180, preferredArea: 150,
      bedrooms: 3,
      minBuy: 4000000000n, maxBuy: 8000000000n,
      parking: true, elevator: true,
      urgency: 3,
    },
    {
      description: 'ویلایی یا دوبلکس آبرسان یا هشت بهشت - اجاره',
      type: PropertyType.VILLA,
      reqType: RequirementType.RENT,
      regions: ['آبرسان', 'هشت بهشت'],
      minArea: 200, maxArea: 350, preferredArea: 280,
      bedrooms: 4,
      maxMortgage: 2500000000n, maxRent: 50000000n,
      parking: true, elevator: false,
      urgency: 2,
    },
    {
      description: 'مغازه یا تجاری دروازه شیراز یا چهارباغ',
      type: PropertyType.SHOP,
      reqType: RequirementType.BUY,
      regions: ['دروازه شیراز', 'چهارباغ'],
      minArea: 40, maxArea: 120, preferredArea: 70,
      bedrooms: 0,
      minBuy: 2000000000n, maxBuy: 10000000000n,
      parking: false, elevator: false,
      urgency: 3,
    },
    {
      description: 'زمین مسکونی خوراسگان یا نجف‌آباد',
      type: PropertyType.RESIDENTIAL_LAND,
      reqType: RequirementType.BUY,
      regions: ['خوراسگان', 'نجف‌آباد'],
      minArea: 200, maxArea: 600, preferredArea: 350,
      bedrooms: 0,
      minBuy: 1000000000n, maxBuy: 5000000000n,
      parking: false, elevator: false,
      urgency: 2,
    },
  ];

  for (let i = 0; i < specificRequirements.length; i++) {
    const req = specificRequirements[i];
    const customer = i < 2 ? rentRequesterCustomers[i] : buyRequesterCustomers[i % buyRequesterCustomers.length];
    const regionIds = req.regions.map(rName => regionMap.get(rName)?.id).filter(Boolean) as string[];
    const nhIds: string[] = [];
    for (const rName of req.regions) {
      const rNhs = neighborhoodArr.filter(n => regionMap.get(rName) && n.regionId === regionMap.get(rName)!.id);
      nhIds.push(...rNhs.map(n => n.id));
    }

    const code = `REQ-SP-${String(i + 1).padStart(3, '0')}`;

    try {
      await prisma.customerRequirement.create({
        data: {
          code,
          customerId: customer.id,
          requirementType: req.reqType,
          propertyType: req.type,
          minArea: req.minArea,
          maxArea: req.maxArea,
          preferredArea: req.preferredArea,
          minBedrooms: req.bedrooms > 0 ? Math.max(1, req.bedrooms - 1) : undefined,
          maxBedrooms: req.bedrooms > 0 ? req.bedrooms + 1 : undefined,
          preferredBedrooms: req.bedrooms > 0 ? req.bedrooms : undefined,
          minYearBuilt: 1390,
          maxYearBuilt: 1403,
          preferredDirections: 'NORTH',
          maxMortgage: 'maxMortgage' in req ? req.maxMortgage : undefined,
          maxRent: 'maxRent' in req ? req.maxRent : undefined,
          minBuyBudget: 'minBuy' in req ? req.minBuy : undefined,
          maxBuyBudget: 'maxBuy' in req ? req.maxBuy : undefined,
          parkingRequired: req.parking,
          elevatorRequired: req.elevator,
          storageRequired: randBool(0.4),
          balconyRequired: randBool(0.3),
          urgency: req.urgency,
          status: RequirementStatus.UNDER_REVIEW,
          consultantId: randChoice(consultants).id,
          description: req.description,
          regions: {
            create: regionIds.map(regionId => ({ regionId }))
          },
          neighborhoods: nhIds.length > 0 ? {
            create: nhIds.slice(0, 5).map(neighborhoodId => ({ neighborhoodId }))
          } : undefined,
          requiredAmenities: {
            create: randSubset(AMENITIES, 2, 4).map(amenity => ({ amenity, isRequired: true }))
          }
        }
      });
    } catch (error) {
      console.error(`❌ Error creating specific requirement ${code}:`, error);
    }
  }

  // Final summary
  const totalProperties = await prisma.property.count();
  const totalRequirements = await prisma.customerRequirement.count();
  const totalCustomers = await prisma.customer.count();
  const totalRegions = await prisma.region.count();
  const totalNeighborhoods = await prisma.neighborhood.count();

  console.log('\n🎉 Extended seed completed successfully!');
  console.log('═══════════════════════════════════');
  console.log(`📊 Regions: ${totalRegions}`);
  console.log(`📊 Neighborhoods: ${totalNeighborhoods}`);
  console.log(`📊 Customers: ${totalCustomers}`);
  console.log(`📊 Properties: ${totalProperties} (${rentalCount} rental, ${saleCount} sale)`);
  console.log(`📊 Requirements: ${totalRequirements}`);
  console.log('═══════════════════════════════════');
}

main()
  .catch(e => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
