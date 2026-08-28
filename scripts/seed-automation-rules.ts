// ── Seed Automation Rules for Real Estate CRM ──
// Creates 4 initial automation rules for business workflow
// Run with: npx tsx scripts/seed-automation-rules.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔧 Seeding automation rules...');

  // Rule 1: New Lead → Create Initial Call Task
  const rule1 = await prisma.automationRule.upsert({
    where: { id: 'rule-new-lead-initial-call' },
    update: {},
    create: {
      id: 'rule-new-lead-initial-call',
      name: 'تماس اولیه لید جدید',
      description: 'وقتی لید جدید ایجاد شد، یک Task تماس اولیه برای مشاور مربوطه ایجاد می‌شود',
      isActive: true,
      triggers: {
        create: {
          type: 'LEAD_CREATED',
          condition: null,
        },
      },
      actions: {
        create: {
          type: 'CREATE_TASK',
          params: JSON.stringify({
            title: 'تماس اولیه با لید',
            description: 'با لید جدید تماس بگیرید و اطلاعات اولیه را ثبت کنید',
            priority: 'HIGH',
            dueDate: null, // Will be set to today + 1 day by automation engine
          }),
        },
      },
    },
  });
  console.log(`  ✅ Rule 1: ${rule1.name}`);

  // Rule 2: Inactive Lead (3 days) → Create Follow-up Task
  const rule2 = await prisma.automationRule.upsert({
    where: { id: 'rule-inactive-lead-followup' },
    update: {},
    create: {
      id: 'rule-inactive-lead-followup',
      name: 'پیگیری لید بدون فعالیت',
      description: 'اگر لید بدون فعالیت ۳ روز بود، یک Task پیگیری برای مشاور ایجاد می‌شود',
      isActive: true,
      triggers: {
        create: {
          type: 'SCHEDULED',
          condition: JSON.stringify({ checkInactivity: true, days: 3 }),
        },
      },
      actions: {
        create: {
          type: 'CREATE_TASK',
          params: JSON.stringify({
            title: 'پیگیری لید بدون فعالیت',
            description: 'این لید بیش از ۳ روز بدون فعالیت بوده. لطفاً پیگیری کنید',
            priority: 'MEDIUM',
          }),
        },
      },
    },
  });
  console.log(`  ✅ Rule 2: ${rule2.name}`);

  // Rule 3: Deal enters Negotiation → Create Negotiation Task
  const rule3 = await prisma.automationRule.upsert({
    where: { id: 'rule-deal-negotiation-task' },
    update: {},
    create: {
      id: 'rule-deal-negotiation-task',
      name: 'Task مذاکره معامله',
      description: 'وقتی معامله وارد مرحله مذاکره شد، یک Task مذاکره ایجاد می‌شود',
      isActive: true,
      triggers: {
        create: {
          type: 'DEAL_STAGE_CHANGED',
          condition: JSON.stringify({ newStage: 'NEGOTIATION' }),
        },
      },
      actions: {
        create: {
          type: 'CREATE_TASK',
          params: JSON.stringify({
            title: 'مذاکره معامله',
            description: 'معامله وارد مرحله مذاکره شده. آماده‌سازی شرایط و مذاکره با مشتری',
            priority: 'HIGH',
          }),
        },
      },
    },
  });
  console.log(`  ✅ Rule 3: ${rule3.name}`);

  // Rule 4: Deal Won → Log Success Activity
  const rule4 = await prisma.automationRule.upsert({
    where: { id: 'rule-deal-won-activity' },
    update: {},
    create: {
      id: 'rule-deal-won-activity',
      name: 'ثبت فعالیت موفقیت معامله',
      description: 'وقتی معامله موفق شد، یک Activity موفقیت ثبت می‌شود',
      isActive: true,
      triggers: {
        create: {
          type: 'DEAL_STAGE_CHANGED',
          condition: JSON.stringify({ newStage: 'WON' }),
        },
      },
      actions: {
        create: {
          type: 'SEND_NOTIFICATION',
          params: JSON.stringify({
            notificationType: 'STATUS_CHANGED',
            title: 'معامله موفق!',
            message: 'معامله با موفقیت بسته شد',
          }),
        },
      },
    },
  });
  console.log(`  ✅ Rule 4: ${rule4.name}`);

  console.log('\n🎉 All 4 automation rules seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
