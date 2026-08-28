// ── Seed Production Users for CRM v1.1 ──
// Phase 11 — Go Live: Create 4 real users with proper roles
// All users must change their password on first login
// Run with: npx tsx scripts/seed-production-users.ts

import { PrismaClient, UserRole } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

interface ProductionUser {
  email: string;
  name: string;
  role: UserRole;
  tempPassword: string;
  description: string;
}

const PRODUCTION_USERS: ProductionUser[] = [
  {
    email: 'admin@crm.ir',
    name: 'مدیر سیستم',
    role: UserRole.ADMIN,
    tempPassword: 'Admin@1404',
    description: 'مدیر کل سیستم — دسترسی کامل به تمام بخش‌ها',
  },
  {
    email: 'manager@crm.ir',
    name: 'سارا احمدی',
    role: UserRole.MANAGER,
    tempPassword: 'Manager@1404',
    description: 'مدیر فروش — مشاهده گزارش‌ها، مدیریت لیدها و معاملات',
  },
  {
    email: 'consultant@crm.ir',
    name: 'علی رضایی',
    role: UserRole.CONSULTANT,
    tempPassword: 'Consult@1404',
    description: 'مشاور املاک — ثبت لید، تماس، بازدید و معامله',
  },
  {
    email: 'viewer@crm.ir',
    name: 'نازنین محمدی',
    role: UserRole.VIEWER,
    tempPassword: 'Viewer@1404',
    description: 'ناظر — فقط مشاهده اطلاعات و گزارش‌ها',
  },
];

async function main() {
  console.log('🚀 Phase 11 — Seeding Production Users...\n');

  const results = {
    created: 0,
    updated: 0,
    skipped: 0,
    errors: [] as string[],
  };

  for (const userData of PRODUCTION_USERS) {
    try {
      const existing = await prisma.user.findUnique({
        where: { email: userData.email },
      });

      if (existing) {
        // Update existing user — reset password and ensure mustChangePassword is true
        await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: userData.name,
            role: userData.role,
            password: await hash(userData.tempPassword, 12),
            mustChangePassword: true,
            isActive: true,
          },
        });
        results.updated++;
        console.log(`  ✅ Updated: ${userData.email} (${userData.role}) — must change password`);
      } else {
        // Create new user
        await prisma.user.create({
          data: {
            email: userData.email,
            name: userData.name,
            role: userData.role,
            password: await hash(userData.tempPassword, 12),
            mustChangePassword: true,
            isActive: true,
          },
        });
        results.created++;
        console.log(`  ✅ Created: ${userData.email} (${userData.role}) — must change password`);
      }
    } catch (error: any) {
      results.errors.push(`${userData.email}: ${error.message}`);
      console.error(`  ❌ Error: ${userData.email} — ${error.message}`);
    }
  }

  // Print summary
  console.log('\n' + '─'.repeat(60));
  console.log('📊 Production Users Summary:');
  console.log(`  Created: ${results.created}`);
  console.log(`  Updated: ${results.updated}`);
  console.log(`  Skipped: ${results.skipped}`);
  console.log(`  Errors:  ${results.errors.length}`);

  if (results.errors.length > 0) {
    console.log('\n❌ Errors:');
    results.errors.forEach(e => console.log(`  - ${e}`));
  }

  // Print credential table
  console.log('\n' + '─'.repeat(60));
  console.log('📋 Production Credentials (TEMPORARY — must change on first login):');
  console.log('─'.repeat(60));
  console.log('| Role       | Email              | Temp Password   |');
  console.log('|------------|-------------------|-----------------|');
  for (const u of PRODUCTION_USERS) {
    console.log(`| ${u.role.padEnd(10)} | ${u.email.padEnd(18)} | ${u.tempPassword.padEnd(15)} |`);
  }
  console.log('─'.repeat(60));
  console.log('⚠️  All users MUST change their password on first login!');

  // Verify all users exist
  const allUsers = await prisma.user.findMany({
    where: { email: { in: PRODUCTION_USERS.map(u => u.email) } },
    select: { email: true, name: true, role: true, mustChangePassword: true, isActive: true },
  });

  console.log('\n🔍 Verification:');
  for (const user of allUsers) {
    const status = user.mustChangePassword ? '🔒 Must Change Password' : '✅ Password Set';
    const active = user.isActive ? '🟢 Active' : '🔴 Inactive';
    console.log(`  ${user.email} — ${user.role} — ${status} — ${active}`);
  }

  const totalExpected = PRODUCTION_USERS.length;
  const totalFound = allUsers.length;
  if (totalFound === totalExpected) {
    console.log(`\n✅ All ${totalExpected} production users are ready!`);
  } else {
    console.log(`\n⚠️  Expected ${totalExpected} users, found ${totalFound}`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
