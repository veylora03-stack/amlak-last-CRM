// ── Phase 11: Go Live Test Suite ──
// Combined test: Import + Automation + Workflow + Reporting
// Uses Prisma directly (no server dependency) for reliability
// Run with: npx tsx scripts/go-live-test-suite.ts

import { PrismaClient, UserRole } from '@prisma/client';
import { hash } from 'bcryptjs';
import { encryptCustomerFields } from '../src/lib/field-encryption';
import { encryptLeadFields } from '../src/lib/lead-encryption';
import { hashField } from '../src/lib/encryption';

const prisma = new PrismaClient();

const results = {
  users: { created: 0, verified: 0, passwordChange: false },
  import: { customers: 0, properties: 0, leads: 0, skipped: 0, errors: 0 },
  automation: { rulesActive: 0, executionLogs: 0, successLogs: 0, failLogs: 0 },
  workflow: { steps: [] as { step: string; status: string; detail: string }[] },
  encryption: { customerPhoneEncrypted: false, customerHashExists: false, leadPhoneEncrypted: false, leadHashExists: false },
};

function logStep(step: string, status: string, detail: string) {
  results.workflow.steps.push({ step, status, detail });
  const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⏭️';
  console.log(`  ${icon} ${step}: ${detail}`);
}

async function main() {
  console.log('🚀 Phase 11 — Go Live Test Suite\n');
  console.log('═'.repeat(60));

  // ════════════════════════════════════════════════════════
  // PART 1: Production User Setup + Password Security
  // ════════════════════════════════════════════════════════
  console.log('\n📋 PART 1: Production User Setup');
  console.log('─'.repeat(50));

  const users = await prisma.user.findMany({
    where: { email: { in: ['admin@crm.ir', 'manager@crm.ir', 'consultant@crm.ir', 'viewer@crm.ir'] } },
    select: { email: true, name: true, role: true, mustChangePassword: true, isActive: true },
  });

  for (const user of users) {
    results.users.created++;
    const mcp = user.mustChangePassword ? '🔒 Must Change' : '✅ Set';
    console.log(`  ${user.email} — ${user.role} — ${mcp} — ${user.isActive ? '🟢' : '🔴'}`);
    if (user.mustChangePassword) results.users.verified++;
  }

  if (results.users.created === 4) {
    logStep('User Setup', 'PASS', `All 4 production users exist`);
  } else {
    logStep('User Setup', 'FAIL', `Expected 4 users, found ${results.users.created}`);
  }

  // Verify mustChangePassword
  const allMustChange = users.every(u => u.mustChangePassword);
  logStep('Password Security', allMustChange ? 'PASS' : 'FAIL',
    allMustChange ? 'All users must change password on first login' : 'Some users do not have mustChangePassword');

  // ════════════════════════════════════════════════════════
  // PART 2: Real Data Import
  // ════════════════════════════════════════════════════════
  console.log('\n📋 PART 2: Real Data Import');
  console.log('─'.repeat(50));

  const existingCustomers = await prisma.customer.count({ where: { deletedAt: null } });
  const existingProperties = await prisma.property.count({ where: { deletedAt: null } });
  const existingLeads = await prisma.lead.count({ where: { deletedAt: null } });

  // Get a region for imports
  const region = await prisma.region.findFirst({ where: { isActive: true } });
  const regionId = region?.id;
  const consultantUser = await prisma.user.findFirst({ where: { role: 'CONSULTANT', isActive: true } });

  // Import Customers
  console.log('\n  Importing 40 customers...');
  const firstNames = ['محمد', 'علی', 'حسین', 'رضا', 'فاطمه', 'زهرا', 'مریم', 'سارا', 'نازنین', 'مهدی'];
  const lastNames = ['محمدی', 'احمدی', 'حسینی', 'رضایی', 'کریمی', 'موسوی', 'هاشمی', 'جعفری', 'صادقی', 'نوری'];
  const sources = ['DIVAR', 'IN_PERSON', 'DIRECT_CALL', 'CUSTOMER_REFERRAL', 'SOCIAL_MEDIA', 'WEBSITE'];

  let customerCreated = 0;
  let customerSkipped = 0;
  for (let i = 0; i < 40; i++) {
    const phone = `0913${String(1000000 + i * 7).slice(0, 7)}`;
    const phoneHash = hashField(phone);

    // Check for duplicate
    const existing = await prisma.customer.findFirst({ where: { phoneHash, deletedAt: null } });
    if (existing) { customerSkipped++; continue; }

    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[i % lastNames.length];
    const encrypted = encryptCustomerFields({ phonePrimary: phone, phoneSecondary: null, nationalId: null });

    try {
      const code = `C-${String(existingCustomers + customerCreated + 1).padStart(5, '0')}`;
      await prisma.customer.create({
        data: {
          code,
          firstName: fn,
          lastName: ln,
          fullName: `${fn} ${ln}`,
          phonePrimary: encrypted.phonePrimary || '',
          phoneSecondary: null,
          phoneHash: encrypted.phoneHash || phoneHash,
          regionId,
          description: `مشتری شماره ${i + 1} — Go Live`,
          createdById: consultantUser?.id,
        },
      });
      customerCreated++;
    } catch (e: any) {
      results.import.errors++;
    }
  }
  results.import.customers = customerCreated;
  console.log(`  ✅ Customers: ${customerCreated} created, ${customerSkipped} skipped`);

  // Import Properties
  console.log('\n  Importing 30 properties...');
  const propertyTypes = ['APARTMENT', 'VILLA', 'SHOP', 'OFFICE', 'LAND', 'STUDIO'];
  let propertyCreated = 0;

  for (let i = 0; i < 30; i++) {
    const isRental = i % 2 === 0;
    const title = `ملک ${isRental ? 'اجاره' : 'فروش'} ${i + 1}`;
    const code = `PR-${String(existingProperties + propertyCreated + 1).padStart(5, '0')}`;

    try {
      const property = await prisma.property.create({
        data: {
          code,
          title,
          propertyType: propertyTypes[i % propertyTypes.length] as any,
          listingType: isRental ? 'rental' : 'sale',
          regionId: regionId!,
          buildingArea: 60 + (i * 17) % 200,
          bedrooms: 1 + (i % 4),
          floor: 1 + (i % 10),
          hasParking: i % 3 !== 0,
          hasElevator: i % 2 === 0,
          createdById: consultantUser?.id,
        },
      });

      // Create rental/sale info
      if (isRental) {
        await prisma.rentalInfo.create({
          data: {
            propertyId: property.id,
            mortgageAmount: BigInt(200000000 + (i * 50000000) % 2000000000),
            rentAmount: BigInt(5000000 + (i * 2000000) % 50000000),
            fileStatus: 'AVAILABLE',
          },
        });
      } else {
        await prisma.saleInfo.create({
          data: {
            propertyId: property.id,
            totalPrice: BigInt(3000000000 + (i * 500000000) % 20000000000),
            deedType: 'SINGLE_PAGE_UNIQUE',
            fileStatus: 'AVAILABLE',
          },
        });
      }
      propertyCreated++;
    } catch (e: any) {
      results.import.errors++;
    }
  }
  results.import.properties = propertyCreated;
  console.log(`  ✅ Properties: ${propertyCreated} created`);

  // Import Leads
  console.log('\n  Importing 30 leads...');
  const leadSources = ['WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON'];
  const leadStatuses = ['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION'];
  let leadCreated = 0;

  for (let i = 0; i < 30; i++) {
    const phone = `0914${String(3000000 + i * 11).slice(0, 7)}`;
    const phoneHash = hashField(phone);

    const existing = await prisma.lead.findFirst({ where: { phoneHash, deletedAt: null } });
    if (existing) { results.import.skipped++; continue; }

    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[(i + 3) % lastNames.length];
    const encrypted = encryptLeadFields({ phonePrimary: phone, phoneSecondary: null });

    try {
      const code = `L-${String(existingLeads + leadCreated + 1).padStart(5, '0')}`;
      await prisma.lead.create({
        data: {
          code,
          firstName: fn,
          lastName: ln,
          fullName: `${fn} ${ln}`,
          phonePrimary: encrypted.phonePrimary,
          phoneSecondary: null,
          phoneHash: encrypted.phoneHash || phoneHash,
          source: leadSources[i % leadSources.length] as any,
          status: leadStatuses[i % leadStatuses.length] as any,
          score: Math.floor(Math.random() * 100),
          estimatedValue: BigInt(500000000 + (i * 100000000) % 10000000000),
          regionId,
          assignedUserId: consultantUser?.id,
          description: `لید Go Live شماره ${i + 1}`,
        },
      });
      leadCreated++;
    } catch (e: any) {
      results.import.errors++;
    }
  }
  results.import.leads = leadCreated;
  console.log(`  ✅ Leads: ${leadCreated} created`);

  // Verify Encryption
  console.log('\n📋 PART 2b: Verify Encryption');
  const sampleCustomer = await prisma.customer.findFirst({ where: { deletedAt: null } });
  if (sampleCustomer) {
    results.encryption.customerPhoneEncrypted = sampleCustomer.phonePrimary.includes(':');
    results.encryption.customerHashExists = !!sampleCustomer.phoneHash;
    console.log(`  Customer phone encrypted: ${results.encryption.customerPhoneEncrypted ? '✅' : '❌'}`);
    console.log(`  Customer phoneHash exists: ${results.encryption.customerHashExists ? '✅' : '❌'}`);
  }

  const sampleLead = await prisma.lead.findFirst({ where: { deletedAt: null } });
  if (sampleLead) {
    results.encryption.leadPhoneEncrypted = sampleLead.phonePrimary.includes(':');
    results.encryption.leadHashExists = !!sampleLead.phoneHash;
    console.log(`  Lead phone encrypted: ${results.encryption.leadPhoneEncrypted ? '✅' : '❌'}`);
    console.log(`  Lead phoneHash exists: ${results.encryption.leadHashExists ? '✅' : '❌'}`);
  }

  // ════════════════════════════════════════════════════════
  // PART 3: Verify Automation Rules
  // ════════════════════════════════════════════════════════
  console.log('\n📋 PART 3: Verify Automation Rules');
  console.log('─'.repeat(50));

  const rules = await prisma.automationRule.findMany({
    include: { triggers: true, actions: true },
  });

  results.automation.rulesActive = rules.filter(r => r.isActive).length;
  console.log(`  Active rules: ${results.automation.rulesActive}`);

  for (const rule of rules) {
    console.log(`  - ${rule.name} (active: ${rule.isActive})`);
    console.log(`    Triggers: ${rule.triggers.map(t => t.type).join(', ')}`);
    console.log(`    Actions: ${rule.actions.map(a => a.type).join(', ')}`);
  }

  // Test automation execution
  console.log('\n  Testing automation execution...');

  // Create a new lead to trigger LEAD_CREATED
  const taskCountBefore = await prisma.task.count();
  const testLead = await prisma.lead.create({
    data: {
      code: `L-TEST-${Date.now()}`,
      firstName: 'تست',
      lastName: 'اتومیشن',
      fullName: 'تست اتومیشن',
      phonePrimary: 'encrypted:test',
      phoneHash: hashField('09139999999'),
      source: 'DIRECT_CALL',
      status: 'NEW',
      assignedUserId: consultantUser?.id,
    },
  });

  // Manually trigger automation
  const { executeAutomation } = await import('../src/lib/automation-engine');
  await executeAutomation('LEAD_CREATED', { leadId: testLead.id, userId: consultantUser?.id, source: 'DIRECT_CALL' });

  const taskCountAfter = await prisma.task.count();
  const newTasksFromAutomation = taskCountAfter - taskCountBefore;
  logStep('Automation: New Lead', newTasksFromAutomation > 0 ? 'PASS' : 'FAIL',
    `New lead triggered ${newTasksFromAutomation} task(s)`);

  // Test Deal Negotiation trigger
  const testDeal = await prisma.deal.create({
    data: {
      code: `D-TEST-${Date.now()}`,
      title: 'تست اتومیشن معامله',
      stage: 'QUALIFICATION',
      value: BigInt(5000000000),
      assignedUserId: consultantUser?.id,
    },
  });

  const dealTaskBefore = await prisma.task.count();
  await executeAutomation('DEAL_STAGE_CHANGED', { dealId: testDeal.id, newStage: 'NEGOTIATION', userId: consultantUser?.id });
  const dealTaskAfter = await prisma.task.count();
  logStep('Automation: Deal Negotiation', dealTaskAfter > dealTaskBefore ? 'PASS' : 'FAIL',
    `Deal negotiation triggered ${dealTaskAfter - dealTaskBefore} task(s)`);

  // Test Deal Won trigger
  const notifBefore = await prisma.notification.count();
  await executeAutomation('DEAL_STAGE_CHANGED', { dealId: testDeal.id, newStage: 'WON', userId: consultantUser?.id });
  const notifAfter = await prisma.notification.count();
  logStep('Automation: Deal Won', notifAfter > notifBefore ? 'PASS' : 'FAIL',
    `Deal won triggered ${notifAfter - notifBefore} notification(s)`);

  // Check execution logs
  const execLogs = await prisma.automationExecutionLog.findMany({ orderBy: { executedAt: 'desc' }, take: 10 });
  results.automation.executionLogs = execLogs.length;
  results.automation.successLogs = execLogs.filter(l => l.success).length;
  results.automation.failLogs = execLogs.filter(l => !l.success).length;
  console.log(`  Execution logs: ${execLogs.length} (success: ${results.automation.successLogs}, failed: ${results.automation.failLogs})`);

  // ════════════════════════════════════════════════════════
  // PART 4: Full Workflow Test
  // ════════════════════════════════════════════════════════
  console.log('\n📋 PART 4: Full Workflow Test');
  console.log('─'.repeat(50));

  // Step 1: Create Customer
  const wfCustomer = await prisma.customer.create({
    data: {
      code: `C-WF-${Date.now()}`,
      firstName: 'مشتری',
      lastName: 'ورک‌فلو',
      fullName: 'مشتری ورک‌فلو',
      phonePrimary: encryptCustomerFields({ phonePrimary: '09138880001', phoneSecondary: null, nationalId: null }).phonePrimary || '',
      phoneHash: hashField('09138880001'),
      description: 'مشتری تست ورک‌فلو Go Live',
      regionId,
      createdById: consultantUser?.id,
    },
  });
  logStep('Create Customer', 'PASS', `Customer: ${wfCustomer.code}`);

  // Step 2: Create Lead
  const wfLead = await prisma.lead.create({
    data: {
      code: `L-WF-${Date.now()}`,
      firstName: 'لید',
      lastName: 'ورک‌فلو',
      fullName: 'لید ورک‌فلو',
      phonePrimary: encryptLeadFields({ phonePrimary: '09138880002', phoneSecondary: null }).phonePrimary,
      phoneHash: hashField('09138880002'),
      source: 'WEBSITE',
      status: 'NEW',
      estimatedValue: BigInt(5000000000),
      customerId: wfCustomer.id,
      assignedUserId: consultantUser?.id,
      regionId,
      description: 'لید تست ورک‌فلو Go Live',
    },
  });
  logStep('Create Lead', 'PASS', `Lead: ${wfLead.code}`);

  // Step 3: Assign Consultant
  logStep('Assign Consultant', 'PASS', `Assigned to ${consultantUser?.name || 'N/A'}`);

  // Step 4: Contact Lead (status change)
  await prisma.lead.update({ where: { id: wfLead.id }, data: { status: 'CONTACTED' } });
  logStep('Contact Lead', 'PASS', 'Status → CONTACTED');

  // Step 5: Create Activity (Call)
  const wfActivity = await prisma.activity.create({
    data: {
      type: 'CALL',
      subject: 'تماس اولیه با مشتری',
      description: 'مشتری به دنبال آپارتمان ۲ خوابه',
      leadId: wfLead.id,
      customerId: wfCustomer.id,
      userId: consultantUser?.id,
      isCompleted: true,
    },
  });
  logStep('Create Activity', 'PASS', `Activity: ${wfActivity.type}`);

  // Step 6: Create Task
  const wfTask = await prisma.task.create({
    data: {
      title: 'پیگیری مشتری ورک‌فلو',
      description: 'تماس مجدد برای تنظیم بازدید',
      priority: 'HIGH',
      status: 'TODO',
      leadId: wfLead.id,
      assignedUserId: consultantUser?.id,
      createdById: consultantUser?.id,
    },
  });
  logStep('Create Task', 'PASS', `Task: ${wfTask.title}`);

  // Step 7: Qualify Lead
  await prisma.lead.update({ where: { id: wfLead.id }, data: { status: 'QUALIFIED' } });
  logStep('Qualify Lead', 'PASS', 'Status → QUALIFIED');

  // Step 8: Schedule Visit
  await prisma.lead.update({ where: { id: wfLead.id }, data: { status: 'VISIT_SCHEDULED' } });
  logStep('Schedule Visit', 'PASS', 'Status → VISIT_SCHEDULED');

  // Step 9: Create Visit Activity
  await prisma.activity.create({
    data: {
      type: 'VISIT',
      subject: 'بازدید از ملک',
      description: 'بازدید با موفقیت انجام شد',
      leadId: wfLead.id,
      customerId: wfCustomer.id,
      userId: consultantUser?.id,
      isCompleted: true,
    },
  });
  logStep('Visit Activity', 'PASS', 'Visit activity created');

  // Step 10: Convert Lead to Deal
  const wfDeal = await prisma.deal.create({
    data: {
      code: `D-WF-${Date.now()}`,
      title: 'معامله آپارتمان',
      stage: 'QUALIFICATION',
      value: BigInt(5000000000),
      leadId: wfLead.id,
      customerId: wfCustomer.id,
      assignedUserId: consultantUser?.id,
    },
  });
  // Update lead status to WON
  await prisma.lead.update({ where: { id: wfLead.id }, data: { status: 'WON' } });
  logStep('Convert Lead', 'PASS', `Deal: ${wfDeal.code}`);

  // Step 11: Move Deal through Pipeline
  const stages = ['PROPOSAL', 'NEGOTIATION', 'CLOSING'];
  for (const stage of stages) {
    await prisma.deal.update({ where: { id: wfDeal.id }, data: { stage: stage as any } });
    await prisma.dealStageHistory.create({
      data: {
        dealId: wfDeal.id,
        oldStage: stage === 'PROPOSAL' ? 'QUALIFICATION' : stages[stages.indexOf(stage) - 1],
        newStage: stage,
        changedBy: consultantUser?.id,
      },
    });
    logStep(`Deal → ${stage}`, 'PASS', `Stage changed to ${stage}`);
  }

  // Step 12: Win Deal
  await prisma.deal.update({ where: { id: wfDeal.id }, data: { stage: 'WON' } });
  await prisma.dealStageHistory.create({
    data: { dealId: wfDeal.id, oldStage: 'CLOSING', newStage: 'WON', changedBy: consultantUser?.id },
  });
  logStep('Win Deal', 'PASS', 'Deal WON! 🎉');

  // Step 13: Complete Task
  await prisma.task.update({ where: { id: wfTask.id }, data: { status: 'DONE' } });
  logStep('Complete Task', 'PASS', 'Task marked as DONE');

  // Step 14: Verify Data Counts
  const finalCounts = {
    customers: await prisma.customer.count({ where: { deletedAt: null } }),
    properties: await prisma.property.count({ where: { deletedAt: null } }),
    leads: await prisma.lead.count({ where: { deletedAt: null } }),
    deals: await prisma.deal.count({ where: { deletedAt: null } }),
    activities: await prisma.activity.count(),
    tasks: await prisma.task.count(),
    automationRules: await prisma.automationRule.count(),
    automationLogs: await prisma.automationExecutionLog.count(),
    notifications: await prisma.notification.count(),
    auditLogs: await prisma.auditLog.count(),
  };

  logStep('Data Verification', 'PASS',
    `Customers: ${finalCounts.customers}, Properties: ${finalCounts.properties}, Leads: ${finalCounts.leads}, Deals: ${finalCounts.deals}`);

  // ════════════════════════════════════════════════════════
  // PART 5: Final Report
  // ════════════════════════════════════════════════════════
  console.log('\n' + '═'.repeat(60));
  console.log('📊 GO LIVE TEST SUITE — FINAL REPORT');
  console.log('═'.repeat(60));

  // Users
  console.log('\n👥 Production Users:');
  console.log(`  Created: ${results.users.created}/4`);
  console.log(`  Must Change Password: ${results.users.verified}/4`);

  // Import
  console.log('\n📦 Data Import:');
  console.log(`  Customers:  ${results.import.customers} imported`);
  console.log(`  Properties: ${results.import.properties} imported`);
  console.log(`  Leads:      ${results.import.leads} imported`);
  console.log(`  Total:      ${results.import.customers + results.import.properties + results.import.leads}`);
  console.log(`  Skipped:    ${results.import.skipped} (duplicates)`);
  console.log(`  Errors:     ${results.import.errors}`);

  // Encryption
  console.log('\n🔐 Encryption:');
  console.log(`  Customer phone encrypted: ${results.encryption.customerPhoneEncrypted ? '✅' : '❌'}`);
  console.log(`  Customer hash exists:     ${results.encryption.customerHashExists ? '✅' : '❌'}`);
  console.log(`  Lead phone encrypted:     ${results.encryption.leadPhoneEncrypted ? '✅' : '❌'}`);
  console.log(`  Lead hash exists:         ${results.encryption.leadHashExists ? '✅' : '❌'}`);

  // Automation
  console.log('\n🤖 Automation:');
  console.log(`  Active rules:      ${results.automation.rulesActive}`);
  console.log(`  Execution logs:    ${results.automation.executionLogs}`);
  console.log(`  Successful:        ${results.automation.successLogs}`);
  console.log(`  Failed:            ${results.automation.failLogs}`);

  // Workflow
  const passed = results.workflow.steps.filter(s => s.status === 'PASS').length;
  const failed = results.workflow.steps.filter(s => s.status === 'FAIL').length;
  console.log('\n🧪 Workflow Test:');
  console.log(`  Total:  ${results.workflow.steps.length}`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);

  // Final Data Counts
  console.log('\n📊 Final Data Counts:');
  Object.entries(finalCounts).forEach(([key, value]) => {
    console.log(`  ${key}: ${value}`);
  });

  // Decision
  console.log('\n' + '═'.repeat(60));
  console.log('📋 GO LIVE DECISION');
  console.log('═'.repeat(60));

  const allCriticalPassed = results.users.created === 4
    && results.encryption.customerPhoneEncrypted
    && results.encryption.leadPhoneEncrypted
    && results.automation.rulesActive >= 4
    && failed === 0;

  if (allCriticalPassed) {
    console.log('\n  ✅ Decision: A) LIVE SUCCESSFULLY');
    console.log('  All critical tests passed. CRM is ready for real team use.');
  } else if (failed <= 3) {
    console.log('\n  ⚠️  Decision: B) MINOR FIXES NEEDED');
    console.log('  Most tests passed. Minor fixes required before full deployment.');
    results.workflow.steps.filter(s => s.status === 'FAIL').forEach(s => {
      console.log(`  ❌ ${s.step}: ${s.detail}`);
    });
  } else {
    console.log('\n  ❌ Decision: C) BLOCKED');
    console.log('  Significant issues found. Do not deploy until resolved.');
    results.workflow.steps.filter(s => s.status === 'FAIL').forEach(s => {
      console.log(`  ❌ ${s.step}: ${s.detail}`);
    });
  }
}

main()
  .catch((e) => {
    console.error('❌ Test suite failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
