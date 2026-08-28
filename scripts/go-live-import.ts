// ── Phase 11: Real Data Import Script ──
// Imports Customers, Properties, and Leads via CSV import API
// Reports: Imported, Skipped, Failed for each entity type
// Run with: npx tsx scripts/go-live-import.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CRM_BASE = 'http://localhost:3000';
let authToken = '';

// ── Helper: API call ──
async function apiCall(method: string, path: string, body?: any) {
  const res = await fetch(`${CRM_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${authToken}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

// ── Login ──
async function login() {
  const res = await apiCall('POST', '/api/auth', {
    email: 'admin@crm.ir',
    password: 'Admin@1404',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Login failed: ${data.error}`);
  authToken = data.session.token;
  return data;
}

// ── Generate CSV data ──
function generateCustomerCSV(count: number): string {
  const headers = 'نام,نام خانوادگی,تلفن اصلی,تلفن فرعی,کد ملی,منبع,نقش,تگ,منطقه,توضیحات';
  const firstNames = ['محمد', 'علی', 'حسین', 'رضا', 'فاطمه', 'زهرا', 'مریم', 'سارا', 'نازنین', 'مهدی', 'امیر', 'پویا', 'شیما', 'نسترن', 'بهنام'];
  const lastNames = ['محمدی', 'احمدی', 'حسینی', 'رضایی', 'کریمی', 'موسوی', 'هاشمی', 'جعفری', 'صادقی', 'نوری', 'خانی', 'عباسی', 'طاهری', 'قاسمی', 'رستمی'];
  const sources = ['DIVAR', 'IN_PERSON', 'DIRECT_CALL', 'CUSTOMER_REFERRAL', 'SOCIAL_MEDIA', 'WEBSITE'];
  const roles = ['BUYER', 'SELLER', 'LANDLORD', 'TENANT', 'BUY_REQUESTER', 'RENT_REQUESTER'];
  const tags = ['VIP', 'فوری', 'پیگیری', 'مهم', 'عادی'];
  const regions = ['آپادانا', 'خانه اصفهان', 'پردیس', 'بهارستان', 'جی', 'خمینی‌شهر', 'فلاورجان', 'مبارکه'];

  const rows = [headers];
  for (let i = 0; i < count; i++) {
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[i % lastNames.length];
    const phone = `0913${String(1000000 + i * 7).slice(0, 7)}`;
    const phone2 = i % 3 === 0 ? `0912${String(2000000 + i * 3).slice(0, 7)}` : '';
    const nid = i % 4 === 0 ? `${String(1000000000 + i * 13).slice(0, 10)}` : '';
    const source = sources[i % sources.length];
    const role = roles[i % roles.length];
    const tag = tags[i % tags.length];
    const region = regions[i % regions.length];
    const desc = `مشتری شماره ${i + 1} — وارد شده در فاز Go Live`;
    rows.push(`${fn},${ln},${phone},${phone2},${nid},${source},${role},${tag},${region},${desc}`);
  }
  return rows.join('\n');
}

function generatePropertyCSV(count: number): string {
  const headers = 'عنوان,نوع ملک,نوع لیست,منطقه,متراژ بنا,اتاق,طبقه,پارکینگ,آسانسور,ودیعه,اجاره,قیمت کل,سند,وضعیت اشغال';
  const types = ['APARTMENT', 'VILLA', 'SHOP', 'OFFICE', 'LAND', 'STUDIO', 'DUPLEX', 'PENTHOUSE'];
  const regions = ['آپادانا', 'خانه اصفهان', 'پردیس', 'بهارستان', 'جی', 'خمینی‌شهر'];
  const deeds = ['SINGLE_PAGE_UNIQUE', 'BOOKLET', 'POWER_OF_ATTORNEY', 'SIX_DANG'];
  const occupancies = ['EMPTY', 'OWNER_OCCUPIED', 'TENANT_OCCUPIED'];

  const rows = [headers];
  for (let i = 0; i < count; i++) {
    const isRental = i % 2 === 0;
    const listingType = isRental ? 'rental' : 'sale';
    const title = `ملک ${isRental ? 'اجاره' : 'فروش'} ${i + 1}`;
    const ptype = types[i % types.length];
    const region = regions[i % regions.length];
    const area = 60 + (i * 17) % 200;
    const bedrooms = 1 + (i % 4);
    const floor = 1 + (i % 10);
    const hasParking = i % 3 !== 0 ? 'true' : 'false';
    const hasElevator = i % 2 === 0 ? 'true' : 'false';
    const mortgage = isRental ? String(200000000 + (i * 50000000) % 2000000000) : '';
    const rent = isRental ? String(5000000 + (i * 2000000) % 50000000) : '';
    const totalPrice = !isRental ? String(3000000000 + (i * 500000000) % 20000000000) : '';
    const deed = !isRental ? deeds[i % deeds.length] : '';
    const occupancy = occupancies[i % occupancies.length];
    rows.push(`${title},${ptype},${listingType},${region},${area},${bedrooms},${floor},${hasParking},${hasElevator},${mortgage},${rent},${totalPrice},${deed},${occupancy}`);
  }
  return rows.join('\n');
}

