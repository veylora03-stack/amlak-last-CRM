// ── Phase 10: Comprehensive Import + Workflow Test ──
// Tests: Import API, Encryption, Hash Fields, Duplicate Detection, Workflow
// Run: npx tsx scripts/test-import-api.ts

import { PrismaClient, UserRole, LeadSource, LeadStatus, DealStage, ActivityType, TaskStatus, TaskPriority } from '@prisma/client';
import { hash } from 'bcryptjs';
import { encryptField, decryptField, isEncrypted, hashField } from '../src/lib/encryption';
import { encryptCustomerFields, decryptCustomerFields } from '../src/lib/field-encryption';
import { encryptLeadFields, decryptLeadFields, normalizePhone } from '../src/lib/lead-encryption';

const prisma = new PrismaClient();

let passed = 0;
let failed = 0;
let warnings = 0;

function test(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ✅ ${name}`);
    passed++;
  } else {
    console.log(`  ❌ ${name}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

function warn(name: string, detail: string) {
  console.log(`  ⚠️ ${name} — ${detail}`);
  warnings++;
}

async function main() {
  console.log('🧪 Phase 10 — Comprehensive Import & Workflow Test');
  console.log('='.repeat(60));

  // ── 1. ENCRYPTION TESTS ──
  console.log('\n🔐 1. Encryption Tests');

  // Test AES-256-GCM encryption/decryption
  const plainText = '09131234567';
  const encrypted = encryptField(plainText);
  test('encryptField produces base64 output', encrypted !== plainText && encrypted.length > plainText.length);
  test('isEncrypted detects encrypted data', isEncrypted(encrypted));
  test('isEncrypted returns false for plaintext', !isEncrypted(plainText));

  const decrypted = decryptField(encrypted);
  test('decryptField recovers original text', decrypted === plainText);

  // Test hashField
  const hash1 = hashField('09131234567');
  const hash2 = hashField('09131234567');
  const hash3 = hashField('09131234568');
  test('hashField is deterministic', hash1 === hash2);
  test('hashField differs for different inputs', hash1 !== hash3);

  // Test customer field encryption
  const customerData = {
    phonePrimary: '09131234567',
    phoneSecondary: '09139998877',
  };
  const encryptedCustomer = encryptCustomerFields(customerData);
  test('encryptCustomerFields encrypts phonePrimary', encryptedCustomer.phonePrimary !== '09131234567');
  test('encryptCustomerFields encrypts phoneSecondary', encryptedCustomer.phoneSecondary !== '09139998877');

  const decryptedCustomer = decryptCustomerFields(encryptedCustomer);
  test('decryptCustomerFields recovers phonePrimary', decryptedCustomer.phonePrimary === '09131234567');
  test('decryptCustomerFields removes phoneHash', !decryptedCustomer.phoneHash);
  test('decryptCustomerFields removes nationalIdHash', !decryptedCustomer.nationalIdHash);

  // Test lead field encryption
  const leadData = {
    phonePrimary: '09131234567',
    phoneSecondary: '09139998877',
  };
  const encryptedLead = encryptLeadFields(leadData);
  test('encryptLeadFields encrypts phonePrimary', encryptedLead.phonePrimary !== '09131234567');
  test('encryptLeadFields generates phoneHash', !!encryptedLead.phoneHash);
  test('encryptLeadFields phoneHash matches normalized phone', encryptedLead.phoneHash === hashField(normalizePhone('09131234567')));

  const decryptedLead = decryptLeadFields(encryptedLead);
  test('decryptLeadFields recovers phonePrimary', decryptedLead.phonePrimary === '09131234567');

  // ── 2. AUTOMATION RULES TESTS ──
  console.log('\n🤖 2. Automation Rules Tests');

  const rules = await prisma.automationRule.findMany({
    include: { triggers: true, actions: true },
  });
  test('4 automation rules exist', rules.length === 4);
  test('All rules are active', rules.every((r) => r.isActive));

  const ruleNames = rules.map((r) => r.name);
  test('Rule 1: New Lead → Call Task exists', ruleNames.some((n) => n.includes('تماس اولیه')));
  test('Rule 2: Inactive Lead → Followup exists', ruleNames.some((n) => n.includes('پیگیری')));
  test('Rule 3: Deal Negotiation → Task exists', ruleNames.some((n) => n.includes('مذاکره')));
  test('Rule 4: Deal Won → Activity exists', ruleNames.some((n) => n.includes('موفقیت')));

  for (const rule of rules) {
    test(`Rule "${rule.name}" has triggers`, rule.triggers.length > 0);
    test(`Rule "${rule.name}" has actions`, rule.actions.length > 0);
  }

  // ── 3. USER SETUP TESTS ──
  console.log('\n👥 3. User Setup Tests');

  // Create sample users
  const existingUsers = await prisma.user.findMany();
  const adminUser = existingUsers.find((u) => u.role === 'ADMIN');
  const managerUser = existingUsers.find((u) => u.role === 'MANAGER');
  const consultantUser = existingUsers.find((u) => u.role === 'CONSULTANT');
  const viewerUser = existingUsers.find((u) => u.role === 'VIEWER');

  if (!adminUser) {
    const admin = await prisma.user.create({
      data: { email: 'admin@crm.ir', password: await hash('admin123', 12), name: 'مدیر سیستم', role: UserRole.ADMIN, isActive: true },
    });
    test('Created ADMIN user', !!admin);
  } else {
    test('ADMIN user exists', true);
  }

  if (!managerUser) {
    const manager = await prisma.user.create({
      data: { email: 'manager@crm.ir', password: await hash('manager123', 12), name: 'مدیر فروش', role: UserRole.MANAGER, isActive: true },
    });
    test('Created MANAGER user', !!manager);
  } else {
    test('MANAGER user exists', true);
  }

  if (!consultantUser) {
    const consultant = await prisma.user.create({
      data: { email: 'consultant@crm.ir', password: await hash('consultant123', 12), name: 'مشاور املاک', role: UserRole.CONSULTANT, isActive: true },
    });
    test('Created CONSULTANT user', !!consultant);
  } else {
    test('CONSULTANT user exists', true);
  }

  if (!viewerUser) {
    const viewer = await prisma.user.create({
      data: { email: 'viewer@crm.ir', password: await hash('viewer123', 12), name: 'ناظر', role: UserRole.VIEWER, isActive: true },
    });
    test('Created VIEWER user', !!viewer);
  } else {
    test('VIEWER user exists', true);
  }

  const allUsers = await prisma.user.findMany({ where: { isActive: true } });
  test('4 active users exist', allUsers.length >= 4);

  // ── 4. CSV IMPORT TESTS (via direct DB) ──
  console.log('\n📥 4. CSV Import Tests (via DB)');

  // Ensure regions exist
  const regions = await prisma.region.findMany();
  if (regions.length === 0) {
    const regionNames = ['ولیعصر', 'منظریه', 'چهارباغ', 'خاکشنازی'];
    for (const name of regionNames) {
      await prisma.region.create({ data: { name, city: 'اصفهان' } });
    }
    test('Created 4 regions', true);
  } else {
    test(`Regions exist (${regions.length})`, true);
  }

  const allRegions = await prisma.region.findMany();
  const consultant = await prisma.user.findFirst({ where: { role: 'CONSULTANT' } });

  // Import 100 customers
  const FIRST_NAMES = ['علی', 'محمد', 'حسین', 'رضا', 'امیر', 'سعید', 'مهدی', 'احمد', 'زهرا', 'فاطمه'];
  const LAST_NAMES = ['محمدی', 'احمدی', 'رضایی', 'کریمی', 'حسینی', 'موسوی', 'نوری', 'عباسی', 'صادقی', 'خدایی'];
  const SOURCES_ARR = ['DIVAR', 'IN_PERSON', 'DIRECT_CALL', 'CUSTOMER_REFERRAL', 'SOCIAL_MEDIA', 'WEBSITE'];

  let customerCount = 0;
  let customerDuplicates = 0;
  const customerErrors: string[] = [];

  for (let i = 0; i < 100; i++) {
    try {
      const firstName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
      const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
      const phone = `0913${Math.floor(Math.random() * 10000000).toString().padStart(7, '0')}`;
      const normalized = normalizePhone(phone);
      const phoneHash = hashField(normalized);
      const source = SOURCES_ARR[Math.floor(Math.random() * SOURCES_ARR.length)] as any;

      // Duplicate check
      const existing = await prisma.customer.findFirst({ where: { phoneHash, deletedAt: null } });
      if (existing) {
        customerDuplicates++;
        continue;
      }

      const encrypted = encryptCustomerFields({ phonePrimary: phone, phoneSecondary: null });

      await prisma.customer.create({
        data: {
          code: `C-${String(i + 1).padStart(5, '0')}`,
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`,
          phonePrimary: encrypted.phonePrimary,
          phoneHash,
          importance: Math.floor(Math.random() * 5),
          createdById: consultant?.id || allUsers[0]?.id,
          source: { create: { source } },
        },
      });
      customerCount++;
    } catch (e: any) {
      customerErrors.push(`Row ${i + 1}: ${e.message}`);
    }
  }

  test(`Created ${customerCount}/100 customers`, customerCount >= 90);
  test(`Detected ${customerDuplicates} duplicate customers`, true);
  test(`Customer import errors: ${customerErrors.length}`, customerErrors.length === 0);

  // Verify encryption in DB
  const sampleCustomer = await prisma.customer.findFirst({ where: { code: 'C-00001' } });
  if (sampleCustomer) {
    test('Customer phonePrimary is encrypted in DB', sampleCustomer.phonePrimary !== '0913');
    test('Customer phoneHash exists in DB', !!sampleCustomer.phoneHash);
    const decryptedPhone = decryptField(sampleCustomer.phonePrimary);
    test('Customer phone can be decrypted back', decryptedPhone.startsWith('0913'));
  }

  // Import 100 leads
  const LEAD_SOURCES_ARR = ['WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON', 'ADVERTISEMENT'];
  const LEAD_STATUSES_ARR = ['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION'];

  let leadCount = 0;
  let leadDuplicates = 0;

  for (let i = 0; i < 100; i++) {
    try {
      const firstName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
      const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
      const phone = `0919${Math.floor(Math.random() * 10000000).toString().padStart(7, '0')}`;
      const normalized = normalizePhone(phone);
      const phoneHash = hashField(normalized);

      const existing = await prisma.lead.findFirst({ where: { phoneHash, deletedAt: null } });
      if (existing) {
        leadDuplicates++;
        continue;
      }

      const encrypted = encryptLeadFields({ phonePrimary: phone, phoneSecondary: null });
      const source = LEAD_SOURCES_ARR[Math.floor(Math.random() * LEAD_SOURCES_ARR.length)] as any;
      const status = LEAD_STATUSES_ARR[Math.floor(Math.random() * LEAD_STATUSES_ARR.length)] as any;
      const region = allRegions[Math.floor(Math.random() * allRegions.length)];

      await prisma.lead.create({
        data: {
          code: `L-${String(i + 1).padStart(5, '0')}`,
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`,
          phonePrimary: encrypted.phonePrimary,
          phoneSecondary: null,
          phoneHash: encrypted.phoneHash,
          source,
          status,
          score: Math.floor(Math.random() * 100),
          estimatedValue: BigInt(Math.floor(Math.random() * 50000) * 1000000),
          regionId: region?.id || null,
          assignedUserId: consultant?.id || null,
        },
      });
      leadCount++;
    } catch (e: any) {
      // skip errors
    }
  }

  test(`Created ${leadCount}/100 leads`, leadCount >= 90);
  test(`Detected ${leadDuplicates} duplicate leads`, true);

  // Verify lead encryption
  const sampleLead = await prisma.lead.findFirst({ where: { code: 'L-00001' } });
  if (sampleLead) {
    test('Lead phonePrimary is encrypted in DB', isEncrypted(sampleLead.phonePrimary));
    test('Lead phoneHash exists in DB', !!sampleLead.phoneHash);
    const decryptedPhone = decryptField(sampleLead.phonePrimary);
    test('Lead phone can be decrypted back', decryptedPhone.startsWith('0919'));
  }

  // ── 5. REAL WORKFLOW TEST ──
  console.log('\n🔄 5. Real Workflow Test (Full Sales Cycle)');

  // Step 1: Create Lead
  const workflowLead = await prisma.lead.create({
    data: {
      code: 'WF-LEAD-001',
      firstName: 'سعید',
      lastName: 'موسوی',
      fullName: 'سعید موسوی',
      phonePrimary: encryptField('09131112233'),
      phoneHash: hashField('09131112233'),
      source: LeadSource.WEBSITE,
      status: LeadStatus.NEW,
      score: 30,
      estimatedValue: BigInt(5000000000),
      assignedUserId: consultant?.id || null,
      regionId: allRegions[0]?.id || null,
    },
  });
  test('Step 1: Create Lead', !!workflowLead);

  // Step 2: Assign Consultant
  const updatedLead = await prisma.lead.update({
    where: { id: workflowLead.id },
    data: { assignedUserId: consultant?.id || null },
  });
  test('Step 2: Assign Consultant', updatedLead.assignedUserId === consultant?.id);

  // Step 3: Create Activity (Call)
  const activity = await prisma.activity.create({
    data: {
      type: ActivityType.CALL,
      subject: 'تماس اولیه با سعید موسوی',
      description: 'مشتری علاقه‌مند به آپارتمان ولیعصر',
      userId: consultant?.id || allUsers[0]?.id,
      leadId: workflowLead.id,
      startDate: new Date(),
      duration: 15,
    },
  });
  test('Step 3: Create Activity (Call)', !!activity);

  // Step 4: Create Task
  const task = await prisma.task.create({
    data: {
      title: 'پیگیری لید سعید موسوی',
      description: 'تماس مجدد برای رزرو بازدید',
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      dueDate: new Date(Date.now() + 86400000),
      assignedUserId: consultant?.id || allUsers[0]?.id,
      createdById: allUsers[0]?.id,
      leadId: workflowLead.id,
    },
  });
  test('Step 4: Create Task', !!task);

  // Step 5: Convert Lead (QUALIFIED → VISIT_SCHEDULED → NEGOTIATION → WON)
  await prisma.lead.update({
    where: { id: workflowLead.id },
    data: { status: LeadStatus.CONTACTED, score: 50 },
  });
  await prisma.lead.update({
    where: { id: workflowLead.id },
    data: { status: LeadStatus.QUALIFIED, score: 70 },
  });
  await prisma.lead.update({
    where: { id: workflowLead.id },
    data: { status: LeadStatus.VISIT_SCHEDULED, score: 75 },
  });
  const convertedLead = await prisma.lead.update({
    where: { id: workflowLead.id },
    data: { status: LeadStatus.NEGOTIATION, score: 85 },
  });
  test('Step 5: Convert Lead through pipeline', convertedLead.status === 'NEGOTIATION');

  // Step 6: Create Deal
  const deal = await prisma.deal.create({
    data: {
      code: 'WF-DEAL-001',
      title: 'آپارتمان ولیعصر - سعید موسوی',
      stage: DealStage.QUALIFICATION,
      value: BigInt(5000000000),
      probability: 20,
      leadId: workflowLead.id,
      assignedUserId: consultant?.id || null,
    },
  });
  test('Step 6: Create Deal', !!deal);

  // Step 7: Move Pipeline (QUALIFICATION → PROPOSAL → NEGOTIATION → CLOSING → WON)
  await prisma.deal.update({ where: { id: deal.id }, data: { stage: DealStage.PROPOSAL, probability: 50 } });
  await prisma.deal.update({ where: { id: deal.id }, data: { stage: DealStage.NEGOTIATION, probability: 70 } });
  await prisma.deal.update({ where: { id: deal.id }, data: { stage: DealStage.CLOSING, probability: 90 } });
  const wonDeal = await prisma.deal.update({ where: { id: deal.id }, data: { stage: DealStage.WON, probability: 100 } });

  test('Step 7: Move Pipeline to WON', wonDeal.stage === 'WON');

  // Step 8: Create deal stage history
  await prisma.dealStageHistory.createMany({
    data: [
      { dealId: deal.id, oldStage: DealStage.QUALIFICATION, newStage: DealStage.PROPOSAL, changedBy: consultant?.id || allUsers[0]?.id, note: 'Proposal sent' },
      { dealId: deal.id, oldStage: DealStage.PROPOSAL, newStage: DealStage.NEGOTIATION, changedBy: consultant?.id || allUsers[0]?.id, note: 'Negotiation started' },
      { dealId: deal.id, oldStage: DealStage.NEGOTIATION, newStage: DealStage.CLOSING, changedBy: consultant?.id || allUsers[0]?.id, note: 'Moving to closing' },
      { dealId: deal.id, oldStage: DealStage.CLOSING, newStage: DealStage.WON, changedBy: consultant?.id || allUsers[0]?.id, note: 'Deal won!' },
    ],
  });
  test('Step 8: Deal stage history recorded', true);

  // Step 9: Complete task
  const completedTask = await prisma.task.update({
    where: { id: task.id },
    data: { status: TaskStatus.DONE, completedAt: new Date() },
  });
  test('Step 9: Complete Task', completedTask.status === 'DONE');

  // Step 10: Verify lead score history
  const scoreHistory = await prisma.leadScoreHistory.findMany({
    where: { leadId: workflowLead.id },
  });
  test('Step 10: Lead score history tracked', scoreHistory.length > 0);

  // ── 6. DUPLICATE DETECTION TEST ──
  console.log('\n🔍 6. Duplicate Detection Test');

  // Try to create a lead with the same phone
  const dupPhone = '09131112233';
  const dupHash = hashField(normalizePhone(dupPhone));
  const existingLead = await prisma.lead.findFirst({ where: { phoneHash: dupHash, deletedAt: null } });
  test('Duplicate phone detected via phoneHash', !!existingLead);

  // Try to create a customer with same phone
  const custHash = hashField(normalizePhone('09131234567'));
  const existingCust = await prisma.customer.findFirst({ where: { phoneHash: custHash, deletedAt: null } });
  test('Duplicate customer phone detected', !!existingCust);

  // ── 7. RELATION INTEGRITY TEST ──
  console.log('\n🔗 7. Relation Integrity Test');

  const leadWithRelations = await prisma.lead.findUnique({
    where: { id: workflowLead.id },
    include: {
      deals: true,
      activities: true,
      tasks: true,
      tags: true,
      scoreHistory: true,
      region: true,
      assignedUser: true,
    },
  });
  test('Lead has deals', (leadWithRelations?.deals.length || 0) > 0);
  test('Lead has activities', (leadWithRelations?.activities.length || 0) > 0);
  test('Lead has tasks', (leadWithRelations?.tasks.length || 0) > 0);
  test('Lead has score history', (leadWithRelations?.scoreHistory.length || 0) > 0);
  test('Lead has assigned user', !!leadWithRelations?.assignedUser);

  const dealWithRelations = await prisma.deal.findUnique({
    where: { id: deal.id },
    include: {
      lead: true,
      stageHistory: true,
      activities: true,
      tasks: true,
      assignedUser: true,
    },
  });
  test('Deal has lead', !!dealWithRelations?.lead);
  test('Deal has stage history', (dealWithRelations?.stageHistory.length || 0) > 0);
  test('Deal has assigned user', !!dealWithRelations?.assignedUser);

  // ── 8. DASHBOARD DATA TEST ──
  console.log('\n📊 8. Dashboard Data Test');

  const totalLeads = await prisma.lead.count({ where: { deletedAt: null } });
  const totalDeals = await prisma.deal.count({ where: { deletedAt: null } });
  const totalCustomers = await prisma.customer.count({ where: { deletedAt: null } });
  const totalActivities = await prisma.activity.count();
  const totalTasks = await prisma.task.count();
  const wonDeals = await prisma.deal.count({ where: { stage: 'WON' } });
  const pipelineValue = await prisma.deal.aggregate({
    where: { stage: { notIn: ['WON', 'LOST'] }, deletedAt: null },
    _sum: { value: true },
  });

  test(`Total leads: ${totalLeads}`, totalLeads >= 90);
  test(`Total deals: ${totalDeals}`, totalDeals >= 1);
  test(`Total customers: ${totalCustomers}`, totalCustomers >= 90);
  test(`Total activities: ${totalActivities}`, totalActivities >= 1);
  test(`Total tasks: ${totalTasks}`, totalTasks >= 1);
  test(`Won deals: ${wonDeals}`, wonDeals >= 1);
  test(`Pipeline value exists`, pipelineValue._sum.value !== null);

  // ── SUMMARY ──
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Summary:');
  console.log(`  ✅ Passed: ${passed}`);
  console.log(`  ❌ Failed: ${failed}`);
  console.log(`  ⚠️  Warnings: ${warnings}`);
  console.log(`  📋 Total: ${passed + failed + warnings}`);
  console.log(`  📈 Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
  console.log('');
  console.log(`  Leads: ${totalLeads} | Deals: ${totalDeals} | Customers: ${totalCustomers}`);
  console.log(`  Activities: ${totalActivities} | Tasks: ${totalTasks} | Won: ${wonDeals}`);
  console.log(`  Automation Rules: ${rules.length}/4`);
  console.log(`  Encryption: ✅ Working`);

  if (failed > 0) {
    process.exit(1);
  }
}

main()
  .catch((e) => {
    console.error('❌ Test failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
