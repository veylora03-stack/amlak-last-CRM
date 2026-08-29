import { PrismaClient, PropertyType, PropertyDirection, OccupancyStatus, RentalTransferType, RentalFileStatus, SaleFileStatus, DeedType } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  console.log('🌱 Seeding 300+ properties...');

  // Get existing regions and neighborhoods
  const regions = await db.region.findMany({ where: { isActive: true }, include: { neighborhoods: { where: { isActive: true } } } });
  const customers = await db.customer.findMany({ where: { deletedAt: null, isActive: true }, select: { id: true } });
  const users = await db.user.findMany({ where: { isActive: true }, select: { id: true } });

  if (regions.length === 0) {
    console.log('No regions found. Creating default regions...');
    return;
  }

  // Get the last property code
  const lastProp = await db.property.findFirst({ orderBy: { createdAt: 'desc' }, select: { code: true } });
  let codeCounter = lastProp ? parseInt(lastProp.code.replace('P-', '')) || 0 : 0;

  const propertyTypes: PropertyType[] = [
    PropertyType.APARTMENT, PropertyType.VILLA, PropertyType.YARD_HOUSE,
    PropertyType.SHOP, PropertyType.COMMERCIAL, PropertyType.OFFICE,
    PropertyType.LAND, PropertyType.GARDEN, PropertyType.OLD_HOUSE, PropertyType.OTHER,
    PropertyType.STUDIO, PropertyType.DUPLEX, PropertyType.PENTHOUSE, PropertyType.SUITE,
    PropertyType.LOFT, PropertyType.MANSION, PropertyType.COTTAGE, PropertyType.BUNGALOW,
    PropertyType.TOWNHOUSE, PropertyType.CONDOMINIUM, PropertyType.PENTHOUSE_APARTMENT,
    PropertyType.GARDEN_APARTMENT, PropertyType.BASEMENT_APARTMENT, PropertyType.ROOFTOP_APARTMENT,
    PropertyType.TERRACED_HOUSE, PropertyType.HALF_FLOOR, PropertyType.FULL_FLOOR,
    PropertyType.STOREFRONT, PropertyType.SHOWROOM, PropertyType.WAREHOUSE, PropertyType.FACTORY,
    PropertyType.WORKSHOP, PropertyType.BOUTIQUE, PropertyType.KIOSK, PropertyType.MALL_SHOP,
    PropertyType.MARKET_STALL, PropertyType.INDUSTRIAL_UNIT, PropertyType.COLD_STORAGE,
    PropertyType.MINI_WAREHOUSE, PropertyType.LOGISTICS_CENTER,
    PropertyType.COWORKING, PropertyType.EXECUTIVE_SUITE, PropertyType.MEDICAL_OFFICE,
    PropertyType.CLINIC, PropertyType.DENTAL_OFFICE, PropertyType.CONSULTING_ROOM,
    PropertyType.AGRICULTURAL_LAND, PropertyType.RESIDENTIAL_LAND, PropertyType.COMMERCIAL_LAND,
    PropertyType.INDUSTRIAL_LAND, PropertyType.VACANT_LOT, PropertyType.ORCHARD,
    PropertyType.VINEYARD, PropertyType.FARM, PropertyType.RANCH,
    PropertyType.RECREATIONAL, PropertyType.RESORT, PropertyType.HOTEL, PropertyType.MOTEL,
    PropertyType.GUESTHOUSE, PropertyType.RESTAURANT, PropertyType.CAFE, PropertyType.BAKERY,
    PropertyType.GYM, PropertyType.BEAUTY_SALON, PropertyType.BARBERSHOP, PropertyType.PHARMACY,
    PropertyType.LABORATORY, PropertyType.GREENHOUSE, PropertyType.NURSERY, PropertyType.KINDERGARTEN,
    PropertyType.MIXED_USE_RESIDENTIAL_COMMERCIAL, PropertyType.MIXED_USE_OFFICE_COMMERCIAL,
    PropertyType.SERVICED_APARTMENT, PropertyType.DORMITORY, PropertyType.HOSTEL,
    PropertyType.SUPERMARKET, PropertyType.HYPERMARKET, PropertyType.CONVENIENCE_STORE,
    PropertyType.GAS_STATION, PropertyType.CAR_WASH, PropertyType.LAUNDROMAT,
    PropertyType.PRINTING_SHOP, PropertyType.PHOTO_STUDIO, PropertyType.TAILOR_SHOP,
    PropertyType.JEWELRY_SHOP, PropertyType.ELECTRONICS_SHOP, PropertyType.FURNITURE_SHOP,
    PropertyType.CARPET_SHOP, PropertyType.HARDWARE_STORE, PropertyType.BUILDING_MATERIALS,
    PropertyType.WHOLESALE, PropertyType.DISTRIBUTION_CENTER,
    PropertyType.FOOD_PROCESSING, PropertyType.TEXTILE_FACTORY, PropertyType.WOODWORKING,
    PropertyType.METALWORKING, PropertyType.PHARMACEUTICAL_FACTORY,
    PropertyType.RICE_FIELD, PropertyType.WHEAT_FIELD, PropertyType.SAFFRON_FARM,
    PropertyType.PISTACHIO_ORCHARD, PropertyType.CITRUS_ORCHARD, PropertyType.OLIVE_ORCHARD,
    PropertyType.POMEGRANATE_ORCHARD, PropertyType.DATE_ORCHARD,
    PropertyType.VACATION_HOME, PropertyType.BEACH_HOUSE, PropertyType.MOUNTAIN_CABIN,
    PropertyType.UNDER_CONSTRUCTION, PropertyType.PRE_SALE, PropertyType.OFF_PLAN,
    PropertyType.READY_TO_USE, PropertyType.RENOVATED, PropertyType.NEEDS_RENOVATION,
    PropertyType.EVENT_VENUE, PropertyType.CONFERENCE_CENTER, PropertyType.EXHIBITION_HALL,
    PropertyType.BANQUET_HALL, PropertyType.WEDDING_HALL,
    PropertyType.SPORTS_CLUB, PropertyType.FITNESS_CENTER, PropertyType.YOGA_STUDIO,
    PropertyType.MUSIC_STUDIO, PropertyType.RECORDING_STUDIO, PropertyType.ART_STUDIO,
    PropertyType.GALLERY, PropertyType.MUSEUM, PropertyType.LIBRARY,
    PropertyType.RESEARCH_CENTER, PropertyType.INNOVATION_HUB, PropertyType.ACCELERATOR,
    PropertyType.TECH_PARK, PropertyType.BUSINESS_PARK, PropertyType.INDUSTRIAL_PARK,
    PropertyType.CO_WORKING_SPACE, PropertyType.VIRTUAL_OFFICE, PropertyType.BUSINESS_CENTER,
    PropertyType.BANK_BRANCH, PropertyType.INSURANCE_OFFICE, PropertyType.REAL_ESTATE_OFFICE,
    PropertyType.TRAVEL_AGENCY, PropertyType.LAW_FIRM, PropertyType.ACCOUNTING_FIRM,
    PropertyType.CONSULTING_FIRM, PropertyType.ADVERTISING_AGENCY, PropertyType.DESIGN_STUDIO,
    PropertyType.IT_COMPANY, PropertyType.SOFTWARE_COMPANY, PropertyType.STARTUP_OFFICE,
    PropertyType.ATTIC_APARTMENT, PropertyType.SPLIT_LEVEL, PropertyType.BI_LEVEL,
    PropertyType.TRIPLEX, PropertyType.MICRO_APARTMENT, PropertyType.CO_LIVING,
    PropertyType.TINY_HOUSE, PropertyType.CONTAINER_HOME, PropertyType.MODULAR_HOME,
    PropertyType.PREFAB_HOME, PropertyType.CABIN, PropertyType.CHALET, PropertyType.LODGE,
    PropertyType.PARKING_LOT, PropertyType.PARKING_GARAGE, PropertyType.SWIMMING_POOL,
    PropertyType.SPORTS_COMPLEX, PropertyType.CINEMA, PropertyType.THEATER,
    PropertyType.DATA_CENTER, PropertyType.SOLAR_FARM,
    PropertyType.EDUCATIONAL, PropertyType.HEALTHCARE, PropertyType.PARKING_LOT,
  ];

  const directions: PropertyDirection[] = [
    PropertyDirection.NORTH, PropertyDirection.SOUTH, PropertyDirection.EAST,
    PropertyDirection.WEST, PropertyDirection.NORTH_SOUTH, PropertyDirection.MULTI_DIRECTION,
    PropertyDirection.CORNER,
  ];

  const listingTypes = ['rental', 'sale', 'both'];

  const isfahanStreets = [
    'چهارباغ بالا', 'خیابان هشت بهشت', 'خیابان آمادگاه', 'خیابان شیخ صدوق',
    'خیابان ملت', 'خیابان فردوسی', 'خیابان سعادت آباد', 'خیابان کاوه',
    'خیابان توحید', 'خیابان امام خمینی', 'خیابان سپاه', 'خیابان جی',
    'خیابان ابن سینا', 'خیابان سهایل', 'خیابان گلستان', 'خیابان وحید',
    'خیابان میر', 'خیابان فیض', 'خیابان مختاری', 'خیابان وحدت',
    'خیابان شریعتی', 'خیابان ولیعصر', 'خیابان مصلی', 'خیابان مشتاق',
    'خیابان هامون', 'خیابان سرو', 'خیابان چمران', 'خیابان صفائیه',
    'خیابان هزارجریب', 'خیابان خوراسگان', 'خیابان جیحون', 'خیابان جاوید',
    'خیابان بهاران', 'خیابان فرخ', 'خیابان صادقیه', 'خیابان آزادی',
    'خیابان دانش', 'خیابان علوی', 'خیابان شهید قندی', 'خیابان پارک',
    'خیابان نوصفا', 'خیابان زینبیه', 'خیابان برازنده', 'خیابان خواجو',
    'خیابان سلطان', 'خیابان میدان', 'خیابان نقش جهان', 'خیابان عالی‌قاپو',
  ];

  const heatingTypes = ['شوفاژ', 'بخاری', 'کولر آبی', 'پکیج', 'سیستم مرکزی', 'ترموس', 'زیرزمینی'];
  const coolingTypes = ['کولر آبی', 'کولر گازی', 'اسپلیت', 'سیستم مرکزی', 'چیلر'];
  const floorTypes = ['پارکت', 'سرامیک', 'موکت', 'سنگ', 'لمینت'];
  const kitchenTypes = ['مدرن', 'روستیک', 'نیمه‌مدرن', 'کلاسیک'];
  const bathroomTypes = ['ایرانی', 'فرنگی', 'ترکیبی'];
  const facades = ['سنگی', 'آجری', 'شیشه‌ای', 'سیمانی', 'چوبی', 'کامپوزیت', 'آلومینیومی'];
  const buildingFeatures = [
    'استخر', 'سونا', 'جکوزی', 'روف‌گاردن', 'پنت‌هاوس', 'آسانسور ویلا',
    'پارکینگ روباز', 'انباری بزرگ', 'بالکن بزرگ', 'تراس', 'حیاط بزرگ',
    'باغچه', 'فواره', 'باربیکیو', 'فضای سبز', 'ایرانی‌نشین',
    'دوربین مداربسته', 'درب اتوماتیک', 'اینترکام تصویری', 'سیستم هوشمند',
    'پنل خورشیدی', 'ژنراتور', 'آب‌سردکن', 'سرویس بهداشتی مهمان',
    'پکیج دوگانه', 'شوفاژ زیرزمینی', 'کولر گازی', 'اسپلیت',
    'کابینت مدرن', 'هود، گاز و فر', 'مبل باغ', 'نورپردازی',
    'آلاچیق', 'محوطه سنگفرش', 'پارکینگ سرپوشیده', 'سرویس فرنگی',
    'حمام ترکی', 'سونا خشک', 'سونا بخار', 'جکوزی',
  ];

  const rentalDescriptions = [
    'ملک نوساز و بازسازی شده با امکانات کامل',
    'آپارتمان نورگیر با دسترسی عالی به مترو و اتوبوس',
    'ویلای زیبا با حیاط بزرگ و فضای سبز',
    'موقعیت عالی، نزدیک مرکز خرید و پارک',
    'ساختمان امن با آسانسور و پارکینگ',
    'طبقه بالا با ویو زیبا و نورگیری عالی',
    'ملک بازسازی شده با مصالح درجه یک',
    'آپارتمان صیقلی و تمیز با امکانات جدید',
    'واحد مجهز با کابینت و سرامیک جدید',
    'فضای وسیع و مناسب خانواده',
    'نزدیک مدارس و مراکز آموزشی',
    'ملک اصیل با معماری سنتی و مدرن',
    'دسترسی آسان به بزرگراه و مرکز شهر',
    'محیط آرام و امن مناسب خانواده',
    'ساختمان کم‌واحد با فضای خصوصی',
    'آپارتمان لوکس با امکانات رفاهی',
    'ویلای باغی با درختان میوه',
    'ملک تجاری با موقعیت فوق‌العاده',
    'دفتر کار مناسب با پارکینگ',
    'زمین مسطح با سند تک‌برگ',
  ];

  const saleDescriptions = [
    'فرصت سرمایه‌گذاری عالی در بهترین موقعیت',
    'ملک با سند تک‌برگ و معتبر',
    'قیمت مناسب برای خرید و سرمایه‌گذاری',
    'ملک با قابلیت بازسازی و افزایش ارزش',
    'پتانسیل بالای رشد قیمت در منطقه',
    'مناسب برای ساخت و ساز',
    'ملک بکر با امکانات زیرساختی',
    'سند مادر و قابل تقسیم',
    'ملک با حیال تحویل فوری',
    'موقعیت تجاری با بازدهی بالا',
  ];

  let created = 0;
  const batchSize = 50;

  for (let i = 0; i < 320; i++) {
    const region = regions[Math.floor(Math.random() * regions.length)];
    const neighborhoods = region.neighborhoods;
    const neighborhood = neighborhoods.length > 0 ? neighborhoods[Math.floor(Math.random() * neighborhoods.length)] : null;

    const propertyType = propertyTypes[Math.floor(Math.random() * propertyTypes.length)];
    const listingType = listingTypes[Math.floor(Math.random() * listingTypes.length)];
    const direction = directions[Math.floor(Math.random() * directions.length)];
    const street = isfahanStreets[Math.floor(Math.random() * isfahanStreets.length)];

    const isRental = listingType === 'rental' || listingType === 'both';
    const isSale = listingType === 'sale' || listingType === 'both';

    // Generate realistic property data based on type
    let buildingArea: number, landArea: number | null, bedrooms: number | null, floor: number | null, totalFloors: number | null;
    let yearBuilt: number | null;

    switch (propertyType) {
      case 'VILLA':
        buildingArea = 150 + Math.floor(Math.random() * 350);
        landArea = 200 + Math.floor(Math.random() * 500);
        bedrooms = 2 + Math.floor(Math.random() * 4);
        floor = Math.random() > 0.5 ? 1 : 2;
        totalFloors = floor;
        yearBuilt = 1370 + Math.floor(Math.random() * 53);
        break;
      case 'APARTMENT':
        buildingArea = 60 + Math.floor(Math.random() * 160);
        landArea = null;
        bedrooms = 1 + Math.floor(Math.random() * 4);
        totalFloors = 3 + Math.floor(Math.random() * 9);
        floor = 1 + Math.floor(Math.random() * totalFloors);
        yearBuilt = 1375 + Math.floor(Math.random() * 48);
        break;
      case 'YARD_HOUSE':
        buildingArea = 80 + Math.floor(Math.random() * 200);
        landArea = 120 + Math.floor(Math.random() * 300);
        bedrooms = 2 + Math.floor(Math.random() * 3);
        floor = 1;
        totalFloors = 1 + (Math.random() > 0.6 ? 1 : 0);
        yearBuilt = 1350 + Math.floor(Math.random() * 50);
        break;
      case 'SHOP':
        buildingArea = 20 + Math.floor(Math.random() * 80);
        landArea = null;
        bedrooms = null;
        floor = 0;
        totalFloors = 1;
        yearBuilt = 1380 + Math.floor(Math.random() * 43);
        break;
      case 'COMMERCIAL':
        buildingArea = 50 + Math.floor(Math.random() * 200);
        landArea = null;
        bedrooms = null;
        floor = Math.floor(Math.random() * 3);
        totalFloors = 1 + Math.floor(Math.random() * 4);
        yearBuilt = 1378 + Math.floor(Math.random() * 45);
        break;
      case 'OFFICE':
        buildingArea = 40 + Math.floor(Math.random() * 120);
        landArea = null;
        bedrooms = null;
        floor = 1 + Math.floor(Math.random() * 5);
        totalFloors = 3 + Math.floor(Math.random() * 7);
        yearBuilt = 1380 + Math.floor(Math.random() * 43);
        break;
      case 'LAND':
        buildingArea = 0;
        landArea = 200 + Math.floor(Math.random() * 2000);
        bedrooms = null;
        floor = null;
        totalFloors = null;
        yearBuilt = null;
        break;
      case 'GARDEN':
        buildingArea = 50 + Math.floor(Math.random() * 100);
        landArea = 500 + Math.floor(Math.random() * 3000);
        bedrooms = 1 + Math.floor(Math.random() * 2);
        floor = 1;
        totalFloors = 1;
        yearBuilt = 1360 + Math.floor(Math.random() * 50);
        break;
      case 'OLD_HOUSE':
        buildingArea = 60 + Math.floor(Math.random() * 150);
        landArea = 100 + Math.floor(Math.random() * 250);
        bedrooms = 1 + Math.floor(Math.random() * 3);
        floor = 1;
        totalFloors = 1;
        yearBuilt = 1340 + Math.floor(Math.random() * 30);
        break;
      default:
        buildingArea = 50 + Math.floor(Math.random() * 100);
        landArea = null;
        bedrooms = 1 + Math.floor(Math.random() * 3);
        floor = 1 + Math.floor(Math.random() * 4);
        totalFloors = 2 + Math.floor(Math.random() * 5);
        yearBuilt = 1375 + Math.floor(Math.random() * 45);
    }

    const hasParking = propertyType !== 'LAND' && Math.random() > 0.3;
    const hasElevator = (propertyType === 'APARTMENT' || propertyType === 'COMMERCIAL' || propertyType === 'OFFICE') && (totalFloors || 0) > 3 && Math.random() > 0.3;
    const hasStorage = propertyType !== 'LAND' && Math.random() > 0.4;
    const hasBalcony = (propertyType === 'APARTMENT' || propertyType === 'VILLA') && Math.random() > 0.4;
    const hasBasement = (propertyType === 'VILLA' || propertyType === 'YARD_HOUSE') && Math.random() > 0.5;
    const hasIranianToilet = Math.random() > 0.5;
    const hasWesternToilet = Math.random() > 0.3;
    const hasCabinet = propertyType !== 'LAND' && Math.random() > 0.4;
    const hasVideoIntercom = propertyType !== 'LAND' && Math.random() > 0.6;
    const isRenovated = propertyType === 'OLD_HOUSE' ? Math.random() > 0.4 : Math.random() > 0.8;

    // Random features
    const numFeatures = 2 + Math.floor(Math.random() * 5);
    const selectedFeatures: string[] = [];
    for (let f = 0; f < numFeatures; f++) {
      const feat = buildingFeatures[Math.floor(Math.random() * buildingFeatures.length)];
      if (!selectedFeatures.includes(feat)) selectedFeatures.push(feat);
    }

    const occupancyStatuses: OccupancyStatus[] = [OccupancyStatus.EMPTY, OccupancyStatus.OWNER_OCCUPIED, OccupancyStatus.TENANT_OCCUPIED];
    const occupancyStatus = propertyType !== 'LAND' ? occupancyStatuses[Math.floor(Math.random() * occupancyStatuses.length)] : null;

    // Price generation based on region and type
    const isExpensiveRegion = region.name === 'ولیعصر' || region.name === 'منظریه';
    const basePriceMultiplier = isExpensiveRegion ? 1.5 : region.name === 'آبرسان' ? 1.2 : 1.0;

    // Rental prices
    let mortgageAmount = 0, rentAmount = 0;
    if (isRental && propertyType !== 'LAND') {
      if (propertyType === 'VILLA') {
        mortgageAmount = Math.floor((300 + Math.random() * 700) * basePriceMultiplier) * 1000000;
        rentAmount = Math.floor((5 + Math.random() * 20) * basePriceMultiplier) * 1000000;
      } else if (propertyType === 'APARTMENT') {
        mortgageAmount = Math.floor((100 + Math.random() * 400) * basePriceMultiplier) * 1000000;
        rentAmount = Math.floor((2 + Math.random() * 12) * basePriceMultiplier) * 1000000;
      } else if (propertyType === 'SHOP' || propertyType === 'COMMERCIAL') {
        mortgageAmount = Math.floor((200 + Math.random() * 500) * basePriceMultiplier) * 1000000;
        rentAmount = Math.floor((5 + Math.random() * 25) * basePriceMultiplier) * 1000000;
      } else if (propertyType === 'OFFICE') {
        mortgageAmount = Math.floor((100 + Math.random() * 300) * basePriceMultiplier) * 1000000;
        rentAmount = Math.floor((3 + Math.random() * 10) * basePriceMultiplier) * 1000000;
      } else {
        mortgageAmount = Math.floor((50 + Math.random() * 200) * basePriceMultiplier) * 1000000;
        rentAmount = Math.floor((1 + Math.random() * 8) * basePriceMultiplier) * 1000000;
      }
    }

    // Sale prices
    let totalPrice = 0, pricePerSqm = 0;
    if (isSale) {
      if (propertyType === 'LAND' || propertyType === 'GARDEN') {
        pricePerSqm = Math.floor((15 + Math.random() * 80) * basePriceMultiplier) * 1000000;
        totalPrice = pricePerSqm * (landArea || buildingArea);
      } else if (propertyType === 'VILLA') {
        pricePerSqm = Math.floor((25 + Math.random() * 60) * basePriceMultiplier) * 1000000;
        totalPrice = pricePerSqm * buildingArea;
      } else if (propertyType === 'APARTMENT') {
        pricePerSqm = Math.floor((20 + Math.random() * 50) * basePriceMultiplier) * 1000000;
        totalPrice = pricePerSqm * buildingArea;
      } else if (propertyType === 'OLD_HOUSE') {
        pricePerSqm = Math.floor((15 + Math.random() * 40) * basePriceMultiplier) * 1000000;
        totalPrice = pricePerSqm * (landArea || buildingArea);
      } else {
        pricePerSqm = Math.floor((20 + Math.random() * 55) * basePriceMultiplier) * 1000000;
        totalPrice = pricePerSqm * buildingArea;
      }
    }

    const landlordId = customers.length > 0 ? customers[Math.floor(Math.random() * customers.length)].id : null;
    const consultantId = users.length > 0 ? users[Math.floor(Math.random() * users.length)].id : null;

    const typeLabel = propertyType === 'APARTMENT' ? 'آپارتمان' :
      propertyType === 'VILLA' ? 'ویلا' :
      propertyType === 'YARD_HOUSE' ? 'خانه حیاطی' :
      propertyType === 'SHOP' ? 'مغازه' :
      propertyType === 'COMMERCIAL' ? 'تجاری' :
      propertyType === 'OFFICE' ? 'دفتر کار' :
      propertyType === 'LAND' ? 'زمین' :
      propertyType === 'GARDEN' ? 'باغ' :
      propertyType === 'OLD_HOUSE' ? 'کلنگی' :
      propertyType === 'STUDIO' ? 'استودیو' :
      propertyType === 'DUPLEX' ? 'دوبلکس' :
      propertyType === 'PENTHOUSE' ? 'پنت‌هاوس' :
      propertyType === 'SUITE' ? 'سوییت' :
      propertyType === 'LOFT' ? 'لفت' :
      propertyType === 'MANSION' ? 'عمارت' :
      propertyType === 'COTTAGE' ? 'کلبه' :
      propertyType === 'WAREHOUSE' ? 'انبار' :
      propertyType === 'FACTORY' ? 'کارخانه' :
      propertyType === 'WORKSHOP' ? 'کارگاه' :
      propertyType === 'BOUTIQUE' ? 'بوتیک' :
      propertyType === 'CLINIC' ? 'کلینیک' :
      propertyType === 'HOTEL' ? 'هتل' :
      propertyType === 'RESTAURANT' ? 'رستوران' :
      propertyType === 'CAFE' ? 'کافه' :
      propertyType === 'GYM' ? 'باشگاه' :
      propertyType === 'FARM' ? 'مزرعه' :
      propertyType === 'ORCHARD' ? 'باغ میوه' :
      propertyType === 'SUPERMARKET' ? 'سوپرمارکت' :
      propertyType === 'GALLERY' ? 'گالری' :
      propertyType === 'MUSEUM' ? 'موزه' :
      propertyType === 'COWORKING' || propertyType === 'CO_WORKING_SPACE' ? 'فضای کار اشتراکی' :
      propertyType === 'UNDER_CONSTRUCTION' ? 'در حال ساخت' :
      propertyType === 'PRE_SALE' ? 'پیش‌فروش' :
      propertyType === 'RENOVATED' ? 'بازسازی شده' :
      propertyType === 'NEEDS_RENOVATION' ? 'نیاز به بازسازی' :
      'سایر';

    const areaLabel = buildingArea > 0 ? `${buildingArea} متری` : '';
    const title = `${typeLabel} ${areaLabel} ${street}`.trim();

    codeCounter++;
    const code = `P-${String(codeCounter).padStart(4, '0')}`;

    try {
      const property = await db.property.create({
        data: {
          code,
          title,
          propertyType,
          listingType,
          regionId: region.id,
          neighborhoodId: neighborhood?.id || null,
          address: `اصفهان، ${region.name}، ${street}، پلاک ${Math.floor(Math.random() * 200) + 1}`,
          direction,
          yearBuilt,
          buildingFacade: facades[Math.floor(Math.random() * facades.length)],
          buildingArea: buildingArea || null,
          landArea: landArea || null,
          bedrooms,
          floor,
          totalFloors,
          unitsPerFloor: propertyType === 'APARTMENT' ? 1 + Math.floor(Math.random() * 4) : null,
          passageWidth: `${3 + Math.floor(Math.random() * 10)} متر`,
          hasBasement,
          occupancyStatus,
          hasParking,
          parkingCount: hasParking ? 1 + Math.floor(Math.random() * 2) : 0,
          hasElevator,
          hasStorage,
          hasBalcony,
          hasPhone: propertyType !== 'LAND',
          utilities: 'آب، برق، گاز',
          heatingType: heatingTypes[Math.floor(Math.random() * heatingTypes.length)],
          coolingType: coolingTypes[Math.floor(Math.random() * coolingTypes.length)],
          bathroomType: bathroomTypes[Math.floor(Math.random() * bathroomTypes.length)],
          hasIranianToilet,
          hasWesternToilet,
          kitchenType: kitchenTypes[Math.floor(Math.random() * kitchenTypes.length)],
          hasCabinet,
          floorType: floorTypes[Math.floor(Math.random() * floorTypes.length)],
          hasVideoIntercom,
          isRenovated,
          otherFeatures: selectedFeatures.join('، '),
          publicDescription: isRental
            ? rentalDescriptions[Math.floor(Math.random() * rentalDescriptions.length)]
            : saleDescriptions[Math.floor(Math.random() * saleDescriptions.length)],
          landlordId,
          consultantId,
          isActive: true,
          createdById: consultantId,
        },
      });

      // Create rental info
      if (isRental && propertyType !== 'LAND') {
        const transferType = Math.random() > 0.3 ? RentalTransferType.MORTGAGE_AND_RENT : RentalTransferType.FULL_MORTGAGE;
        const fileStatuses: RentalFileStatus[] = [RentalFileStatus.AVAILABLE, RentalFileStatus.AVAILABLE, RentalFileStatus.AVAILABLE, RentalFileStatus.UNDER_REVIEW, RentalFileStatus.NEGOTIATING];
        await db.rentalInfo.create({
          data: {
            propertyId: property.id,
            transferType,
            mortgageAmount: BigInt(mortgageAmount),
            rentAmount: BigInt(rentAmount),
            convertible: Math.random() > 0.7,
            onlyFamily: Math.random() > 0.6,
            singlesAllowed: Math.random() > 0.7,
            petAllowed: Math.random() > 0.8,
            evacuationDate: occupancyStatus === 'TENANT_OCCUPIED' || occupancyStatus === 'BEING_EVACUATED' ? new Date(Date.now() + (20 + Math.floor(Math.random() * 160)) * 86400000) : null,
            fileStatus: fileStatuses[Math.floor(Math.random() * fileStatuses.length)],
          },
        });
      }

      // Create sale info
      if (isSale) {
        const deedTypes: DeedType[] = [DeedType.SINGLE_PAGE_UNIQUE, DeedType.SINGLE_PAGE_NO_UNIQUE, DeedType.BOOKLET, DeedType.SALE_CONTRACT, DeedType.POWER_OF_ATTORNEY];
        const saleFileStatuses: SaleFileStatus[] = [SaleFileStatus.AVAILABLE, SaleFileStatus.AVAILABLE, SaleFileStatus.AVAILABLE, SaleFileStatus.UNDER_REVIEW, SaleFileStatus.NEGOTIATING];
        await db.saleInfo.create({
          data: {
            propertyId: property.id,
            totalPrice: BigInt(totalPrice),
            pricePerSqm: BigInt(pricePerSqm),
            hasLoan: Math.random() > 0.7,
            loanAmount: Math.random() > 0.7 ? BigInt(Math.floor(totalPrice * 0.3)) : null,
            exchangeable: Math.random() > 0.8,
            deedType: deedTypes[Math.floor(Math.random() * deedTypes.length)],
            evacuationDate: occupancyStatus === 'TENANT_OCCUPIED' ? new Date(Date.now() + (30 + Math.floor(Math.random() * 150)) * 86400000) : null,
            fileStatus: saleFileStatuses[Math.floor(Math.random() * saleFileStatuses.length)],
          },
        });
      }

      created++;
      if (created % 50 === 0) {
        console.log(`Created ${created} properties so far...`);
      }
    } catch (err: any) {
      console.error(`Error creating property ${code}:`, err.message);
    }
  }

  console.log(`✅ Successfully created ${created} properties!`);
  await db.$disconnect();
}

main().catch((e) => {
  console.error('Seed error:', e);
  process.exit(1);
});
