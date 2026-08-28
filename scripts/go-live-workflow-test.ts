// ── Phase 11: Final Workflow Test ──
// Full scenario: Customer inquiry → Lead creation → Assignment → Contact → Visit → Deal → Pipeline → Dashboard
// Run with: npx tsx scripts/go-live-workflow-test.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CRM_BASE = 'http://localhost:3000';
let authToken = '';
let adminUser: any = null;
let consultantUser: any = null;

const testResults: { step: string; status: 'PASS' | 'FAIL' | 'SKIP'; detail: string }[] = [];

async function apiCall(method: string, path: string, body?: any) {
  const res = await fetch(`${CRM_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${authToken}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { res, data };
}

function recordStep(step: string, status: 'PASS' | 'FAIL' | 'SKIP', detail: string) {
  testResults.push({ step, status, detail });
  const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⏭️';
  console.log(`  ${icon} ${step}: ${detail}`);
}

async function main() {
  console.log('🧪 Phase 11 — Final Workflow Test\n');
  console.log('═'.repeat(60));

  // ── Step 0: Login ──
  console.log('\n📋 Step 0: Login');
  const loginRes = await apiCall('POST', '/api/auth', {
    email: 'admin@crm.ir',
    password: 'Admin@1404',
  });
  if (loginRes.res.ok) {
    authToken = loginRes.data.session.token;
    adminUser = loginRes.data.user;
    recordStep('Login', 'PASS', `Logged in as ${adminUser.name} (${adminUser.role})`);
  } else {
    recordStep('Login', 'FAIL', loginRes.data.error);
    process.exit(1);
  }

  // Get consultant user
  consultantUser = await prisma.user.findFirst({ where: { role: 'CONSULTANT', isActive: true } });
  if (!consultantUser) {
    recordStep('Get Consultant', 'FAIL', 'No active consultant found');
  } else {
    recordStep('Get Consultant', 'PASS', `Found: ${consultantUser.name}`);
  }

  // ── Step 1: Customer Inquiry → Create Customer ──
  console.log('\n📋 Step 1: Customer Inquiry → Create Customer');
  const customerRes = await apiCall('POST', '/api/customers', {
    firstName: 'مشتری',
    lastName: 'تست ورک‌فلو',
    phonePrimary: '09138880001',
    source: 'DIRECT_CALL',
    role: 'BUY_REQUESTER',
    description: 'مشتری برای تست ورک‌فلو Go Live',
  });
  if (customerRes.res.ok || customerRes.res.status === 201) {
    recordStep('Create Customer', 'PASS', `Customer created: ${customerRes.data.code || customerRes.data.id}`);
  } else {
    recordStep('Create Customer', 'FAIL', customerRes.data.error || 'Unknown error');
  }
  const customerId = customerRes.data.id;

  // ── Step 2: Lead Creation ──
  console.log('\n📋 Step 2: Lead Creation');
  const leadRes = await apiCall('POST', '/api/leads', {
    firstName: 'لید',
    lastName: 'تست ورک‌فلو',
    phonePrimary: '09138880002',
    source: 'WEBSITE',
    status: 'NEW',
    estimatedValue: 5000000000,
    customerId: customerId || undefined,
    description: 'لید برای تست ورک‌فلو Go Live',
  });
  if (leadRes.res.ok || leadRes.res.status === 201) {
    recordStep('Create Lead', 'PASS', `Lead created: ${leadRes.data.code || leadRes.data.id}`);
  } else {
    recordStep('Create Lead', 'FAIL', leadRes.data.error || 'Unknown error');
  }
  const leadId = leadRes.data.id;

  // ── Step 3: Assign Consultant to Lead ──
  console.log('\n📋 Step 3: Assign Consultant to Lead');
  if (leadId && consultantUser) {
    const assignRes = await apiCall('PUT', `/api/leads/${leadId}`, {
      assignedUserId: consultantUser.id,
    });
    if (assignRes.res.ok) {
      recordStep('Assign Lead', 'PASS', `Assigned to ${consultantUser.name}`);
    } else {
      recordStep('Assign Lead', 'FAIL', assignRes.data.error || 'Unknown error');
    }
  } else {
    recordStep('Assign Lead', 'SKIP', 'No lead or consultant');
  }

  // ── Step 4: Contact Lead (Update Status) ──
  console.log('\n📋 Step 4: Contact Lead');
  if (leadId) {
    const contactRes = await apiCall('PATCH', `/api/leads/${leadId}/status`, {
      status: 'CONTACTED',
    });
    if (contactRes.res.ok) {
      recordStep('Contact Lead', 'PASS', 'Status changed to CONTACTED');
    } else {
      recordStep('Contact Lead', 'FAIL', contactRes.data.error || 'Unknown error');
    }
  } else {
    recordStep('Contact Lead', 'SKIP', 'No lead');
  }

  // ── Step 5: Create Activity (Call) ──
  console.log('\n📋 Step 5: Create Activity (Call)');
  const activityRes = await apiCall('POST', '/api/activities', {
    type: 'CALL',
    subject: 'تماس اولیه با مشتری',
    description: 'مشتری به دنبال آپارتمان ۲ خوابه در منطقه آپادانا است',
    leadId: leadId || undefined,
    customerId: customerId || undefined,
    isCompleted: true,
  });
  if (activityRes.res.ok || activityRes.res.status === 201) {
    recordStep('Create Activity', 'PASS', `Activity created: ${activityRes.data.id}`);
  } else {
    recordStep('Create Activity', 'FAIL', activityRes.data.error || 'Unknown error');
  }

  // ── Step 6: Create Task (Follow-up) ──
  console.log('\n📋 Step 6: Create Task');
  const taskRes = await apiCall('POST', '/api/tasks', {
    title: 'پیگیری مشتری تست ورک‌فلو',
    description: 'تماس مجدد برای تنظیم بازدید',
    priority: 'HIGH',
    status: 'TODO',
    leadId: leadId || undefined,
    assignedUserId: consultantUser?.id || undefined,
    dueDate: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
  });
  if (taskRes.res.ok || taskRes.res.status === 201) {
    recordStep('Create Task', 'PASS', `Task created: ${taskRes.data.id}`);
  } else {
    recordStep('Create Task', 'FAIL', taskRes.data.error || 'Unknown error');
  }

  // ── Step 7: Qualify Lead ──
  console.log('\n📋 Step 7: Qualify Lead');
  if (leadId) {
    const qualifyRes = await apiCall('PATCH', `/api/leads/${leadId}/status`, {
      status: 'QUALIFIED',
    });
    if (qualifyRes.res.ok) {
      recordStep('Qualify Lead', 'PASS', 'Status changed to QUALIFIED');
    } else {
      recordStep('Qualify Lead', 'FAIL', qualifyRes.data.error || 'Unknown error');
    }
  }

  // ── Step 8: Schedule Visit ──
  console.log('\n📋 Step 8: Schedule Visit');
  if (leadId) {
    const visitRes = await apiCall('PATCH', `/api/leads/${leadId}/status`, {
      status: 'VISIT_SCHEDULED',
    });
    if (visitRes.res.ok) {
      recordStep('Schedule Visit', 'PASS', 'Status changed to VISIT_SCHEDULED');
    } else {
      recordStep('Schedule Visit', 'FAIL', visitRes.data.error || 'Unknown error');
    }
  }

  // ── Step 9: Create Visit Activity ──
  console.log('\n📋 Step 9: Create Visit Activity');
  const visitActRes = await apiCall('POST', '/api/activities', {
    type: 'VISIT',
    subject: 'بازدید از ملک آپادانا',
    description: 'بازدید با موفقیت انجام شد. مشتری علاقه‌مند است.',
    leadId: leadId || undefined,
    isCompleted: true,
  });
  if (visitActRes.res.ok || visitActRes.status === 201) {
    recordStep('Visit Activity', 'PASS', `Visit activity created: ${visitActRes.data.id}`);
  } else {
    recordStep('Visit Activity', 'FAIL', visitActRes.data.error || 'Unknown error');
  }

  // ── Step 10: Convert Lead to Deal ──
  console.log('\n📋 Step 10: Convert Lead to Deal');
  let dealId: string | null = null;
  if (leadId) {
    const convertRes = await apiCall('POST', `/api/leads/${leadId}/convert`, {
      title: 'معامله آپارتمان آپادانا',
      value: 5000000000,
      stage: 'QUALIFICATION',
      assignedUserId: consultantUser?.id || undefined,
    });
    if (convertRes.res.ok || convertRes.res.status === 201) {
      dealId = convertRes.data.deal?.id || convertRes.data.id;
      recordStep('Convert Lead', 'PASS', `Deal created: ${dealId || convertRes.data.code}`);
    } else {
      recordStep('Convert Lead', 'FAIL', convertRes.data.error || 'Unknown error');
    }
  }

  // ── Step 11: Move Deal through Pipeline ──
  console.log('\n📋 Step 11: Move Deal through Pipeline');
  const pipelineStages = ['PROPOSAL', 'NEGOTIATION', 'CLOSING'];
  if (dealId) {
    for (const stage of pipelineStages) {
      const stageRes = await apiCall('PATCH', `/api/deals/${dealId}/stage`, {
        stage,
      });
      if (stageRes.res.ok) {
        recordStep(`Deal → ${stage}`, 'PASS', `Stage changed to ${stage}`);
      } else {
        recordStep(`Deal → ${stage}`, 'FAIL', stageRes.data.error || 'Unknown error');
      }
    }
  } else {
    recordStep('Pipeline Move', 'SKIP', 'No deal created');
  }

  // ── Step 12: Win Deal ──
  console.log('\n📋 Step 12: Win Deal');
  if (dealId) {
    const winRes = await apiCall('PATCH', `/api/deals/${dealId}/stage`, {
      stage: 'WON',
    });
    if (winRes.res.ok) {
      recordStep('Win Deal', 'PASS', 'Deal WON! 🎉');
    } else {
      recordStep('Win Deal', 'FAIL', winRes.data.error || 'Unknown error');
    }
  }

  // ── Step 13: Complete Task ──
  console.log('\n📋 Step 13: Complete Task');
  if (taskRes.data?.id) {
    const completeRes = await apiCall('POST', `/api/tasks/${taskRes.data.id}/complete`, {});
    if (completeRes.res.ok) {
      recordStep('Complete Task', 'PASS', 'Task marked as DONE');
    } else {
      recordStep('Complete Task', 'FAIL', completeRes.data.error || 'Unknown error');
    }
  }

  // ── Step 14: Verify Dashboard Update ──
  console.log('\n📋 Step 14: Verify Dashboard Update');
  const dashboardRes = await apiCall('GET', '/api/dashboard');
  if (dashboardRes.res.ok) {
    const dashData = dashboardRes.data;
    recordStep('Dashboard', 'PASS', `Dashboard data loaded — ${Object.keys(dashData).length} fields`);
  } else {
    recordStep('Dashboard', 'FAIL', dashboardRes.data.error || 'Unknown error');
  }

  // ── Step 15: Verify Sales Dashboard ──
  console.log('\n📋 Step 15: Verify Sales Dashboard');
  const salesDashRes = await apiCall('GET', '/api/sales-dashboard');
  if (salesDashRes.res.ok) {
    const salesData = salesDashRes.data;
    recordStep('Sales Dashboard', 'PASS', `Sales dashboard loaded — ${Object.keys(salesData).length} fields`);
  } else {
    recordStep('Sales Dashboard', 'FAIL', salesDashRes.data.error || 'Unknown error');
  }

  // ── Step 16: Verify Pipeline Stats ──
  console.log('\n📋 Step 16: Verify Pipeline Stats');
  const pipelineRes = await apiCall('GET', '/api/deals/pipeline');
  if (pipelineRes.res.ok) {
    recordStep('Pipeline Stats', 'PASS', 'Pipeline data loaded');
  } else {
    recordStep('Pipeline Stats', 'FAIL', pipelineRes.data.error || 'Unknown error');
  }

  // ── Step 17: Verify Lead Stats ──
  console.log('\n📋 Step 17: Verify Lead Stats');
  const leadStatsRes = await apiCall('GET', '/api/leads/stats');
  if (leadStatsRes.res.ok) {
    recordStep('Lead Stats', 'PASS', 'Lead stats loaded');
  } else {
    recordStep('Lead Stats', 'FAIL', leadStatsRes.data.error || 'Unknown error');
  }

  // ── Step 18: Verify Deal Stats ──
  console.log('\n📋 Step 18: Verify Deal Stats');
  const dealStatsRes = await apiCall('GET', '/api/deals/stats');
  if (dealStatsRes.res.ok) {
    recordStep('Deal Stats', 'PASS', 'Deal stats loaded');
  } else {
    recordStep('Deal Stats', 'FAIL', dealStatsRes.data.error || 'Unknown error');
  }

  // ── Step 19: Verify Automation Execution Logs ──
  console.log('\n📋 Step 19: Verify Automation Execution Logs');
  const execLogs = await prisma.automationExecutionLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  const successLogs = execLogs.filter(l => l.success).length;
  const failLogs = execLogs.filter(l => !l.success).length;
  recordStep('Automation Logs', execLogs.length > 0 ? 'PASS' : 'FAIL',
    `${execLogs.length} logs: ${successLogs} success, ${failLogs} failed`);

  // ── Step 20: Verify Audit Trail ──
  console.log('\n📋 Step 20: Verify Audit Trail');
  const auditLogs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  recordStep('Audit Trail', auditLogs.length > 0 ? 'PASS' : 'FAIL',
    `${auditLogs.length} recent audit entries`);

  // ── Step 21: Verify Password Change ──
  console.log('\n📋 Step 21: Verify Password Change API');
  const changePwdRes = await apiCall('POST', '/api/auth/change-password', {
    currentPassword: 'Admin@1404',
    newPassword: 'Admin@1404New!',
  });
  if (changePwdRes.res.ok) {
    recordStep('Password Change API', 'PASS', 'Password change endpoint works');
    // Change back
    await apiCall('POST', '/api/auth/change-password', {
      currentPassword: 'Admin@1404New!',
      newPassword: 'Admin@1404',
    });
  } else {
    recordStep('Password Change API', 'FAIL', changePwdRes.data.error || 'Unknown error');
  }

  // ── Final Summary ──
  console.log('\n' + '═'.repeat(60));
  console.log('📊 FINAL WORKFLOW TEST SUMMARY');
  console.log('═'.repeat(60));

  const passed = testResults.filter(r => r.status === 'PASS').length;
  const failed = testResults.filter(r => r.status === 'FAIL').length;
  const skipped = testResults.filter(r => r.status === 'SKIP').length;

  console.log(`  Total Tests:  ${testResults.length}`);
  console.log(`  Passed:       ${passed} ✅`);
  console.log(`  Failed:       ${failed} ❌`);
  console.log(`  Skipped:      ${skipped} ⏭️`);

  if (failed > 0) {
    console.log('\n❌ Failed Tests:');
    testResults.filter(r => r.status === 'FAIL').forEach(r => {
      console.log(`  - ${r.step}: ${r.detail}`);
    });
  }

  console.log('\n' + '─'.repeat(60));

  if (failed === 0) {
    console.log('✅ ALL WORKFLOW TESTS PASSED — CRM is ready for Go Live!');
  } else if (failed <= 3) {
    console.log(`⚠️  ${failed} test(s) failed — minor fixes needed before Go Live`);
  } else {
    console.log(`❌ ${failed} test(s) failed — significant issues need resolution`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Workflow test failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