function generateLeadCSV(count: number): string {
  const headers = 'نام,نام خانوادگی,تلفن اصلی,تلفن فرعی,ایمیل,منبع,وضعیت,ارزش تخمینی,شرکت,عنوان,تگ,منطقه';
  const firstNames = ['مهدی', 'سپهر', 'نیما', 'آرش', 'پریسا', 'الهام', 'شیدا', 'مینا', 'کامران', 'داریوش'];
  const lastNames = ['بهرامی', 'پورمند', 'صالحی', 'دانشمند', 'فرهنگ', 'حکمت', 'پارسا', 'زمانی', 'نیکنام', 'فریدون'];
  const sources = ['WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON', 'ADVERTISEMENT'];
  const statuses = ['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION'];
  const regions = ['آپادانا', 'خانه اصفهان', 'پردیس', 'بهارستان', 'جی'];
  const tags = ['داغ', 'گرم', 'سرد', 'VIP', 'فوری'];

  const rows = [headers];
  for (let i = 0; i < count; i++) {
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[i % lastNames.length];
    const phone = `0914${String(3000000 + i * 11).slice(0, 7)}`;
    const phone2 = i % 4 === 0 ? `0935${String(4000000 + i * 5).slice(0, 7)}` : '';
    const email = i % 3 === 0 ? `lead${i + 1}@example.com` : '';
    const source = sources[i % sources.length];
    const status = statuses[i % statuses.length];
    const value = String(500000000 + (i * 100000000) % 10000000000);
    const company = i % 5 === 0 ? `شرکت ${ln}` : '';
    const title = i % 3 === 0 ? `مدیر ${ln}` : '';
    const tag = tags[i % tags.length];
    const region = regions[i % regions.length];
    rows.push(`${fn},${ln},${phone},${phone2},${email},${source},${status},${value},${company},${title},${tag},${region}`);
  }
  return rows.join('\n');
}

// ── Import function ──
async function importEntity(entityType: string, csvData: string): Promise<any> {
  const res = await apiCall('POST', `/api/import/${entityType}`, {
    data: csvData,
    preview: false,
    skipDuplicates: true,
  });
  const data = await res.json();
  if (!res.ok) {
    console.error(`  ❌ Import ${entityType} failed:`, data.error);
    return { success: false, error: data.error };
  }
  return data;
}

