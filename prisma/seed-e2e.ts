/**
 * E2E Test Seed Script
 *
 * Seeds the test database with deterministic data for E2E tests.
 * Uses the correct Prisma schema fields.
 */

import { PrismaClient, UserRole, LeadSource, LeadStatus, DealStage, ActivityType, TaskStatus, TaskPriority, CustomerSource, PropertyType, RentalFileStatus, SaleFileStatus, ContractStatus, PaymentMethod, RequirementType, RequirementStatus, NotificationType, ContactType } from '@prisma/client';
import { hash } from 'bcryptjs';
import { createHmac } from 'crypto';

// Mirrors src/lib/encryption.ts hashField — HMAC-SHA256 of the normalized phone,
// using the DECODED 32-byte key (the app passes Buffer.from(key,'hex') to createHmac).
// Needed so phone-based search (searchBy=phone → phoneHash) finds seeded customers.
function phoneHash(phone: string): string {
  const key = Buffer.from(process.env.ENCRYPTION_KEY || '', 'hex');
  return createHmac('sha256', key)
    .update(phone.replace(/\D/g, ''))
    .digest('hex');
}

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding E2E test data...');

  // ── Clean existing data (reverse dependency order) ──
  await prisma.automationExecutionLog.deleteMany();
  await prisma.automationAction.deleteMany();
  await prisma.automationTrigger.deleteMany();
  await prisma.automationRule.deleteMany();
  await prisma.task.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.dealStageHistory.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.leadScoreHistory.deleteMany();
  await prisma.leadTag.deleteMany();
  await prisma.lead.deleteMany();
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

  console.log('  ✅ Existing data cleaned');

  // ── Create Users ──
  const admin = await prisma.user.create({
    data: { email: 'admin@crm.ir', password: await hash('admin123', 12), name: 'مدیر سیستم', role: UserRole.ADMIN, isActive: true, mustChangePassword: false },
  });
  const manager = await prisma.user.create({
    data: { email: 'manager@crm.ir', password: await hash('manager123', 12), name: 'مدیر فروش', role: UserRole.MANAGER, isActive: true, mustChangePassword: false },
  });
  const consultant = await prisma.user.create({
    data: { email: 'consultant@crm.ir', password: await hash('consultant123', 12), name: 'مشاور املاک', role: UserRole.CONSULTANT, isActive: true, mustChangePassword: false },
  });
  const viewer = await prisma.user.create({
    data: { email: 'viewer@crm.ir', password: await hash('viewer123', 12), name: 'ناظر', role: UserRole.VIEWER, isActive: true, mustChangePassword: false },
  });

  console.log('  ✅ Users created');

  // ── Create Regions ──
  const region1 = await prisma.region.create({
    data: { name: 'ولیعصر', city: 'اصفهان' },
  });
  const region2 = await prisma.region.create({
    data: { name: 'منظریه', city: 'اصفهان' },
  });

  // ── Create Neighborhoods ──
  const n1 = await prisma.neighborhood.create({ data: { name: 'چهارباغ بالا', regionId: region1.id } });
  const n2 = await prisma.neighborhood.create({ data: { name: 'خیابان ولیعصر', regionId: region1.id } });
  const n3 = await prisma.neighborhood.create({ data: { name: 'منظریه شمالی', regionId: region2.id } });

  console.log('  ✅ Regions & neighborhoods created');

  // ── Create Customers ──
  const customers = await Promise.all([
    prisma.customer.create({ data: { code: 'CU-001', firstName: 'رضا', lastName: 'محمدی', fullName: 'رضا محمدی', phonePrimary: '09131234567', phoneHash: phoneHash('09131234567'), importance: 4, cooperationStatus: 'COOPERATIVE', regionId: region1.id, source: { create: { source: CustomerSource.DIRECT_CALL } }, createdById: admin.id } }),
    prisma.customer.create({ data: { code: 'CU-002', firstName: 'زهرا', lastName: 'احمدی', fullName: 'زهرا احمدی', phonePrimary: '09137654321', phoneHash: phoneHash('09137654321'), importance: 5, cooperationStatus: 'NEUTRAL', source: { create: { source: CustomerSource.WEBSITE } }, createdById: manager.id } }),
    prisma.customer.create({ data: { code: 'CU-003', firstName: 'علی', lastName: 'حسینی', fullName: 'علی حسینی', phonePrimary: '09131112233', phoneHash: phoneHash('09131112233'), importance: 3, cooperationStatus: 'PENDING', regionId: region2.id, source: { create: { source: CustomerSource.CUSTOMER_REFERRAL } }, createdById: consultant.id } }),
    prisma.customer.create({ data: { code: 'CU-004', firstName: 'مریم', lastName: 'کریمی', fullName: 'مریم کریمی', phonePrimary: '09134445566', phoneHash: phoneHash('09134445566'), importance: 2, cooperationStatus: 'UNCOOPERATIVE', source: { create: { source: CustomerSource.DIVAR } }, createdById: consultant.id } }),
    prisma.customer.create({ data: { code: 'CU-005', firstName: 'حسین', lastName: 'رضایی', fullName: 'حسین رضایی', phonePrimary: '09137778899', phoneHash: phoneHash('09137778899'), importance: 1, source: { create: { source: CustomerSource.IN_PERSON } }, createdById: manager.id } }),
  ]);

  console.log('  ✅ Customers created');

  // ── Create Properties ──
  const properties = await Promise.all([
    prisma.property.create({
      data: {
        code: 'PR-001',
        title: 'آپارتمان ولیعصر ۱۲۰ متر',
        propertyType: PropertyType.APARTMENT,
        address: 'اصفهان، ولیعصر، چهارباغ بالا',
        regionId: region1.id,
        neighborhoodId: n1.id,
        buildingArea: 120,
        floor: 3,
        totalFloors: 6,
        bedrooms: 2,
        yearBuilt: 1398,
        hasParking: true,
        hasElevator: true,
        landlordId: customers[3].id, // مریم کریمی — همان مالک قراردادهای CT-001/CT-004
        consultantId: consultant.id,
        createdById: admin.id,
        rentalInfo: { create: { mortgageAmount: 5000000000n, rentAmount: 15000000n, fileStatus: RentalFileStatus.AVAILABLE } },
      },
    }),
    prisma.property.create({
      data: {
        code: 'PR-002',
        title: 'ویلای منظریه ۳۰۰ متر',
        propertyType: PropertyType.VILLA,
        listingType: 'sale',
        address: 'اصفهان، منظریه، منظریه شمالی',
        regionId: region2.id,
        neighborhoodId: n3.id,
        buildingArea: 300,
        floor: 1,
        totalFloors: 2,
        bedrooms: 4,
        yearBuilt: 1395,
        hasParking: true,
        hasBalcony: true,
        landlordId: customers[2].id, // علی حسینی — همان مالک قراردادهای CT-002/CT-005
        consultantId: manager.id,
        createdById: manager.id,
        saleInfo: { create: { totalPrice: 16000000000n, pricePerSqm: 53000000n, fileStatus: SaleFileStatus.AVAILABLE } },
      },
    }),
    prisma.property.create({
      data: {
        code: 'PR-003',
        title: 'مغازه چهارباغ ۸۰ متر',
        propertyType: PropertyType.SHOP,
        address: 'اصفهان، ولیعصر',
        regionId: region1.id,
        neighborhoodId: n2.id,
        buildingArea: 80,
        floor: 1,
        totalFloors: 1,
        yearBuilt: 1390,
        landlordId: customers[0].id, // رضا محمدی — همان مالک قرارداد CT-003
        consultantId: consultant.id,
        createdById: consultant.id,
        rentalInfo: { create: { mortgageAmount: 8000000000n, rentAmount: 25000000n, fileStatus: RentalFileStatus.AVAILABLE } },
      },
    }),
    prisma.property.create({
      data: {
        code: 'PR-004',
        title: 'آپارتمان فروشی ولیعصر ۱۲۰ متر',
        propertyType: PropertyType.APARTMENT,
        listingType: 'sale',
        address: 'اصفهان، ولیعصر، چهارباغ بالا',
        regionId: region1.id,
        neighborhoodId: n1.id,
        buildingArea: 120,
        floor: 4,
        totalFloors: 6,
        bedrooms: 2,
        yearBuilt: 1400,
        hasParking: true,
        hasElevator: true,
        landlordId: customers[4].id, // حسین رضایی
        consultantId: consultant.id,
        createdById: consultant.id,
        saleInfo: { create: { totalPrice: 8500000000n, pricePerSqm: 71000000n, fileStatus: SaleFileStatus.AVAILABLE } },
      },
    }),
    prisma.property.create({
      data: {
        code: 'PR-005',
        title: 'آپارتمان فروشی منظریه ۱۸۰ متر',
        propertyType: PropertyType.APARTMENT,
        listingType: 'sale',
        address: 'اصفهان، منظریه، منظریه شمالی',
        regionId: region2.id,
        neighborhoodId: n3.id,
        buildingArea: 180,
        floor: 2,
        totalFloors: 4,
        bedrooms: 3,
        yearBuilt: 1402,
        hasParking: true,
        hasElevator: true,
        hasBalcony: true,
        landlordId: customers[1].id, // زهرا احمدی
        consultantId: manager.id,
        createdById: manager.id,
        saleInfo: { create: { totalPrice: 15000000000n, pricePerSqm: 83000000n, fileStatus: SaleFileStatus.AVAILABLE } },
      },
    }),
  ]);

  console.log('  ✅ Properties created');

  // ── Create Leads ──
  const leads = await Promise.all([
    prisma.lead.create({
      data: { code: 'LD-001', firstName: 'سعید', lastName: 'موسوی', fullName: 'سعید موسوی', phonePrimary: '09132223344', source: LeadSource.WEBSITE, status: LeadStatus.NEW, score: 30, estimatedValue: 5000000000n, assignedUserId: consultant.id, regionId: region1.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-002', firstName: 'فاطمه', lastName: 'نوری', fullName: 'فاطمه نوری', phonePrimary: '09135556677', email: 'fatemeh@example.com', source: LeadSource.REFERRAL, status: LeadStatus.CONTACTED, score: 50, estimatedValue: 8000000000n, assignedUserId: consultant.id, regionId: region2.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-003', firstName: 'محمد', lastName: 'عباسی', fullName: 'محمد عباسی', phonePrimary: '09138889900', source: LeadSource.DIVAR, status: LeadStatus.QUALIFIED, score: 70, estimatedValue: 12000000000n, assignedUserId: consultant.id, regionId: region1.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-004', firstName: 'نازنین', lastName: 'صادقی', fullName: 'نازنین صادقی', phonePrimary: '09131112233', email: 'nazanin@example.com', source: LeadSource.SOCIAL_MEDIA, status: LeadStatus.NEGOTIATION, score: 80, estimatedValue: 15000000000n, assignedUserId: consultant.id, regionId: region2.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-005', firstName: 'امیر', lastName: 'جعفری', fullName: 'امیر جعفری', phonePrimary: '09134445566', source: LeadSource.DIRECT_CALL, status: LeadStatus.NEGOTIATION, score: 85, estimatedValue: 10000000000n, assignedUserId: consultant.id, regionId: region1.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-006', firstName: 'لیلا', lastName: 'خدایی', fullName: 'لیلا خدایی', phonePrimary: '09137778899', email: 'leila@example.com', source: LeadSource.EMAIL, status: LeadStatus.WON, score: 100, estimatedValue: 7000000000n, assignedUserId: consultant.id, customerId: customers[0].id, regionId: region2.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-007', firstName: 'حسن', lastName: 'رحیمی', fullName: 'حسن رحیمی', phonePrimary: '09130001122', source: LeadSource.COLD_CALL, status: LeadStatus.LOST, score: 20, estimatedValue: 3000000000n, assignedUserId: consultant.id, regionId: region1.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-008', firstName: 'پریسا', lastName: 'توکلی', fullName: 'پریسا توکلی', phonePrimary: '09139998877', email: 'parisa@example.com', source: LeadSource.IN_PERSON, status: LeadStatus.NEW, score: 10, estimatedValue: 6000000000n, assignedUserId: manager.id, regionId: region2.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-009', firstName: 'مهدی', lastName: 'عباسی', fullName: 'مهدی عباسی', phonePrimary: '09131112244', source: LeadSource.ADVERTISEMENT, status: LeadStatus.CONTACTED, score: 40, estimatedValue: 4000000000n, assignedUserId: manager.id, regionId: region1.id },
    }),
    prisma.lead.create({
      data: { code: 'LD-010', firstName: 'شیما', lastName: 'قاسمی', fullName: 'شیما قاسمی', phonePrimary: '09132224455', email: 'shima@example.com', source: LeadSource.OTHER, status: LeadStatus.ARCHIVED, score: 5, estimatedValue: 2000000000n, assignedUserId: consultant.id, regionId: region2.id },
    }),
  ]);

  // Add tags to some leads
  await prisma.leadTag.createMany({
    data: [
      { leadId: leads[0].id, tag: 'VIP' },
      { leadId: leads[0].id, tag: 'فوری' },
      { leadId: leads[2].id, tag: 'بازارگانی' },
      { leadId: leads[3].id, tag: 'VIP' },
      { leadId: leads[4].id, tag: 'فوری' },
    ],
  });

  // Add score history for some leads
  await prisma.leadScoreHistory.createMany({
    data: [
      { leadId: leads[0].id, oldScore: 0, newScore: 30, reason: 'Initial score' },
      { leadId: leads[2].id, oldScore: 30, newScore: 70, reason: 'Qualified' },
      { leadId: leads[3].id, oldScore: 70, newScore: 80, reason: 'Proposal sent' },
    ],
  });

  console.log('  ✅ Leads created');

  // ── Create Deals ──
  const deals = await Promise.all([
    prisma.deal.create({
      data: { code: 'DL-001', title: 'آپارتمان ولیعصر - سعید موسوی', stage: DealStage.QUALIFICATION, value: 5000000000n, probability: 20, leadId: leads[0].id, assignedUserId: consultant.id },
    }),
    prisma.deal.create({
      data: { code: 'DL-002', title: 'ویلای منظریه - فاطمه نوری', stage: DealStage.PROPOSAL, value: 8000000000n, probability: 50, leadId: leads[1].id, assignedUserId: consultant.id },
    }),
    prisma.deal.create({
      data: { code: 'DL-003', title: 'آپارتمان محمد عباسی', stage: DealStage.NEGOTIATION, value: 12000000000n, probability: 70, leadId: leads[2].id, assignedUserId: consultant.id, customerId: customers[2].id },
    }),
    prisma.deal.create({
      data: { code: 'DL-004', title: 'ویلای نازنین صادقی', stage: DealStage.CLOSING, value: 15000000000n, probability: 90, leadId: leads[3].id, assignedUserId: consultant.id, customerId: customers[2].id },
    }),
    prisma.deal.create({
      data: { code: 'DL-005', title: 'مغازه امیر جعفری', stage: DealStage.QUALIFICATION, value: 10000000000n, probability: 15, leadId: leads[4].id, assignedUserId: consultant.id },
    }),
    prisma.deal.create({
      data: { code: 'DL-006', title: 'قرارداد لیلا خدایی', stage: DealStage.WON, value: 7000000000n, probability: 100, leadId: leads[5].id, assignedUserId: consultant.id, customerId: customers[0].id },
    }),
    prisma.deal.create({
      data: { code: 'DL-007', title: 'قرارداد حسن رحیمی', stage: DealStage.LOST, value: 3000000000n, probability: 0, leadId: leads[6].id, assignedUserId: consultant.id },
    }),
    prisma.deal.create({
      data: { code: 'DL-008', title: 'آپارتمان پریسا توکلی', stage: DealStage.PROPOSAL, value: 6000000000n, probability: 40, leadId: leads[7].id, assignedUserId: manager.id },
    }),
  ]);

  // Deal stage history
  await prisma.dealStageHistory.createMany({
    data: [
      { dealId: deals[0].id, newStage: DealStage.QUALIFICATION, changedBy: consultant.id, note: 'Deal created' },
      { dealId: deals[1].id, oldStage: DealStage.QUALIFICATION, newStage: DealStage.PROPOSAL, changedBy: consultant.id, note: 'Proposal sent' },
      { dealId: deals[2].id, oldStage: DealStage.PROPOSAL, newStage: DealStage.NEGOTIATION, changedBy: consultant.id, note: 'Negotiation started' },
      { dealId: deals[3].id, oldStage: DealStage.NEGOTIATION, newStage: DealStage.CLOSING, changedBy: consultant.id, note: 'Moving to closing' },
      { dealId: deals[5].id, oldStage: DealStage.CLOSING, newStage: DealStage.WON, changedBy: consultant.id, note: 'Deal won!' },
      { dealId: deals[6].id, oldStage: DealStage.NEGOTIATION, newStage: DealStage.LOST, changedBy: consultant.id, note: 'Deal lost' },
    ],
  });

  console.log('  ✅ Deals created');

  // ── Create Activities ──
  const activities = await Promise.all([
    prisma.activity.create({
      data: { type: ActivityType.CALL, subject: 'تماس اولیه با سعید موسوی', description: 'مشتری علاقه‌مند به آپارتمان ولیعصر', userId: consultant.id, leadId: leads[0].id, startDate: new Date('2025-01-15T10:00:00Z'), duration: 15 },
    }),
    prisma.activity.create({
      data: { type: ActivityType.MEETING, subject: 'جلسه با فاطمه نوری', description: 'بازدید از ویلای منظریه', userId: consultant.id, leadId: leads[1].id, dealId: deals[1].id, startDate: new Date('2025-01-16T14:00:00Z'), duration: 60, location: 'منظریه شمالی' },
    }),
    prisma.activity.create({
      data: { type: ActivityType.NOTE, subject: 'یادداشت محمد عباسی', description: 'مشتری درخواست تخفیف کرده', userId: consultant.id, leadId: leads[2].id, dealId: deals[2].id, startDate: new Date('2025-01-17T09:00:00Z') },
    }),
    prisma.activity.create({
      data: { type: ActivityType.EMAIL, subject: 'ارسال پیشنهاد به نازنین صادقی', description: 'پیشنهاد قیمت و شرایط', userId: consultant.id, leadId: leads[3].id, dealId: deals[3].id, startDate: new Date('2025-01-18T11:00:00Z') },
    }),
    prisma.activity.create({
      data: { type: ActivityType.CALL, subject: 'پیگیری امیر جعفری', description: 'مشتری در حال بررسی', userId: consultant.id, leadId: leads[4].id, dealId: deals[4].id, startDate: new Date('2025-01-19T16:00:00Z'), duration: 10 },
    }),
    prisma.activity.create({
      data: { type: ActivityType.MEETING, subject: 'امضای قرارداد لیلا خدایی', description: 'قرارداد نهایی امضا شد', userId: consultant.id, leadId: leads[5].id, dealId: deals[5].id, customerId: customers[0].id, startDate: new Date('2025-01-20T10:00:00Z'), duration: 90, isCompleted: true, completedAt: new Date('2025-01-20T11:30:00Z'), location: 'دفتر مرکزی' },
    }),
    prisma.activity.create({
      data: { type: ActivityType.NOTE, subject: 'دلیل از دست دادن حسن رحیمی', description: 'قیمت رقیب پایین‌تر بود', userId: consultant.id, leadId: leads[6].id, dealId: deals[6].id, startDate: new Date('2025-01-21T09:00:00Z') },
    }),
    prisma.activity.create({
      data: { type: ActivityType.CALL, subject: 'تماس با پریسا توکلی', description: 'معرفی املاک جدید', userId: manager.id, leadId: leads[7].id, dealId: deals[7].id, startDate: new Date('2025-01-22T13:00:00Z'), duration: 20 },
    }),
    prisma.activity.create({
      data: { type: ActivityType.NOTE, subject: 'یادداشت رضا محمدی', description: 'مشتری قدیمی، بازگشت برای خرید', userId: admin.id, customerId: customers[0].id, startDate: new Date('2025-01-23T10:00:00Z') },
    }),
    prisma.activity.create({
      data: { type: ActivityType.MEETING, subject: 'جلسه مشاوره زهرا احمدی', description: 'بررسی نیازهای مشتری', userId: manager.id, customerId: customers[1].id, startDate: new Date('2025-01-24T15:00:00Z'), duration: 45 },
    }),
  ]);

  console.log('  ✅ Activities created');

  // ── Create Tasks ──
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const tasks = await Promise.all([
    prisma.task.create({
      data: { title: 'پیگیری لید سعید موسوی', description: 'تماس مجدد برای رزرو بازدید', status: TaskStatus.TODO, priority: TaskPriority.HIGH, dueDate: tomorrow, assignedUserId: consultant.id, createdById: manager.id, leadId: leads[0].id, dealId: deals[0].id },
    }),
    prisma.task.create({
      data: { title: 'ارسال پیشنهاد قیمت فاطمه نوری', description: 'تهیه و ارسال پیشنهاد رسمی', status: TaskStatus.IN_PROGRESS, priority: TaskPriority.HIGH, dueDate: tomorrow, assignedUserId: consultant.id, createdById: consultant.id, leadId: leads[1].id, dealId: deals[1].id },
    }),
    prisma.task.create({
      data: { title: 'بازدید ملک با محمد عباسی', description: 'بازدید از آپارتمان ولیعصر', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM, dueDate: nextWeek, assignedUserId: consultant.id, createdById: consultant.id, leadId: leads[2].id, dealId: deals[2].id },
    }),
    prisma.task.create({
      data: { title: 'مذاکره نهایی نازنین صادقی', description: 'توافق نهایی روی شرایط', status: TaskStatus.TODO, priority: TaskPriority.URGENT, dueDate: tomorrow, assignedUserId: consultant.id, createdById: manager.id, leadId: leads[3].id, dealId: deals[3].id },
    }),
    prisma.task.create({
      data: { title: 'بررسی تخفیف امیر جعفری', description: 'بررسی امکان تخفیف با مدیریت', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM, dueDate: nextWeek, assignedUserId: consultant.id, createdById: consultant.id, leadId: leads[4].id, dealId: deals[4].id },
    }),
    prisma.task.create({
      data: { title: 'اقدامات پس از فروش لیلا خدایی', description: 'ارسال قرارداد و فاکتور', status: TaskStatus.DONE, priority: TaskPriority.HIGH, dueDate: yesterday, assignedUserId: consultant.id, createdById: admin.id, leadId: leads[5].id, dealId: deals[5].id, completedAt: new Date() },
    }),
    prisma.task.create({
      data: { title: 'بازاریابی مجدد حسن رحیمی', description: 'بررسی امکان بازگشت مشتری', status: TaskStatus.CANCELLED, priority: TaskPriority.LOW, dueDate: yesterday, assignedUserId: consultant.id, createdById: consultant.id, leadId: leads[6].id, dealId: deals[6].id },
    }),
    prisma.task.create({
      data: { title: 'تهیه گزارش فروش هفتگی', description: 'جمع‌آوری آمار و گزارش', status: TaskStatus.TODO, priority: TaskPriority.MEDIUM, dueDate: nextWeek, assignedUserId: manager.id, createdById: admin.id },
    }),
  ]);

  console.log('  ✅ Tasks created');

  // ── Extra regions & neighborhoods (more filter options) ──
  const region3 = await prisma.region.create({ data: { name: 'ملک‌شهر', city: 'اصفهان' } });
  const region4 = await prisma.region.create({ data: { name: 'خیابان نظر', city: 'اصفهان' } });
  const n4 = await prisma.neighborhood.create({ data: { name: 'ملک‌شهر فاز ۲', regionId: region3.id } });
  const n5 = await prisma.neighborhood.create({ data: { name: 'نظر غربی', regionId: region4.id } });

  console.log('  ✅ Extra regions & neighborhoods created');

  // ── Divar & internal customer profiles (مشتریان دیوار / داخلی) ──
  const divarCustomer1 = await prisma.customer.create({
    data: { code: 'CU-006', firstName: 'سارا', lastName: 'محمدی', fullName: 'سارا محمدی', phonePrimary: '09136667788', phoneHash: phoneHash('09136667788'), source: { create: { source: CustomerSource.DIVAR } }, createdById: consultant.id,
      divarInfo: { create: { divarAdCode: 'V-88231', divarAdTitle: 'اجاره آپارتمان ۹۰ متری ملک‌شهر', entryDate: new Date(now.getTime() - 2 * 86400000), contacted: false, smsSent: true, firstContactMethod: 'پیامک', cooperationType: 'اجاره', consultantId: consultant.id, nextFollowUpDate: tomorrow } }, regionId: region3.id },
  });
  const divarCustomer2 = await prisma.customer.create({
    data: { code: 'CU-007', firstName: 'امید', lastName: 'کاظمی', fullName: 'امید کاظمی', phonePrimary: '09133334455', phoneHash: phoneHash('09133334455'), source: { create: { source: CustomerSource.DIVAR } }, createdById: consultant.id,
      divarInfo: { create: { divarAdCode: 'V-77210', divarAdTitle: 'فروش ویلای منظریه', entryDate: new Date(now.getTime() - 7 * 86400000), contacted: true, smsSent: true, firstContactMethod: 'تماس تلفنی', cooperationOffered: true, cooperationResult: 'پذیرفت', cooperationType: 'فروش', consultantId: consultant.id } } },
  });
  await prisma.customer.update({
    where: { id: customers[4].id },
    data: { internalInfo: { create: { visitReason: 'مشاوره خرید آپارتمان', visitResult: 'معرفی ۲ ملک، پیگیری بعدی', visitDate: new Date(now.getTime() - 3 * 86400000), nextFollowUpDate: tomorrow, consultantId: manager.id } } },
  });
  console.log('  ✅ Divar & internal customers created');

  // ── Rental Contracts (قراردادهای اجاره) ──
  const day = 86400000;
  const contracts = await Promise.all([
    prisma.rentalContract.create({
      data: { code: 'CT-001', propertyId: properties[0].id, landlordId: customers[3].id, tenantId: customers[0].id, consultantId: consultant.id, createdById: admin.id,
        startDate: new Date(now.getTime() - 300 * day), endDate: new Date(now.getTime() + 60 * day), durationMonths: 12,
        mortgageAmount: 5000000000n, rentAmount: 15000000n, paymentMethod: PaymentMethod.BANK_TRANSFER,
        conditions: 'ودیعه ۵۰۰ میلیون، اجاره ماهانه ۱۵ میلیون', status: ContractStatus.ACTIVE } }),
    prisma.rentalContract.create({
      data: { code: 'CT-002', propertyId: properties[1].id, landlordId: customers[2].id, tenantId: customers[1].id, consultantId: consultant.id, createdById: manager.id,
        startDate: new Date(now.getTime() - 120 * day), endDate: new Date(now.getTime() + 300 * day), durationMonths: 12,
        mortgageAmount: 15000000000n, rentAmount: 40000000n, paymentMethod: PaymentMethod.CASH,
        conditions: 'ودیعه ۱٫۵ میلیارد، اجاره ۴۰ میلیون', status: ContractStatus.ACTIVE } }),
    prisma.rentalContract.create({
      data: { code: 'CT-003', propertyId: properties[2].id, landlordId: customers[0].id, tenantId: customers[4].id, consultantId: consultant.id, createdById: consultant.id,
        startDate: new Date(now.getTime() - 340 * day), endDate: new Date(now.getTime() + 10 * day), durationMonths: 12,
        mortgageAmount: 8000000000n, rentAmount: 25000000n, paymentMethod: PaymentMethod.CHECK,
        conditions: 'در حال مذاکره برای تمدید', status: ContractStatus.NEAR_END } }),
    prisma.rentalContract.create({
      data: { code: 'CT-004', propertyId: properties[0].id, landlordId: customers[3].id, tenantId: customers[2].id, consultantId: consultant.id, createdById: admin.id,
        startDate: new Date(now.getTime() - 400 * day), endDate: new Date(now.getTime() - 5 * day), durationMonths: 12,
        mortgageAmount: 4000000000n, rentAmount: 12000000n, paymentMethod: PaymentMethod.BANK_TRANSFER,
        conditions: 'مستأجر تخلیه کرد', status: ContractStatus.EXPIRED } }),
    prisma.rentalContract.create({
      data: { code: 'CT-005', propertyId: properties[1].id, landlordId: customers[2].id, tenantId: customers[4].id, consultantId: manager.id, createdById: manager.id,
        startDate: new Date(now.getTime() - 200 * day), endDate: new Date(now.getTime() + 150 * day), durationMonths: 12,
        mortgageAmount: 16000000000n, rentAmount: 42000000n, paymentMethod: PaymentMethod.CARD,
        conditions: 'تمدید شد — افزایش ۵٪ اجاره', status: ContractStatus.EXTENDED, isExtended: true } }),
  ]);

  // ── Follow-ups (پیگیری‌ها) ──
  const followups = await Promise.all([
    prisma.followUp.create({ data: { customerId: customers[0].id, type: 'CALL', description: 'تماس برای تمدید قرارداد CT-001', dueDate: new Date(now.getTime() + 2 * 3600000), completed: false, userId: consultant.id } }),
    prisma.followUp.create({ data: { customerId: customers[1].id, type: 'MEETING', description: 'جلسه بررسی ملک جدید', dueDate: tomorrow, completed: false, userId: consultant.id } }),
    prisma.followUp.create({ data: { customerId: customers[2].id, type: 'CALL', description: 'پیگیری درخواست خرید REQ-002', dueDate: yesterday, completed: false, userId: consultant.id } }),
    prisma.followUp.create({ data: { customerId: customers[3].id, type: 'SMS', description: 'پیامک مناسبت‌ها', dueDate: new Date(now.getTime() - 2 * day), completed: true, completedAt: new Date(now.getTime() - 2 * day + 3600000), userId: manager.id } }),
    prisma.followUp.create({ data: { contractId: contracts[2].id, customerId: customers[4].id, type: 'CALL', description: 'تماس با موجر برای تمدید CT-003', dueDate: new Date(now.getTime() + 2 * day), completed: false, contactedPerson: 'موجر', wasAnswered: true, callResult: 'در حال بررسی', userId: consultant.id } }),
    prisma.followUp.create({ data: { customerId: customers[4].id, type: 'CALL', description: 'پیگیری عادی', dueDate: new Date(now.getTime() + 7 * day), completed: false, userId: manager.id } }),
  ]);

  // ── Requirements (درخواست‌های مشتریان) ──
  const requirements = await Promise.all([
    prisma.customerRequirement.create({
      data: { code: 'REQ-001', customerId: customers[1].id, requirementType: RequirementType.RENT, propertyType: PropertyType.APARTMENT,
        minArea: 100, maxArea: 150, minBedrooms: 2, maxBedrooms: 3, minMortgage: 0n, maxMortgage: 5000000000n, maxRent: 20000000n,
        parkingRequired: true, elevatorRequired: true, urgency: 5, deadline: new Date(now.getTime() + 5 * day), deadlineReason: 'مهلت نقل مکان',
        status: RequirementStatus.NEW, consultantId: consultant.id,
        regions: { create: [{ regionId: region1.id }] }, neighborhoods: { create: [{ neighborhoodId: n1.id }] } } }),
    prisma.customerRequirement.create({
      data: { code: 'REQ-002', customerId: customers[2].id, requirementType: RequirementType.BUY, propertyType: PropertyType.VILLA,
        minArea: 200, maxArea: 350, minBedrooms: 3, maxBedrooms: 5, maxBuyBudget: 20000000000n,
        parkingRequired: true, elevatorRequired: false, balconyRequired: true, urgency: 8, deadline: new Date(now.getTime() - 2 * day), deadlineReason: 'تصمیم به خرید تا پایان ماه',
        status: RequirementStatus.UNDER_REVIEW, consultantId: consultant.id,
        regions: { create: [{ regionId: region2.id }] }, neighborhoods: { create: [{ neighborhoodId: n3.id }] } } }),
    prisma.customerRequirement.create({
      data: { code: 'REQ-003', customerId: customers[0].id, requirementType: RequirementType.RENT, propertyType: PropertyType.APARTMENT,
        minArea: 60, maxArea: 100, minBedrooms: 1, maxBedrooms: 2, maxMortgage: 8000000000n, maxRent: 30000000n,
        parkingRequired: true, urgency: 2, deadline: new Date(now.getTime() + 30 * day),
        status: RequirementStatus.MATCH_FOUND, consultantId: consultant.id,
        regions: { create: [{ regionId: region1.id }] }, neighborhoods: { create: [{ neighborhoodId: n2.id }] },
        requiredAmenities: { create: [{ amenity: 'پارکینگ' }, { amenity: 'آسانسور' }] } } }),
  ]);

  // ── Property matches (پیشنهادهای ملک) ──
  await prisma.propertyMatch.createMany({
    data: [
      { requirementId: requirements[0].id, propertyId: properties[0].id, matchScore: 92, matchedCriteria: 'متراژ، خواب، منطقه', status: 'proposed' },
      { requirementId: requirements[1].id, propertyId: properties[1].id, matchScore: 88, matchedCriteria: 'ویلا، متراژ، منطقه', status: 'proposed' },
      { requirementId: requirements[2].id, propertyId: properties[0].id, matchScore: 85, matchedCriteria: 'متراژ، رهن', status: 'proposed' },
      { requirementId: requirements[2].id, propertyId: properties[2].id, matchScore: 70, matchedCriteria: 'منطقه، رهن', unmatchedCriteria: 'متراژ', status: 'proposed' },
    ],
  });

  // ── Contact logs (لاگ تماس‌ها) ──
  await prisma.contactLog.createMany({
    data: [
      { customerId: customers[0].id, date: new Date(now.getTime() - 3 * day), contactType: ContactType.OUTBOUND_CALL, answered: true, contactedPerson: 'رضا محمدی', summary: 'علاقه‌مند به تمدید قرارداد', nextFollowUpDate: tomorrow, userId: consultant.id },
      { customerId: customers[1].id, date: new Date(now.getTime() - 1 * day), contactType: ContactType.INBOUND_CALL, answered: true, contactedPerson: 'زهرا احمدی', summary: 'درخواست بازدید ملک', result: 'بازدید پنجشنبه', nextFollowUpDate: tomorrow, userId: consultant.id },
      { customerId: customers[2].id, date: new Date(now.getTime() - 2 * day), contactType: ContactType.SMS, answered: false, summary: 'ارسال لیست املاک جدید', userId: manager.id },
      { customerId: customers[3].id, date: new Date(now.getTime() - 5 * day), contactType: ContactType.IN_PERSON, answered: true, contactedPerson: 'مریم کریمی', summary: 'جلسه حضوری، بررسی ودیعه', nextAction: 'ارسال پیش‌قرارداد', userId: consultant.id },
    ],
  });

  // ── Notifications (اعلان‌ها) ──
  await prisma.notification.createMany({
    data: [
      { userId: consultant.id, type: NotificationType.CONTRACT_NEAR_END, title: 'سررسید قرارداد CT-003', message: 'قرارداد مغازه چهارباغ تا ۱۰ روز دیگر به پایان می‌رسد', relatedId: contracts[2].id, isRead: false },
      { userId: consultant.id, type: NotificationType.FOLLOWUP_TODAY, title: 'پیگیری امروز', message: 'تماس با رضا محمدی برای تمدید قرارداد', relatedId: followups[0].id, isRead: false },
      { userId: consultant.id, type: NotificationType.PROPERTY_MATCHED, title: 'ملک جدید برای REQ-003', message: '۲ ملک با درخواست رضا محمدی تطبیق داده شد', relatedId: requirements[2].id, isRead: false },
      { userId: consultant.id, type: NotificationType.REQUEST_NEAR_DEADLINE, title: 'مهلت REQ-002 گذشته', message: 'مهلت درخواست خرید علی حسینی گذشته است', relatedId: requirements[1].id, isRead: true },
      { userId: admin.id, type: NotificationType.CONTRACT_NEAR_END, title: 'سررسید قرارداد CT-003', message: 'قرارداد مغازه چهارباغ نزدیک به پایان است', relatedId: contracts[2].id, isRead: false },
      { userId: admin.id, type: NotificationType.FOLLOWUP_TODAY, title: 'پیگیری امروز', message: '۲ پیگیری برای امروز برنامه‌ریزی شده', isRead: true },
      { userId: manager.id, type: NotificationType.FOLLOWUP_OVERDUE, title: 'پیگیری معوق', message: 'پیگیری علی حسینی دیروز انجام نشده', relatedId: followups[2].id, isRead: false },
    ],
  });

  // ── App settings (تنظیمات) ──
  await prisma.appSetting.createMany({
    data: [
      { key: 'COMPANY_NAME', value: 'املاک آریا' },
      { key: 'DEFAULT_CURRENCY', value: 'تومان' },
      { key: 'DEFAULT_LANGUAGE', value: 'fa' },
      { key: 'DEFAULT_TIMEZONE', value: 'Asia/Tehran' },
      { key: 'NOTIFICATION_CONTRACT_NEAR_END_DAYS', value: '30' },
      { key: 'NOTIFICATION_REQUIREMENT_DEADLINE_DAYS', value: '7' },
      { key: 'PROPERTY_CODE_PREFIX', value: 'PR' },
      { key: 'CUSTOMER_CODE_PREFIX', value: 'CU' },
      { key: 'REQUIREMENT_CODE_PREFIX', value: 'REQ' },
      { key: 'CONTRACT_CODE_PREFIX', value: 'CT' },
      { key: 'PAGINATION_DEFAULT_PAGE_SIZE', value: '20' },
      { key: 'PAGINATION_MAX_PAGE_SIZE', value: '100' },
      { key: 'AUTO_MATCH_ENABLED', value: 'true' },
      { key: 'AUTO_MATCH_SCORE_THRESHOLD', value: '70' },
      { key: 'DASHBOARD_CACHE_TTL_MINUTES', value: '5' },
      { key: 'FILE_UPLOAD_MAX_SIZE_MB', value: '10' },
    ],
  });

  console.log('  ✅ Contracts, followups, requirements, matches, notifications, contact logs & settings created');

  console.log('\n🎉 E2E test data seeded successfully!');
  console.log('  Users: 4 (ADMIN, MANAGER, CONSULTANT, VIEWER)');
  console.log('  Regions: 2');
  console.log('  Customers: 5');
  console.log('  Properties: 3');
  console.log('  Leads: 10');
  console.log('  Deals: 8');
  console.log('  Activities: 10');
  console.log('  Tasks: 8');
  console.log('  Contracts: 5');
  console.log('  Followups: 6');
  console.log('  Requirements: 3');
  console.log('  PropertyMatches: 4');
  console.log('  Notifications: 7');
  console.log('  ContactLogs: 4');
  console.log('  AppSettings: 16');
}

main()
  .catch((e) => {
    console.error('❌ E2E seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
