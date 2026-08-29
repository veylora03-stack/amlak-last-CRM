import { PrismaClient, UserRole, CustomerSource, CustomerRoleType, PropertyType, PropertyDirection, OccupancyStatus, RentalTransferType, RentalFileStatus, SaleFileStatus, DeedType, RequirementType, RequirementStatus, ContractStatus, ContactType, NotificationType } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Clean existing data
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.savedFilter.deleteMany();
  await prisma.appSetting.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.propertyMatch.deleteMany();
  await prisma.requirementAmenity.deleteMany();
  await prisma.requirementNeighborhood.deleteMany();
  await prisma.requirementRegion.deleteMany();
  await prisma.followUp.deleteMany();
  await prisma.contactLog.deleteMany();
  await prisma.rentalContract.deleteMany();
  await prisma.customerRequirement.deleteMany();
  await prisma.internalCustomerInfo.deleteMany();
  await prisma.divarCustomerInfo.deleteMany();
  await prisma.customerSourceRecord.deleteMany();
  await prisma.customerRole.deleteMany();
  await prisma.customerTag.deleteMany();
  await prisma.propertyStatusHistory.deleteMany();
  await prisma.rentalInfo.deleteMany();
  await prisma.saleInfo.deleteMany();
  await prisma.property.deleteMany();
  await prisma.neighborhood.deleteMany();
  await prisma.region.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();

  // Create Users
  const admin = await prisma.user.create({
    data: { email: 'admin@crm.ir', password: await hash('admin123', 12), name: 'مدیر سیستم', role: UserRole.ADMIN, mustChangePassword: false }
  });
  const manager = await prisma.user.create({
    data: { email: 'manager@crm.ir', password: await hash('manager123', 12), name: 'احمد رضایی', role: UserRole.MANAGER }
  });
  const consultant1 = await prisma.user.create({
    data: { email: 'consultant1@crm.ir', password: await hash('cons123', 12), name: 'فاطمه محمدی', role: UserRole.CONSULTANT }
  });
  const consultant2 = await prisma.user.create({
    data: { email: 'consultant2@crm.ir', password: await hash('cons123', 12), name: 'رضا کریمی', role: UserRole.CONSULTANT }
  });
  const viewer = await prisma.user.create({
    data: { email: 'viewer@crm.ir', password: await hash('view123', 12), name: 'سارا احمدی', role: UserRole.VIEWER }
  });

  // Create Regions & Neighborhoods
  const regionValeasr = await prisma.region.create({ data: { city: 'اصفهان', name: 'ولیعصر', sortOrder: 1 } });
  const regionManzorieh = await prisma.region.create({ data: { city: 'اصفهان', name: 'منظریه', sortOrder: 2 } });
  const regionAbrasan = await prisma.region.create({ data: { city: 'اصفهان', name: 'آبرسان', sortOrder: 3 } });

  const nhValeasr1 = await prisma.neighborhood.create({ data: { regionId: regionValeasr.id, name: 'چهارباغ بالا', sortOrder: 1 } });
  const nhValeasr2 = await prisma.neighborhood.create({ data: { regionId: regionValeasr.id, name: 'میدان نقش جهان', sortOrder: 2 } });
  const nhMan1 = await prisma.neighborhood.create({ data: { regionId: regionManzorieh.id, name: 'منظریه شمالی', sortOrder: 1 } });
  const nhMan2 = await prisma.neighborhood.create({ data: { regionId: regionManzorieh.id, name: 'منظریه جنوبی', sortOrder: 2 } });
  const nhAbr1 = await prisma.neighborhood.create({ data: { regionId: regionAbrasan.id, name: 'آبرسان اول', sortOrder: 1 } });
  const nhAbr2 = await prisma.neighborhood.create({ data: { regionId: regionAbrasan.id, name: 'آبرسان دوم', sortOrder: 2 } });

  // Create Customers
  const landlord1 = await prisma.customer.create({
    data: {
      code: 'C-001', firstName: 'حسین', lastName: 'علیزاده', fullName: 'حسین علیزاده',
      phonePrimary: '09131234567', description: 'موجر آپارتمان ولیعصر', importance: 3,
      createdById: consultant1.id, regionId: regionValeasr.id,
      roles: { create: [{ role: CustomerRoleType.LANDLORD }] },
      tags: { create: [{ tag: 'موجر' }, { tag: 'ولیعصر' }] },
      source: { create: { source: CustomerSource.IN_PERSON } }
    }
  });

  const landlord2 = await prisma.customer.create({
    data: {
      code: 'C-002', firstName: 'مریم', lastName: 'حسینی', fullName: 'مریم حسینی',
      phonePrimary: '09132345678', phoneSecondary: '09132345679', description: 'موجر آپارتمان منظریه',
      importance: 4, createdById: consultant2.id, regionId: regionManzorieh.id,
      roles: { create: [{ role: CustomerRoleType.LANDLORD }] },
      tags: { create: [{ tag: 'موجر' }] },
      source: { create: { source: CustomerSource.PREVIOUS_CUSTOMER } }
    }
  });

  const landlord3 = await prisma.customer.create({
    data: {
      code: 'C-003', firstName: 'علی', lastName: 'رضایی', fullName: 'علی رضایی',
      phonePrimary: '09133456789', description: 'موجر ویلایی آبرسان',
      importance: 2, createdById: consultant1.id, regionId: regionAbrasan.id,
      roles: { create: [{ role: CustomerRoleType.LANDLORD }, { role: CustomerRoleType.SELLER }] },
      tags: { create: [{ tag: 'موجر' }, { tag: 'فروشنده' }] },
      source: { create: { source: CustomerSource.DIRECT_CALL } }
    }
  });

  const seller1 = await prisma.customer.create({
    data: {
      code: 'C-004', firstName: 'مهدی', lastName: 'عباسی', fullName: 'مهدی عباسی',
      phonePrimary: '09134567890', description: 'فروشنده آپارتمان ولیعصر',
      importance: 5, createdById: consultant1.id, regionId: regionValeasr.id,
      roles: { create: [{ role: CustomerRoleType.SELLER }] },
      tags: { create: [{ tag: 'فروشنده' }] },
      source: { create: { source: CustomerSource.CUSTOMER_REFERRAL } }
    }
  });

  const tenant1 = await prisma.customer.create({
    data: {
      code: 'C-005', firstName: 'زهرا', lastName: 'موحد', fullName: 'زهرا موحد',
      phonePrimary: '09135678901', description: 'مستأجر فعلی',
      createdById: consultant2.id, regionId: regionValeasr.id,
      roles: { create: [{ role: CustomerRoleType.TENANT }] },
      tags: { create: [{ tag: 'مستأجر' }] },
      source: { create: { source: CustomerSource.IN_PERSON } }
    }
  });

  const buyerReq1 = await prisma.customer.create({
    data: {
      code: 'C-006', firstName: 'سعید', lastName: 'نجفی', fullName: 'سعید نجفی',
      phonePrimary: '09136789012', description: 'متقاضی اجاره فوری',
      importance: 5, createdById: consultant1.id, regionId: regionManzorieh.id,
      cooperationStatus: 'نیازمند پیگیری',
      nextFollowUpDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      roles: { create: [{ role: CustomerRoleType.RENT_REQUESTER }] },
      tags: { create: [{ tag: 'متقاضی اجاره' }, { tag: 'فوری' }] },
      source: { create: { source: CustomerSource.DIRECT_CALL } }
    }
  });

  const divarCustomer1 = await prisma.customer.create({
    data: {
      code: 'C-007', firstName: 'آرش', lastName: 'کمالی', fullName: 'آرش کمالی',
      phonePrimary: '09137890123', description: 'مشتری دیوار',
      importance: 3, createdById: consultant2.id,
      roles: { create: [{ role: CustomerRoleType.RENT_REQUESTER }, { role: CustomerRoleType.BUY_REQUESTER }] },
      tags: { create: [{ tag: 'مشتری دیوار' }] },
      source: { create: { source: CustomerSource.DIVAR } },
      divarInfo: {
        create: {
          divarAdCode: 'DIV-47',
          divarAdTitle: 'اجاره آپارتمان منظریه دوخوابه',
          divarViewDate: new Date('2025-07-06'),
          contacted: false,
          smsSent: false,
          firstContactMethod: 'هنوز ارتباط برقرار نشده'
        }
      }
    }
  });

  const divarCustomer2 = await prisma.customer.create({
    data: {
      code: 'C-008', firstName: 'نرگس', lastName: 'فرهادی', fullName: 'نرگس فرهادی',
      phonePrimary: '09138901234', description: 'مشتری دیوار تماس گرفته شده',
      importance: 4, createdById: consultant1.id,
      roles: { create: [{ role: CustomerRoleType.BUY_REQUESTER }] },
      tags: { create: [{ tag: 'مشتری دیوار' }] },
      source: { create: { source: CustomerSource.DIVAR } },
      divarInfo: {
        create: {
          divarAdCode: 'DIV-131',
          divarAdTitle: 'فروش آپارتمان ولیعصر سه‌خوابه',
          divarViewDate: new Date('2025-07-11'),
          contacted: true,
          smsSent: true,
          firstContactMethod: 'هر دو',
          cooperationOffered: true,
          cooperationResult: 'نیازمند پیگیری',
          cooperationType: 'فروش'
        }
      }
    }
  });

  const internalCustomer1 = await prisma.customer.create({
    data: {
      code: 'C-009', firstName: 'کامران', lastName: 'صادقی', fullName: 'کامران صادقی',
      phonePrimary: '09139012345', description: 'مشتری حضوری',
      importance: 2, createdById: manager.id, regionId: regionAbrasan.id,
      roles: { create: [{ role: CustomerRoleType.BUY_REQUESTER }] },
      tags: { create: [{ tag: 'مشتری داخلی' }] },
      source: { create: { source: CustomerSource.IN_PERSON } },
      internalInfo: {
        create: {
          visitReason: 'جستجوی ملک خرید',
          visitResult: 'نیازمند بررسی',
          visitDate: new Date('2025-07-16')
        }
      }
    }
  });

  // Create Rental Properties
  const rentalProps: any[] = [];
  const rp1 = await prisma.property.create({
    data: {
      code: 'R-001', title: 'اجاره آپارتمان ولیعصر دوخوابه', propertyType: PropertyType.APARTMENT,
      listingType: 'rental', regionId: regionValeasr.id, neighborhoodId: nhValeasr1.id,
      direction: PropertyDirection.NORTH, yearBuilt: 1395, buildingArea: 120,
      receptionArea: 30, bedrooms: 2, floor: 3, totalFloors: 5,
      hasParking: true, parkingCount: 1, hasElevator: true, hasStorage: true,
      storageArea: 6, hasBalcony: true, balconyArea: 8,
      heatingType: 'پکیج', coolingType: 'کولر آبی', bathroomType: 'فرنگی',
      hasWesternToilet: true, hasCabinet: true, hasFaucets: true, floorType: 'سرامیک',
      hasWallCloset: true, hasVideoIntercom: true, isRenovated: false,
      landlordId: landlord1.id, consultantId: consultant1.id, createdById: consultant1.id,
      rentalInfo: {
        create: {
          transferType: RentalTransferType.MORTGAGE_AND_RENT,
          mortgageAmount: 500000000, rentAmount: 20000000,
          fileStatus: RentalFileStatus.AVAILABLE,
          paymentMethod: 'CARD',
          evacuationDate: new Date('2026-09-15') // تخلیه نزدیک
        }
      }
    }
  });
  rentalProps.push(rp1);

  const rp2 = await prisma.property.create({
    data: {
      code: 'R-002', title: 'اجاره آپارتمان منظریه سه‌خوابه جنوبی', propertyType: PropertyType.APARTMENT,
      listingType: 'rental', regionId: regionManzorieh.id, neighborhoodId: nhMan1.id,
      direction: PropertyDirection.SOUTH, yearBuilt: 1398, buildingArea: 150,
      receptionArea: 40, bedrooms: 3, floor: 2, totalFloors: 4,
      hasParking: true, parkingCount: 2, hasElevator: true, hasStorage: true,
      storageArea: 8, hasBalcony: true, balconyArea: 10,
      heatingType: 'پکیج', coolingType: 'اسپلیت', bathroomType: 'فرنگی',
      hasWesternToilet: true, hasCabinet: true, hasFaucets: true, floorType: 'سرامیک',
      hasWallCloset: true, hasVideoIntercom: true, isRenovated: true,
      landlordId: landlord2.id, consultantId: consultant2.id, createdById: consultant2.id,
      rentalInfo: {
        create: {
          transferType: RentalTransferType.MORTGAGE_AND_RENT,
          mortgageAmount: 800000000, rentAmount: 35000000,
          fileStatus: RentalFileStatus.AVAILABLE,
          evacuationDate: new Date('2026-10-10') // تخلیه میان‌مدت
        }
      }
    }
  });
  rentalProps.push(rp2);

  const rp3 = await prisma.property.create({
    data: {
      code: 'R-003', title: 'اجاره ویلایی آبرسان', propertyType: PropertyType.VILLA,
      listingType: 'rental', regionId: regionAbrasan.id, neighborhoodId: nhAbr1.id,
      direction: PropertyDirection.NORTH_SOUTH, yearBuilt: 1390, buildingArea: 250,
      landArea: 400, receptionArea: 50, bedrooms: 4, totalFloors: 2,
      hasParking: true, parkingCount: 2, hasStorage: true, hasBalcony: true,
      heatingType: 'پکیج', coolingType: 'کولر آبی', bathroomType: 'فرنگی و ایرانی',
      hasIranianToilet: true, hasWesternToilet: true, hasCabinet: true, hasFaucets: true,
      landlordId: landlord3.id, consultantId: consultant1.id, createdById: consultant1.id,
      rentalInfo: {
        create: {
          transferType: RentalTransferType.FULL_MORTGAGE,
          mortgageAmount: 2000000000, rentAmount: 0,
          fileStatus: RentalFileStatus.AVAILABLE,
          onlyFamily: true
        }
      }
    }
  });
  rentalProps.push(rp3);

  const rp4 = await prisma.property.create({
    data: {
      code: 'R-004', title: 'اجاره آپارتمان ولیعصر یک‌خوابه', propertyType: PropertyType.APARTMENT,
      listingType: 'rental', regionId: regionValeasr.id, neighborhoodId: nhValeasr2.id,
      direction: PropertyDirection.EAST, yearBuilt: 1400, buildingArea: 75,
      receptionArea: 20, bedrooms: 1, floor: 4, totalFloors: 6,
      hasElevator: true, hasStorage: true, hasBalcony: true,
      heatingType: 'پکیج', coolingType: 'اسپلیت', bathroomType: 'فرنگی',
      hasWesternToilet: true, hasCabinet: true, floorType: 'سرامیک',
      landlordId: landlord1.id, consultantId: consultant1.id, createdById: consultant1.id,
      rentalInfo: {
        create: {
          transferType: RentalTransferType.MORTGAGE_AND_RENT,
          mortgageAmount: 300000000, rentAmount: 15000000,
          fileStatus: RentalFileStatus.RENTED_BY_US,
          singlesAllowed: true,
          evacuationDate: new Date('2026-11-20') // تخلیه دورتر
        }
      }
    }
  });
  rentalProps.push(rp4);

  const rp5 = await prisma.property.create({
    data: {
      code: 'R-005', title: 'اجاره آپارتمان منظریه دوخوابه', propertyType: PropertyType.APARTMENT,
      listingType: 'rental', regionId: regionManzorieh.id, neighborhoodId: nhMan2.id,
      direction: PropertyDirection.NORTH, yearBuilt: 1397, buildingArea: 110,
      receptionArea: 25, bedrooms: 2, floor: 1, totalFloors: 3,
      hasParking: true, hasElevator: false, hasStorage: true,
      heatingType: 'پکیج', coolingType: 'کولر', bathroomType: 'فرنگی',
      hasWesternToilet: true, hasCabinet: true,
      landlordId: landlord2.id, consultantId: consultant2.id, createdById: consultant2.id,
      rentalInfo: {
        create: {
          transferType: RentalTransferType.MORTGAGE_AND_RENT,
          mortgageAmount: 450000000, rentAmount: 18000000,
          fileStatus: RentalFileStatus.AVAILABLE,
          evacuationDate: new Date('2026-09-05') // تخلیه خیلی نزدیک
        }
      }
    }
  });
  rentalProps.push(rp5);

  // Create more rental properties (6-10)
  for (let i = 6; i <= 10; i++) {
    const regions = [regionValeasr, regionManzorieh, regionAbrasan];
    const r = regions[(i - 6) % 3];
    const nhs = i === 6 ? nhValeasr1 : i === 7 ? nhMan1 : i === 8 ? nhAbr1 : i === 9 ? nhValeasr2 : nhAbr2;
    const rp = await prisma.property.create({
      data: {
        code: `R-00${i}`, title: `اجاره آپارتمان ${r.name} ${i <= 7 ? 'دوخوابه' : 'سه‌خوابه'}`,
        propertyType: PropertyType.APARTMENT, listingType: 'rental',
        regionId: r.id, neighborhoodId: nhs.id,
        direction: PropertyDirection.NORTH, yearBuilt: 1395 + i,
        buildingArea: 80 + i * 10, bedrooms: i <= 7 ? 2 : 3,
        floor: i % 5 + 1, totalFloors: 5, hasParking: i % 2 === 0,
        hasElevator: true, hasStorage: true, heatingType: 'پکیج',
        coolingType: 'اسپلیت', bathroomType: 'فرنگی',
        hasWesternToilet: true, hasCabinet: true,
        landlordId: landlord1.id, consultantId: i % 2 === 0 ? consultant1.id : consultant2.id,
        createdById: i % 2 === 0 ? consultant1.id : consultant2.id,
        rentalInfo: {
          create: {
            transferType: RentalTransferType.MORTGAGE_AND_RENT,
            mortgageAmount: (300 + i * 50) * 1000000,
            rentAmount: (15 + i * 2) * 1000000,
            fileStatus: i === 8 ? RentalFileStatus.NEGOTIATING : RentalFileStatus.AVAILABLE
          }
        }
      }
    });
    rentalProps.push(rp);
  }

  // Create Sale Properties
  const saleProps: any[] = [];
  const sp1 = await prisma.property.create({
    data: {
      code: 'S-001', title: 'فروش آپارتمان ولیعصر سه‌خوابه', propertyType: PropertyType.APARTMENT,
      listingType: 'sale', regionId: regionValeasr.id, neighborhoodId: nhValeasr1.id,
      direction: PropertyDirection.NORTH, yearBuilt: 1398, buildingArea: 140,
      receptionArea: 35, bedrooms: 3, floor: 2, totalFloors: 5,
      hasParking: true, parkingCount: 1, hasElevator: true, hasStorage: true,
      storageArea: 7, hasBalcony: true, balconyArea: 10,
      heatingType: 'پکیج', coolingType: 'اسپلیت', bathroomType: 'فرنگی',
      hasWesternToilet: true, hasCabinet: true, hasFaucets: true, floorType: 'سرامیک',
      hasWallCloset: true, hasVideoIntercom: true, isRenovated: true,
      landlordId: seller1.id, consultantId: consultant1.id, createdById: consultant1.id,
      saleInfo: {
        create: {
          totalPrice: 5000000000, pricePerSqm: 35714285,
          deedType: DeedType.SINGLE_PAGE_UNIQUE,
          fileStatus: SaleFileStatus.AVAILABLE,
          evacuationDate: new Date('2026-09-25') // تحویل نزدیک
        }
      }
    }
  });
  saleProps.push(sp1);

  const sp2 = await prisma.property.create({
    data: {
      code: 'S-002', title: 'فروش ویلایی آبرسان', propertyType: PropertyType.VILLA,
      listingType: 'sale', regionId: regionAbrasan.id, neighborhoodId: nhAbr1.id,
      direction: PropertyDirection.NORTH_SOUTH, yearBuilt: 1390, buildingArea: 300,
      landArea: 500, bedrooms: 4, totalFloors: 2,
      hasParking: true, parkingCount: 3, hasStorage: true,
      heatingType: 'پکیج', coolingType: 'کولر آبی',
      landlordId: landlord3.id, consultantId: consultant2.id, createdById: consultant2.id,
      saleInfo: {
        create: {
          totalPrice: 15000000000, pricePerSqm: 50000000,
          deedType: DeedType.SIX_DANG, hasLoan: true, loanAmount: 2000000000,
          fileStatus: SaleFileStatus.AVAILABLE,
          evacuationDate: new Date('2026-12-01') // تحویل دورتر
        }
      }
    }
  });
  saleProps.push(sp2);

  // More sale properties (3-10)
  for (let i = 3; i <= 10; i++) {
    const regions = [regionValeasr, regionManzorieh, regionAbrasan];
    const r = regions[(i - 3) % 3];
    const nhs = i <= 4 ? nhValeasr1 : i <= 6 ? nhMan1 : nhAbr1;
    const sp = await prisma.property.create({
      data: {
        code: `S-00${i}`, title: `فروش آپارتمان ${r.name}`,
        propertyType: PropertyType.APARTMENT, listingType: 'sale',
        regionId: r.id, neighborhoodId: nhs.id,
        direction: PropertyDirection.NORTH, yearBuilt: 1396 + i,
        buildingArea: 100 + i * 15, bedrooms: i <= 5 ? 2 : 3,
        floor: i % 5 + 1, totalFloors: 5, hasParking: true,
        hasElevator: true, hasStorage: true, heatingType: 'پکیج',
        coolingType: 'اسپلیت', bathroomType: 'فرنگی',
        hasWesternToilet: true, hasCabinet: true,
        landlordId: seller1.id, consultantId: i % 2 === 0 ? consultant1.id : consultant2.id,
        createdById: i % 2 === 0 ? consultant1.id : consultant2.id,
        saleInfo: {
          create: {
            totalPrice: (4000 + i * 500) * 1000000,
            pricePerSqm: Math.floor((4000 + i * 500) * 1000000 / (100 + i * 15)),
            deedType: i === 3 ? DeedType.BOOKLET : DeedType.SINGLE_PAGE_UNIQUE,
            fileStatus: i === 5 ? SaleFileStatus.SOLD_BY_US : SaleFileStatus.AVAILABLE,
            evacuationDate: i === 3 ? new Date('2026-10-15') : i === 7 ? new Date('2026-09-10') : null
          }
        }
      }
    });
    saleProps.push(sp);
  }

  // Create Customer Requirements
  const req1 = await prisma.customerRequirement.create({
    data: {
      code: 'REQ-001', customerId: buyerReq1.id,
      requirementType: RequirementType.RENT,
      propertyType: PropertyType.APARTMENT,
      minArea: 100, maxArea: 140, preferredArea: 120,
      minBedrooms: 2, preferredBedrooms: 2,
      maxMortgage: 600000000, maxRent: 25000000,
      parkingRequired: true, elevatorRequired: true,
      preferredDirections: 'NORTH',
      urgency: 5,
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      deadlineReason: 'تخلیه خانه فعلی',
      status: RequirementStatus.UNREVIEWED,
      consultantId: consultant1.id,
      description: 'به‌دلیل تخلیه خانه فعلی نیاز فوری به ملک اجاره دارد',
      regions: { create: [{ regionId: regionManzorieh.id }, { regionId: regionValeasr.id }] },
      neighborhoods: { create: [{ neighborhoodId: nhMan1.id }, { neighborhoodId: nhValeasr1.id }] },
      requiredAmenities: { create: [{ amenity: 'پارکینگ', isRequired: true }, { amenity: 'آسانسور', isRequired: true }] }
    }
  });

  const req2 = await prisma.customerRequirement.create({
    data: {
      code: 'REQ-002', customerId: divarCustomer2.id,
      requirementType: RequirementType.BUY,
      propertyType: PropertyType.APARTMENT,
      minArea: 120, maxArea: 160, preferredArea: 140,
      minBedrooms: 3, preferredBedrooms: 3,
      minBuyBudget: 3000000000, maxBuyBudget: 6000000000,
      parkingRequired: true, elevatorRequired: true,
      preferredDirections: 'NORTH',
      urgency: 3,
      status: RequirementStatus.UNDER_REVIEW,
      consultantId: consultant1.id,
      reviewerId: manager.id,
      reviewedAt: new Date(),
      regions: { create: [{ regionId: regionValeasr.id }] },
      requiredAmenities: { create: [{ amenity: 'پارکینگ', isRequired: true }] }
    }
  });

  // Create Contracts
  const contract1 = await prisma.rentalContract.create({
    data: {
      code: 'CON-001', propertyId: rp4.id,
      landlordId: landlord1.id, tenantId: tenant1.id,
      consultantId: consultant1.id,
      startDate: new Date('2025-01-01'),
      endDate: new Date('2026-01-01'),
      durationMonths: 12,
      mortgageAmount: 300000000, rentAmount: 15000000,
      status: ContractStatus.ACTIVE,
      createdById: consultant1.id
    }
  });

  // Contract near end (expiring in 1 month)
  const contractNearEnd = await prisma.rentalContract.create({
    data: {
      code: 'CON-002', propertyId: rp1.id,
      landlordId: landlord1.id, tenantId: tenant1.id,
      consultantId: consultant2.id,
      startDate: new Date(Date.now() - 11 * 30 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
      durationMonths: 12,
      mortgageAmount: 500000000, rentAmount: 20000000,
      status: ContractStatus.NEAR_END,
      createdById: consultant2.id
    }
  });

  // Expired contract
  const contractExpired = await prisma.rentalContract.create({
    data: {
      code: 'CON-003', propertyId: rp5.id,
      landlordId: landlord2.id, tenantId: tenant1.id,
      consultantId: consultant1.id,
      startDate: new Date('2024-01-01'),
      endDate: new Date('2025-01-01'),
      durationMonths: 12,
      mortgageAmount: 450000000, rentAmount: 18000000,
      status: ContractStatus.EXPIRED,
      createdById: consultant1.id
    }
  });

  // Create Follow-ups
  await prisma.followUp.create({
    data: {
      customerId: buyerReq1.id, type: 'پیگیری تماس',
      description: 'تماس با مشتری برای بررسی نیازها', dueDate: new Date(),
      completed: false, userId: consultant1.id
    }
  });
  await prisma.followUp.create({
    data: {
      contractId: contractNearEnd.id, type: 'پیگیری تمدید',
      description: 'تماس با موجر و مستأجر برای تمدید', dueDate: new Date(),
      completed: false, userId: consultant2.id
    }
  });

  // Create Notifications
  await prisma.notification.create({
    data: { userId: consultant1.id, type: NotificationType.CONTRACT_NEAR_END,
      title: 'قرارداد نزدیک پایان', message: `قرارداد ${contractNearEnd.code} کمتر از یک ماه تا پایان باقی مانده است.`, relatedId: contractNearEnd.id }
  });
  await prisma.notification.create({
    data: { userId: consultant2.id, type: NotificationType.FOLLOWUP_TODAY,
      title: 'پیگیری امروز', message: 'پیگیری تمدید قرارداد CON-002 امروز انجام شود.' }
  });
  await prisma.notification.create({
    data: { userId: consultant2.id, type: NotificationType.DIVAR_UNCONTACTED,
      title: 'مشتری دیوار بدون تماس', message: `مشتری ${divarCustomer1.fullName} (کد ${divarCustomer1.code}) هنوز تماس گرفته نشده است.` }
  });

  // Create AppSettings
  await prisma.appSetting.createMany({
    data: [
      { key: 'matchWeightRegion', value: '20' },
      { key: 'matchWeightNeighborhood', value: '15' },
      { key: 'matchWeightBudget', value: '20' },
      { key: 'matchWeightArea', value: '15' },
      { key: 'matchWeightBedrooms', value: '10' },
      { key: 'matchWeightParkingElevator', value: '5' },
      { key: 'matchWeightYearBuilt', value: '5' },
      { key: 'matchWeightFloor', value: '4' },
      { key: 'matchWeightDirection', value: '3' },
      { key: 'matchWeightOtherFeatures', value: '3' },
      { key: 'areaTolerance', value: '5' },
      { key: 'budgetTolerancePercent', value: '10' },
      { key: 'contractWarningDays', value: '30' },
      { key: 'requestWarningDays', value: '7' },
      { key: 'agencyName', value: 'املاک هوشمند اصفهان' },
      { key: 'agencyPhone', value: '031-32112345' },
      { key: 'agencyAddress', value: 'اصفهان، خیابان ولیعصر، چهارباغ بالا' },
      { key: 'propertyCodeFormat', value: 'R-{SEQ}' },
      { key: 'customerCodeFormat', value: 'C-{SEQ}' },
      { key: 'contractCodeFormat', value: 'CON-{SEQ}' },
      { key: 'statusColorAvailable', value: '#22c55e' },
      { key: 'statusColorRentedByUs', value: '#ef4444' },
      { key: 'statusColorRentedByOthers', value: '#f97316' },
      { key: 'statusColorSold', value: '#7f1d1d' },
      { key: 'statusColorReserved', value: '#eab308' },
      { key: 'statusColorExpired', value: '#6b7280' },
      { key: 'statusColorUrgent', value: '#f97316' },
      { key: 'statusColorOverdue', value: '#ef4444' }
    ]
  });

  // Create Contact Logs
  await prisma.contactLog.create({
    data: {
      customerId: buyerReq1.id, contactType: ContactType.OUTBOUND_CALL,
      answered: true, contactedPerson: 'سعید نجفی',
      summary: 'مشتری نیاز به آپارتمان اجاره دوخوابه در منظریه دارد',
      customerResponse: 'مشتاق به همکاری',
      result: 'ثبت درخواست',
      nextAction: 'جستجوی ملک مناسب',
      nextFollowUpDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      userId: consultant1.id
    }
  });

  await prisma.contactLog.create({
    data: {
      customerId: divarCustomer2.id, contactType: ContactType.OUTBOUND_CALL,
      answered: true, contactedPerson: 'نرگس فرهادی',
      summary: 'مشتری علاقه‌مند به خرید آپارتمان ولیعصر',
      customerResponse: 'نیازمند بررسی بیشتر',
      result: 'نیازمند پیگیری',
      userId: consultant1.id
    }
  });

  console.log('✅ Seed data created successfully!');
  console.log(`Users: 5 (admin, manager, 2 consultants, viewer)`);
  console.log(`Regions: 3 (ولیعصر, منظریه, آبرسان)`);
  console.log(`Customers: 9`);
  console.log(`Rental Properties: 10`);
  console.log(`Sale Properties: 10`);
  console.log(`Requirements: 2`);
  console.log(`Contracts: 3 (active, near-end, expired)`);
  console.log(`Follow-ups: 2`);
  console.log(`Notifications: 3`);
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
