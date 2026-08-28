const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  // ── Regression: v1.0 data intact ──
  console.log('=== v1.0 Data Regression Check ===');
  const userCount = await prisma.user.count();
  const customerCount = await prisma.customer.count();
  const propertyCount = await prisma.property.count();
  const reqCount = await prisma.customerRequirement.count();
  const contractCount = await prisma.rentalContract.count();
  const regionCount = await prisma.region.count();
  const auditCount = await prisma.auditLog.count();
  
  console.log('Users:', userCount, '(expected 7)');
  console.log('Customers:', customerCount, '(expected 69)');
  console.log('Properties:', propertyCount, '(expected 330)');
  console.log('Requirements:', reqCount, '(expected 45)');
  console.log('Contracts:', contractCount, '(expected 0)');
  console.log('Regions:', regionCount, '(expected 20)');
  console.log('AuditLogs:', auditCount, '(expected 164)');
  
  // ── v1.1 data check ──
  console.log('\n=== v1.1 New Data Check ===');
  const leadCount = await prisma.lead.count();
  const dealCount = await prisma.deal.count();
  const activityCount = await prisma.activity.count();
  const taskCount = await prisma.task.count();
  const leadTagCount = await prisma.leadTag.count();
  const scoreHistCount = await prisma.leadScoreHistory.count();
  const dealStageHistCount = await prisma.dealStageHistory.count();
  const autoRuleCount = await prisma.automationRule.count();
  
  console.log('Leads:', leadCount, '(expected 5)');
  console.log('Deals:', dealCount, '(expected 3)');
  console.log('Activities:', activityCount, '(expected 5)');
  console.log('Tasks:', taskCount, '(expected 5)');
  console.log('LeadTags:', leadTagCount, '(expected 4)');
  console.log('LeadScoreHistory:', scoreHistCount, '(expected 4)');
  console.log('DealStageHistory:', dealStageHistCount, '(expected 3)');
  console.log('AutomationRules:', autoRuleCount, '(expected 0)');
  
  // ── Customer hash fields ──
  console.log('\n=== Hash Fields Check ===');
  const leadsWithHash = await prisma.lead.findMany({ where: { phoneHash: { not: null } } });
  console.log('Leads with phoneHash:', leadsWithHash.length);
  
  // ── FK integrity spot check ──
  console.log('\n=== FK Integrity Check ===');
  const leadWithUser = await prisma.lead.findFirst({ include: { assignedUser: true } });
  console.log('Lead->User FK:', leadWithUser?.assignedUser ? 'OK' : 'MISSING');
  const dealWithLead = await prisma.deal.findFirst({ include: { lead: true } });
  console.log('Deal->Lead FK:', dealWithLead?.lead ? 'OK' : 'MISSING');
  const activityWithUser = await prisma.activity.findFirst({ include: { user: true } });
  console.log('Activity->User FK:', activityWithUser?.user ? 'OK' : 'MISSING');
  const taskWithUser = await prisma.task.findFirst({ include: { assignedUser: true } });
  console.log('Task->User FK:', taskWithUser?.assignedUser ? 'OK' : 'MISSING');
  
  // ── DB Integrity ──
  const integrity = await prisma.$queryRaw`PRAGMA integrity_check`;
  console.log('\nDatabase integrity:', integrity[0].integrity_check);
  
  // ── v1.0 table structure unchanged ──
  console.log('\n=== v1.0 Table Structure Check ===');
  const userCols = await prisma.$queryRaw`PRAGMA table_info(User)`;
  console.log('User columns:', userCols.map(c => c.name).join(', '));
  const customerCols = await prisma.$queryRaw`PRAGMA table_info(Customer)`;
  console.log('Customer has phoneHash:', customerCols.some(c => c.name === 'phoneHash'));
  console.log('Customer has nationalIdHash:', customerCols.some(c => c.name === 'nationalIdHash'));
}
main().then(() => prisma.$disconnect()).catch(e => { console.error(e); prisma.$disconnect(); });
