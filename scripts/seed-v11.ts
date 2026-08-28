import { PrismaClient, LeadSource, LeadStatus, DealStage, ActivityType, TaskStatus, TaskPriority } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding v1.1 test data...');

  // Get an existing user and region for references
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const consultant = await prisma.user.findFirst({ where: { role: 'CONSULTANT' } });
  const region = await prisma.region.findFirst();
  const customer = await prisma.customer.findFirst();

  if (!admin) { console.error('No admin user found'); return; }
  if (!region) { console.error('No region found'); return; }

  const assignedUser = consultant || admin;

  // ── 5 Leads ──
  const leads: any[] = [];
  for (let i = 1; i <= 5; i++) {
    const lead = await prisma.lead.create({
      data: {
        code: `LD-${String(i).padStart(4, '0')}`,
        firstName: `نام${i}`,
        lastName: `نام خانوادگی${i}`,
        fullName: `نام${i} نام خانوادگی${i}`,
        phonePrimary: `0913${String(1000000 + i).slice(1)}000`,
        phoneHash: `hash_phone_${i}_${Date.now()}`,
        email: i % 2 === 0 ? `lead${i}@example.com` : null,
        company: i === 1 ? 'شرانل نمونه' : null,
        source: [LeadSource.WEBSITE, LeadSource.REFERRAL, LeadSource.DIVAR, LeadSource.DIRECT_CALL, LeadSource.SOCIAL_MEDIA][i - 1],
        status: [LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.QUALIFIED, LeadStatus.PROPOSAL_SENT, LeadStatus.NEGOTIATION][i - 1],
        score: i * 10,
        estimatedValue: BigInt(100000000 * i),
        description: `تست سرنمای ${i}`,
        regionId: region.id,
        assignedUserId: assignedUser.id,
        customerId: i === 5 && customer ? customer.id : null,
      }
    });
    leads.push(lead);
    console.log(`  Created Lead: ${lead.code}`);

    // Add tags to leads
    if (i <= 2) {
      await prisma.leadTag.create({ data: { leadId: lead.id, tag: 'VIP' } });
      await prisma.leadTag.create({ data: { leadId: lead.id, tag: 'خریدار' } });
    }

    // Add score history
    if (i > 1) {
      await prisma.leadScoreHistory.create({
        data: { leadId: lead.id, oldScore: (i - 1) * 10, newScore: i * 10, reason: 'ارزیابی مجدد' }
      });
    }
  }

  // ── 3 Deals ──
  const deals: any[] = [];
  for (let i = 1; i <= 3; i++) {
    const deal = await prisma.deal.create({
      data: {
        code: `DL-${String(i).padStart(4, '0')}`,
        title: `معامله آزمایشی ${i}`,
        stage: [DealStage.QUALIFICATION, DealStage.PROPOSAL, DealStage.NEGOTIATION][i - 1],
        value: BigInt(500000000 * i),
        probability: [30, 60, 80][i - 1],
        leadId: leads[i - 1].id,
        customerId: customer?.id,
        assignedUserId: admin.id,
        description: `تست معامله ${i}`,
      }
    });
    deals.push(deal);
    console.log(`  Created Deal: ${deal.code}`);

    // Stage history
    await prisma.dealStageHistory.create({
      data: {
        dealId: deal.id,
        oldStage: null,
        newStage: DealStage.QUALIFICATION,
        note: 'ایجاد معامله',
        changedBy: admin.id,
      }
    });
  }

  // ── 5 Activities ──
  for (let i = 1; i <= 5; i++) {
    const activity = await prisma.activity.create({
      data: {
        type: [ActivityType.CALL, ActivityType.EMAIL, ActivityType.MEETING, ActivityType.NOTE, ActivityType.OTHER][i - 1],
        subject: `فعالیت آزمایشی ${i}`,
        description: `توضیحات فعالیت ${i}`,
        startDate: new Date(Date.now() - (5 - i) * 86400000),
        duration: [15, 5, 60, 0, 10][i - 1],
        isCompleted: i <= 2,
        completedAt: i <= 2 ? new Date() : null,
        userId: admin.id,
        leadId: i <= 3 ? leads[i - 1].id : null,
        dealId: i === 4 ? deals[0].id : null,
        customerId: i === 5 && customer ? customer.id : null,
      }
    });
    console.log(`  Created Activity: ${activity.id.slice(0, 8)}...`);
  }

  // ── 5 Tasks ──
  for (let i = 1; i <= 5; i++) {
    const task = await prisma.task.create({
      data: {
        title: `وظیفه آزمایشی ${i}`,
        description: `توضیحات وظیفه ${i}`,
        status: [TaskStatus.TODO, TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.DONE, TaskStatus.CANCELLED][i - 1],
        priority: [TaskPriority.HIGH, TaskPriority.MEDIUM, TaskPriority.LOW, TaskPriority.URGENT, TaskPriority.MEDIUM][i - 1],
        dueDate: new Date(Date.now() + i * 86400000),
        completedAt: i === 4 ? new Date() : null,
        assignedUserId: assignedUser.id,
        createdById: admin.id,
        leadId: i <= 2 ? leads[i - 1].id : null,
        dealId: i === 3 ? deals[0].id : null,
        customerId: i === 4 && customer ? customer.id : null,
      }
    });
    console.log(`  Created Task: ${task.id.slice(0, 8)}...`);
  }

  // ── Summary ──
  const leadCount = await prisma.lead.count();
  const dealCount = await prisma.deal.count();
  const activityCount = await prisma.activity.count();
  const taskCount = await prisma.task.count();
  const leadTagCount = await prisma.leadTag.count();
  const scoreHistoryCount = await prisma.leadScoreHistory.count();
  const stageHistoryCount = await prisma.dealStageHistory.count();

  console.log('\n📊 Seed Summary:');
  console.log(`  Leads: ${leadCount}`);
  console.log(`  LeadTags: ${leadTagCount}`);
  console.log(`  LeadScoreHistories: ${scoreHistoryCount}`);
  console.log(`  Deals: ${dealCount}`);
  console.log(`  DealStageHistories: ${stageHistoryCount}`);
  console.log(`  Activities: ${activityCount}`);
  console.log(`  Tasks: ${taskCount}`);
}

main()
  .then(() => {
    console.log('\n✅ v1.1 seed completed');
    return prisma.$disconnect();
  })
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    return prisma.$disconnect();
  });
