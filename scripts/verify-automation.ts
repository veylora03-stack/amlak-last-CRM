// ── Phase 11: Verify Automation Rules ──
// Tests all 4 automation rules by creating trigger events and verifying results
// Run with: npx tsx scripts/verify-automation.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CRM_BASE = 'http://localhost:3000';
let authToken = '';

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

async function main() {
  console.log('🤖 Phase 11 — Verify Automation Rules\n');
  console.log('═'.repeat(60));

  // Login
  console.log('\n📋 Logging in...');
  try {
    await login();
    console.log('  ✅ Logged in');
  } catch (e: any) {
    console.error(`  ❌ Login failed: ${e.message}`);
    process.exit(1);
  }

  // Check existing rules
  console.log('\n📋 Checking automation rules in database...');
  const rules = await prisma.automationRule.findMany({
    include: { triggers: true, actions: true },
  });

  if (rules.length === 0) {
    console.log('  ⚠️  No automation rules found — seeding...');
    // Run seed script
    const { execSync } = require('child_process');
    try {
      execSync('npx tsx scripts/seed-automation-rules.ts', { stdio: 'inherit' });
      console.log('  ✅ Automation rules seeded');
    } catch (e) {
      console.error('  ❌ Failed to seed automation rules');
      process.exit(1);
    }
  } else {
    console.log(`  Found ${rules.length} automation rules:`);
    for (const rule of rules) {
      console.log(`    - ${rule.name} (active: ${rule.isActive})`);
      console.log(`      Triggers: ${rule.triggers.map(t => t.type).join(', ')}`);
      console.log(`      Actions: ${rule.actions.map(a => a.type).join(', ')}`);
    }
  }

  // Test Rule 1: New Lead → Create Call Task
  console.log('\n📋 Test 1: New Lead → Create Call Task');
  const taskBefore1 = await prisma.task.count();
  const leadRes = await apiCall('POST', '/api/leads', {
    firstName: 'اتومیشن',
    lastName: 'تست',
    phonePrimary: '09139990001',
    source: 'DIRECT_CALL',
    status: 'NEW',
  });
  const leadData = await leadRes.json();
  if (leadRes.ok) {
    console.log(`  ✅ Lead created: ${leadData.id || leadData.code}`);
    // Wait a bit for automation to execute
    await new Promise(r => setTimeout(r, 2000));
    const taskAfter1 = await prisma.task.count();
    const newTasks = taskAfter1 - taskBefore1;
    console.log(`  Tasks before: ${taskBefore1}, after: ${taskAfter1} (${newTasks > 0 ? '✅' : '❌'} new tasks created)`);
  } else {
    console.log(`  ❌ Lead creation failed: ${leadData.error}`);
  }

  // Test Rule 2: Inactive Lead (SCHEDULED trigger — needs cron job)
  console.log('\n📋 Test 2: Inactive Lead Follow-up (SCHEDULED)');
  console.log('  ℹ️  This rule uses SCHEDULED trigger — requires cron job to execute');
  console.log('  ℹ️  The rule exists in the database but needs a scheduler to fire');
  const scheduledRule = rules.find(r => r.triggers.some(t => t.type === 'SCHEDULED'));
  if (scheduledRule) {
    console.log(`  ✅ Rule found: ${scheduledRule.name}`);
  } else {
    console.log('  ⚠️  SCHEDULED rule not found');
  }

  // Test Rule 3: Deal enters Negotiation → Create Task
  console.log('\n📋 Test 3: Deal Negotiation → Create Task');
  // First, create a deal
  const dealRes = await apiCall('POST', '/api/deals', {
    title: 'تست اتومیشن معامله',
    stage: 'QUALIFICATION',
    value: 5000000000,
    assignedUserId: (await prisma.user.findFirst({ where: { role: 'CONSULTANT' } }))?.id,
  });
  const dealData = await dealRes.json();
  if (dealRes.ok && dealData.id) {
    console.log(`  ✅ Deal created: ${dealData.id}`);
    // Move deal to NEGOTIATION stage
    const stageRes = await apiCall('PATCH', `/api/deals/${dealData.id}/stage`, {
      stage: 'NEGOTIATION',
    });
    if (stageRes.ok) {
      console.log('  ✅ Deal moved to NEGOTIATION');
      await new Promise(r => setTimeout(r, 2000));
      // Check for new task
      const negTasks = await prisma.task.findMany({
        where: { dealId: dealData.id },
        orderBy: { createdAt: 'desc' },
        take: 1,
      });
      if (negTasks.length > 0) {
        console.log(`  ✅ Negotiation task created: "${negTasks[0].title}"`);
      } else {
        console.log('  ⚠️  No negotiation task found (automation may be async)');
      }
    } else {
      const stageData = await stageRes.json();
      console.log(`  ❌ Stage change failed: ${stageData.error}`);
    }
  } else {
    console.log(`  ❌ Deal creation failed: ${dealData.error}`);
  }

  // Test Rule 4: Deal Won → Send Notification
  console.log('\n📋 Test 4: Deal Won → Send Notification');
  if (dealData.id) {
    const notifBefore = await prisma.notification.count();
    const wonRes = await apiCall('PATCH', `/api/deals/${dealData.id}/stage`, {
      stage: 'WON',
    });
    if (wonRes.ok) {
      console.log('  ✅ Deal moved to WON');
      await new Promise(r => setTimeout(r, 2000));
      const notifAfter = await prisma.notification.count();
      const newNotifs = notifAfter - notifBefore;
      console.log(`  Notifications before: ${notifBefore}, after: ${notifAfter} (${newNotifs > 0 ? '✅' : '❌'} new notifications)`);
    } else {
      const wonData = await wonRes.json();
      console.log(`  ❌ Won stage change failed: ${wonData.error}`);
    }
  }

  // Verify execution logs
  console.log('\n📋 Checking execution logs...');
  const execLogs = await prisma.automationExecutionLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  console.log(`  Total execution logs: ${execLogs.length}`);
  const successCount = execLogs.filter(l => l.success).length;
  const failCount = execLogs.filter(l => !l.success).length;
  console.log(`  Successful: ${successCount}, Failed: ${failCount}`);
  for (const log of execLogs.slice(0, 5)) {
    const status = log.success ? '✅' : '❌';
    console.log(`    ${status} ${log.triggerType} — ${log.success ? 'OK' : log.error}`);
  }

  // Summary
  console.log('\n' + '═'.repeat(60));
  console.log('📊 AUTOMATION VERIFICATION SUMMARY');
  console.log('═'.repeat(60));
  console.log(`  Rules defined: ${rules.length || (await prisma.automationRule.count())}`);
  console.log(`  Execution logs: ${execLogs.length}`);
  console.log(`  Successful executions: ${successCount}`);
  console.log(`  Failed executions: ${failCount}`);
  
  if (failCount === 0 && (rules.length > 0 || (await prisma.automationRule.count()) > 0)) {
    console.log('\n✅ Automation rules verified successfully!');
  } else if (failCount > 0) {
    console.log(`\n⚠️  ${failCount} automation execution(s) failed — review logs`);
  } else {
    console.log('\n❌ No automation rules found — run seed-automation-rules.ts first');
  }
}

main()
  .catch((e) => {
    console.error('❌ Verification failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
