const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  // Integrity
  const integrity = await prisma.$queryRaw`PRAGMA integrity_check`;
  console.log('INTEGRITY:', integrity[0].integrity_check);

  // v1.0 data counts
  const v10 = {
    User: await prisma.user.count(),
    Customer: await prisma.customer.count(),
    Property: await prisma.property.count(),
    CustomerRequirement: await prisma.customerRequirement.count(),
    RentalContract: await prisma.rentalContract.count(),
    Region: await prisma.region.count(),
    AuditLog: await prisma.auditLog.count(),
  };
  console.log('V10_DATA:', JSON.stringify(v10));

  // v1.1 data counts
  const v11 = {
    Lead: await prisma.lead.count(),
    LeadTag: await prisma.leadTag.count(),
    LeadScoreHistory: await prisma.leadScoreHistory.count(),
    Deal: await prisma.deal.count(),
    DealStageHistory: await prisma.dealStageHistory.count(),
    Activity: await prisma.activity.count(),
    Task: await prisma.task.count(),
    AutomationRule: await prisma.automationRule.count(),
    AutomationTrigger: await prisma.automationTrigger.count(),
    AutomationAction: await prisma.automationAction.count(),
    AutomationExecutionLog: await prisma.automationExecutionLog.count(),
  };
  console.log('V11_DATA:', JSON.stringify(v11));

  // Customer hash columns
  const custCols = await prisma.$queryRaw`PRAGMA table_info(Customer)`;
  const hasPhoneHash = custCols.some(c => c.name === 'phoneHash');
  const hasNatIdHash = custCols.some(c => c.name === 'nationalIdHash');
  console.log('CUSTOMER_HASH_COLS: phoneHash=' + hasPhoneHash + ' nationalIdHash=' + hasNatIdHash);

  // Total tables
  const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table'`;
  console.log('TOTAL_TABLES:', tables.length);

  // FK spot check
  const lead = await prisma.lead.findFirst({ include: { assignedUser: true, region: true } });
  console.log('LEAD_FK: assignedUser=' + (lead?.assignedUser ? 'OK' : 'NULL') + ' region=' + (lead?.region ? 'OK' : 'NULL'));
  const deal = await prisma.deal.findFirst({ include: { lead: true, assignedUser: true } });
  console.log('DEAL_FK: lead=' + (deal?.lead ? 'OK' : 'NULL') + ' assignedUser=' + (deal?.assignedUser ? 'OK' : 'NULL'));
  const act = await prisma.activity.findFirst({ include: { user: true, lead: true } });
  console.log('ACTIVITY_FK: user=' + (act?.user ? 'OK' : 'NULL') + ' lead=' + (act?.lead ? 'OK' : 'NULL'));
  const task = await prisma.task.findFirst({ include: { assignedUser: true, createdBy: true } });
  console.log('TASK_FK: assignedUser=' + (task?.assignedUser ? 'OK' : 'NULL') + ' createdBy=' + (task?.createdBy ? 'OK' : 'NULL'));

  // Migration destructive check
  const sql = require('fs').readFileSync('prisma/migrations/20260801_crm_v1_1_initial/migration.sql', 'utf8');
  const hasDropTable = sql.includes('DROP TABLE');
  const hasDropCol = sql.includes('DROP COLUMN');
  const hasDelete = sql.includes('DELETE FROM');
  console.log('MIGRATION_SAFE: noDropTable=' + !hasDropTable + ' noDropColumn=' + !hasDropCol + ' noDelete=' + !hasDelete);

  // Count operations
  const createTableCount = (sql.match(/CREATE TABLE/g) || []).length;
  const alterTableCount = (sql.match(/ALTER TABLE/g) || []).length;
  const createIndexCount = (sql.match(/CREATE.*INDEX/g) || []).length;
  console.log('MIGRATION_OPS: createTable=' + createTableCount + ' alterTable=' + alterTableCount + ' createIndex=' + createIndexCount);
}
main().then(() => prisma.$disconnect()).catch(e => { console.error(e.message); prisma.$disconnect(); });