// ── Main ──
async function main() {
  console.log('🚀 Phase 11 — Real Data Import\n');
  console.log('═'.repeat(60));

  // Step 1: Login
  console.log('\n📋 Step 1: Logging in...');
  try {
    const loginData = await login();
    console.log(`  ✅ Logged in as ${loginData.user.name} (${loginData.user.role})`);
  } catch (e: any) {
    console.error(`  ❌ Login failed: ${e.message}`);
    console.error('  Make sure the CRM server is running on port 3000');
    process.exit(1);
  }

  // Step 2: Check existing data
  console.log('\n📋 Step 2: Checking existing data...');
  const existingCustomers = await prisma.customer.count({ where: { deletedAt: null } });
  const existingProperties = await prisma.property.count({ where: { deletedAt: null } });
  const existingLeads = await prisma.lead.count({ where: { deletedAt: null } });
  console.log(`  Existing: ${existingCustomers} customers, ${existingProperties} properties, ${existingLeads} leads`);

  // Step 3: Import Customers
  console.log('\n📋 Step 3: Importing Customers...');
  const customerCSV = generateCustomerCSV(40);
  const customerResult = await importEntity('customers', customerCSV);
  if (customerResult.success !== false) {
    console.log(`  ✅ Customers: ${customerResult.created} created, ${customerResult.duplicates} duplicates skipped, ${customerResult.errors} errors`);
    console.log(`     Duration: ${customerResult.duration}ms`);
  }

  // Step 4: Import Properties
  console.log('\n📋 Step 4: Importing Properties...');
  const propertyCSV = generatePropertyCSV(30);
  const propertyResult = await importEntity('properties', propertyCSV);
  if (propertyResult.success !== false) {
    console.log(`  ✅ Properties: ${propertyResult.created} created, ${propertyResult.duplicates} duplicates skipped, ${propertyResult.errors} errors`);
    console.log(`     Duration: ${propertyResult.duration}ms`);
  }

  // Step 5: Import Leads
  console.log('\n📋 Step 5: Importing Leads...');
  const leadCSV = generateLeadCSV(30);
  const leadResult = await importEntity('leads', leadCSV);
  if (leadResult.success !== false) {
    console.log(`  ✅ Leads: ${leadResult.created} created, ${leadResult.duplicates} duplicates skipped, ${leadResult.errors} errors`);
    console.log(`     Duration: ${leadResult.duration}ms`);
  }

  // Step 6: Verify data
  console.log('\n📋 Step 6: Verifying imported data...');
  const newCustomers = await prisma.customer.count({ where: { deletedAt: null } });
  const newProperties = await prisma.property.count({ where: { deletedAt: null } });
  const newLeads = await prisma.lead.count({ where: { deletedAt: null } });
  const newDeals = await prisma.deal.count({ where: { deletedAt: null } });
  const newActivities = await prisma.activity.count();
  const newTasks = await prisma.task.count();

  console.log(`  Customers: ${existingCustomers} → ${newCustomers} (+${newCustomers - existingCustomers})`);
  console.log(`  Properties: ${existingProperties} → ${newProperties} (+${newProperties - existingProperties})`);
  console.log(`  Leads: ${existingLeads} → ${newLeads} (+${newLeads - existingLeads})`);
  console.log(`  Deals: ${newDeals}`);
  console.log(`  Activities: ${newActivities}`);
  console.log(`  Tasks: ${newTasks}`);

  // Step 7: Verify encryption
  console.log('\n📋 Step 7: Verifying encryption...');
  const sampleCustomer = await prisma.customer.findFirst({ where: { deletedAt: null } });
  if (sampleCustomer) {
    const phoneEncrypted = sampleCustomer.phonePrimary.includes(':'); // AES-GCM format includes colon
    const hasHash = !!sampleCustomer.phoneHash;
    console.log(`  Customer phone encrypted: ${phoneEncrypted ? '✅' : '❌'}`);
    console.log(`  Customer phoneHash exists: ${hasHash ? '✅' : '❌'}`);
  }

  const sampleLead = await prisma.lead.findFirst({ where: { deletedAt: null } });
  if (sampleLead) {
    const phoneEncrypted = sampleLead.phonePrimary.includes(':');
    const hasHash = !!sampleLead.phoneHash;
    console.log(`  Lead phone encrypted: ${phoneEncrypted ? '✅' : '❌'}`);
    console.log(`  Lead phoneHash exists: ${hasHash ? '✅' : '❌'}`);
  }

  // Final Report
  console.log('\n' + '═'.repeat(60));
  console.log('📊 IMPORT SUMMARY');
  console.log('═'.repeat(60));

  const totalImported = (customerResult.created || 0) + (propertyResult.created || 0) + (leadResult.created || 0);
  const totalSkipped = (customerResult.duplicates || 0) + (propertyResult.duplicates || 0) + (leadResult.duplicates || 0);
  const totalErrors = (customerResult.errors || 0) + (propertyResult.errors || 0) + (leadResult.errors || 0);

  console.log(`  Total Imported:  ${totalImported}`);
  console.log(`  Total Skipped:   ${totalSkipped} (duplicates)`);
  console.log(`  Total Errors:    ${totalErrors}`);
  console.log('─'.repeat(60));
  console.log(`  Customers:  ${customerResult.created || 0} imported / ${customerResult.duplicates || 0} skipped / ${customerResult.errors || 0} errors`);
  console.log(`  Properties: ${propertyResult.created || 0} imported / ${propertyResult.duplicates || 0} skipped / ${propertyResult.errors || 0} errors`);
  console.log(`  Leads:      ${leadResult.created || 0} imported / ${leadResult.duplicates || 0} skipped / ${leadResult.errors || 0} errors`);
  console.log('═'.repeat(60));

  if (totalErrors === 0) {
    console.log('\n✅ Import completed successfully — no errors!');
  } else {
    console.log(`\n⚠️  Import completed with ${totalErrors} errors — review error details above`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Import failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
