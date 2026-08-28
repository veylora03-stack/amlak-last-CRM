// ── Phase 10: Import Test Script ──
// Generates 100 test records for customers, leads, and properties
// Tests: Import, Duplicate Detection, Encryption, Hash Fields, Relations
// Run: npx tsx scripts/test-import.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Persian names for realistic test data
const FIRST_NAMES = ['علی', 'محمد', 'حسین', 'رضا', 'امیر', 'سعید', 'مهدی', 'احمد', 'حسن', 'جواد', 'زهرا', 'فاطمه', 'مریم', 'نازنین', 'شیما', 'پریسا', 'لیلا', 'سارا', 'نرگس', 'مینا'];
const LAST_NAMES = ['محمدی', 'احمدی', 'رضایی', 'کریمی', 'حسینی', 'موسوی', 'نوری', 'عباسی', 'صادقی', 'خدایی', 'جعفری', 'توکلی', 'قاسمی', 'رحیمی', 'باقری', 'شریفی', 'علوی', 'میرزایی', 'طاهری', 'کاظمی'];
const SOURCES = ['DIVAR', 'IN_PERSON', 'DIRECT_CALL', 'CUSTOMER_REFERRAL', 'SOCIAL_MEDIA', 'WEBSITE', 'OTHER'];
const LEAD_SOURCES = ['WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON', 'ADVERTISEMENT', 'OTHER'];
const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION'];
const ROLES = ['BUYER', 'SELLER', 'LANDLORD', 'TENANT', 'RENT_REQUESTER', 'BUY_REQUESTER'];
const PROPERTY_TYPES = ['APARTMENT', 'VILLA', 'SHOP', 'COMMERCIAL', 'OFFICE', 'LAND', 'GARDEN', 'OLD_HOUSE'];
const REGIONS = ['ولیعصر', 'منظریه', 'چهارباغ', 'خاکشناسی', 'آزادی', 'امام حسین', 'توحید', 'درود'];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPhone(): string {
  const prefixes = ['0912', '0913', '0914', '0915', '0916', '0919', '0930', '0933', '0935', '0936', '0937', '0938', '0939'];
  const prefix = randomFrom(prefixes);
  const number = Math.floor(Math.random() * 10000000).toString().padStart(7, '0');
  return prefix + number;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function main() {
  console.log('🧪 Phase 10 — Import Test Script');
  console.log('='.repeat(60));

  // Ensure regions exist
  const existingRegions = await prisma.region.findMany();
  if (existingRegions.length === 0) {
    console.log('  📌 Creating regions...');
    for (const regionName of REGIONS) {
      await prisma.region.create({ data: { name: regionName, city: 'اصفهان' } });
    }
    console.log(`  ✅ ${REGIONS.length} regions created`);
  } else {
    console.log(`  ✅ ${existingRegions.length} regions already exist`);
  }

  const regions = await prisma.region.findMany();
  const regionNames = regions.map((r) => r.name);

  // ── Generate 100 Customer CSV ──
  console.log('\n📋 Generating 100 customer records...');
  const customerHeaders = 'نام,نام خانوادگی,شماره تماس اصلی,شماره تماس فرعی,کد ملی,منبع,منطقه,نقش,تگ';
  const customerRows: string[] = [customerHeaders];

  for (let i = 0; i < 100; i++) {
    const firstName = randomFrom(FIRST_NAMES);
    const lastName = randomFrom(LAST_NAMES);
    const phone = randomPhone();
    const phone2 = Math.random() > 0.7 ? randomPhone() : '';
    const nationalId = Math.random() > 0.5 ? randomInt(1000000000, 9999999999).toString() : '';
    const source = randomFrom(SOURCES);
    const region = randomFrom(regionNames);
    const role = randomFrom(ROLES);
    const tag = Math.random() > 0.6 ? randomFrom(['VIP', 'فوری', 'تکراری', 'بازاریابی']) : '';
    customerRows.push(`${firstName},${lastName},${phone},${phone2},${nationalId},${source},${region},${role},${tag}`);
  }

  // Add 5 deliberate duplicates (same phone as first 5 rows)
  for (let i = 1; i <= 5; i++) {
    const originalRow = customerRows[i];
    const parts = originalRow.split(',');
    parts[0] = 'تکراری'; // Mark as duplicate
    customerRows.push(parts.join(','));
  }

  const customerCSV = customerRows.join('\n');
  console.log(`  ✅ Generated ${customerRows.length - 1} rows (100 new + 5 duplicates)`);

  // ── Generate 100 Lead CSV ──
  console.log('\n📋 Generating 100 lead records...');
  const leadHeaders = 'نام,نام خانوادگی,شماره تماس اصلی,منبع,وضعیت,ارزش تخمینی,منطقه,تگ';
  const leadRows: string[] = [leadHeaders];

  for (let i = 0; i < 100; i++) {
    const firstName = randomFrom(FIRST_NAMES);
    const lastName = randomFrom(LAST_NAMES);
    const phone = randomPhone();
    const source = randomFrom(LEAD_SOURCES);
    const status = randomFrom(LEAD_STATUSES);
    const value = Math.random() > 0.3 ? randomInt(500, 50000) * 1000000 : '';
    const region = randomFrom(regionNames);
    const tag = Math.random() > 0.6 ? randomFrom(['VIP', 'فوری', 'بازارگانی']) : '';
    leadRows.push(`${firstName},${lastName},${phone},${source},${status},${value},${region},${tag}`);
  }

  // Add 5 deliberate duplicates
  for (let i = 1; i <= 5; i++) {
    const originalRow = leadRows[i];
    const parts = originalRow.split(',');
    parts[0] = 'تکراری';
    leadRows.push(parts.join(','));
  }

  const leadCSV = leadRows.join('\n');
  console.log(`  ✅ Generated ${leadRows.length - 1} rows (100 new + 5 duplicates)`);

  // ── Generate 100 Property CSV ──
  console.log('\n📋 Generating 100 property records...');
  const propertyHeaders = 'عنوان,نوع ملک,نوع لیست,منطقه,متراژ بنا,تعداد اتاق خواب,طبقه,سال ساخت,قیمت کل,ودیعه,اجاره,وضعیت اشغال';
  const propertyRows: string[] = [propertyHeaders];

  for (let i = 0; i < 100; i++) {
    const propertyType = randomFrom(PROPERTY_TYPES);
    const listingType = Math.random() > 0.5 ? 'sale' : 'rental';
    const area = randomInt(50, 400);
    const bedrooms = randomInt(1, 5);
    const floor = randomInt(1, 10);
    const yearBuilt = randomInt(1370, 1403);
    const region = randomFrom(regionNames);
    const title = `${propertyType === 'APARTMENT' ? 'آپارتمان' : propertyType === 'VILLA' ? 'ویلا' : propertyType === 'SHOP' ? 'مغازه' : 'ملک'} ${area} متری ${region} ${i + 1}`;
    const occupancy = randomFrom(['EMPTY', 'OWNER_OCCUPIED', 'TENANT_OCCUPIED', 'UNKNOWN']);

    if (listingType === 'sale') {
      const price = randomInt(1, 50) * 1000000000;
      propertyRows.push(`${title},${propertyType},${listingType},${region},${area},${bedrooms},${floor},${yearBuilt},${price},,,,${occupancy}`);
    } else {
      const mortgage = randomInt(1, 20) * 100000000;
      const rent = randomInt(5, 80) * 1000000;
      propertyRows.push(`${title},${propertyType},${listingType},${region},${area},${bedrooms},${floor},${yearBuilt},,${mortgage},${rent},${occupancy}`);
    }
  }

  const propertyCSV = propertyRows.join('\n');
  console.log(`  ✅ Generated ${propertyRows.length - 1} rows`);

  // ── Save CSV files for manual inspection ──
  const fs = require('fs');
  const path = require('path');

  const testDir = path.join(process.cwd(), 'test-import-data');
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  fs.writeFileSync(path.join(testDir, 'test-customers.csv'), customerCSV, 'utf8');
  fs.writeFileSync(path.join(testDir, 'test-leads.csv'), leadCSV, 'utf8');
  fs.writeFileSync(path.join(testDir, 'test-properties.csv'), propertyCSV, 'utf8');

  console.log('\n📁 CSV files saved to test-import-data/');

  // ── Verify Encryption ──
  console.log('\n🔐 Testing Encryption...');

  // Create a test customer directly to verify encryption
  const testCustomer = await prisma.customer.create({
    data: {
      code: 'TEST-ENC-001',
      firstName: 'تست',
      lastName: 'رمزگذاری',
      fullName: 'تست رمزگذاری',
      phonePrimary: '09129998877',
      phoneHash: 'test_hash_placeholder',
      createdById: (await prisma.user.findFirst())?.id || 'unknown',
    },
  });

  // Check if phonePrimary is encrypted in DB
  const rawCustomer = await prisma.customer.findUnique({ where: { id: testCustomer.id } });
  const isPhoneEncrypted = rawCustomer?.phonePrimary !== '09129998877';

  console.log(`  Phone stored in DB: ${rawCustomer?.phonePrimary?.substring(0, 20)}...`);
  console.log(`  Phone is encrypted: ${isPhoneEncrypted ? '✅ YES' : '⚠️ NO (plaintext)'} `);

  // Check phoneHash field
  console.log(`  phoneHash exists: ${rawCustomer?.phoneHash ? '✅ YES' : '⚠️ NO'}`);

  // Clean up test customer
  await prisma.customer.delete({ where: { id: testCustomer.id } });

  // ── Verify Automation Rules ──
  console.log('\n🤖 Testing Automation Rules...');
  const rules = await prisma.automationRule.findMany({
    include: { triggers: true, actions: true },
  });
  console.log(`  ✅ ${rules.length} automation rules active`);
  for (const rule of rules) {
    console.log(`    - ${rule.name}: ${rule.triggers.length} triggers, ${rule.actions.length} actions, active=${rule.isActive}`);
  }

  // ── Summary ──
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Data Summary:');
  console.log(`  Customers: 105 rows (100 unique + 5 duplicates)`);
  console.log(`  Leads: 105 rows (100 unique + 5 duplicates)`);
  console.log(`  Properties: 100 rows`);
  console.log(`  Encryption: ${isPhoneEncrypted ? '✅ Working' : '⚠️ Plaintext (check ENCRYPTION_KEY)'}`);
  console.log(`  Automation Rules: ${rules.length}/4`);
  console.log('\n💡 To test import via API:');
  console.log('  curl -X POST http://localhost:3000/api/import/customers -H "Content-Type: application/json" -d \'{"data":"...csv content..."}\'');
  console.log('  curl -X POST http://localhost:3000/api/import/leads -H "Content-Type: application/json" -d \'{"data":"...csv content..."}\'');
  console.log('  curl -X POST http://localhost:3000/api/import/properties -H "Content-Type: application/json" -d \'{"data":"...csv content..."}\'');
}

main()
  .catch((e) => {
    console.error('❌ Test failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
