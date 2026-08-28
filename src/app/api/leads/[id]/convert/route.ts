import { db } from '@/lib/db';
import {
  jsonResponse,
  errorResponse,
  requirePermission,
  AUDIT_ACTIONS,
  createAuditLog,
  serializeBigInt,
  JsonParseError,
  parseRequestBody,
} from '@/lib/api-helpers';
import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';
import { ERRORS } from '@/lib/errors';
import { prepareLeadForResponse } from '@/lib/lead-encryption';
import { encryptField, hashField } from '@/lib/encryption';

const log = createLogger('LeadConvert');

// ── POST /api/leads/[id]/convert — Convert lead to customer ──
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requirePermission(request, 'LEAD_CONVERT');
    if (authResult instanceof NextResponse) return authResult;
    const { userId, role } = authResult;

    const { id } = await params;

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      return errorResponse(ERRORS.NOT_FOUND('سرنخ'), 404);
    }

    // Consultant scope
    if (role === 'CONSULTANT' && existing.assignedUserId !== userId) {
      return errorResponse('شما فقط سرنخ‌های خود را می‌توانید تبدیل کنید', 403);
    }

    // Check lead is not already converted
    if (existing.customerId) {
      return errorResponse(ERRORS.LEAD_ALREADY_CONVERTED, 400);
    }

    // Inside transaction: create Customer from Lead data, update Lead
    const result = await db.$transaction(async (tx) => {
      // Decrypt phone for customer creation (re-encrypt for customer)
      const { decryptField } = await import('@/lib/encryption');
      const rawPhone = decryptField(existing.phonePrimary);
      const rawPhoneSecondary = existing.phoneSecondary ? decryptField(existing.phoneSecondary) : null;

      // Generate next customer code
      const allCodes = await tx.customer.findMany({
        where: { code: { startsWith: 'C-' } },
        select: { code: true },
      });
      let maxNum = 0;
      for (const row of allCodes) {
        const numStr = row.code.replace('C-', '');
        const num = parseInt(numStr, 10);
        if (num > maxNum) maxNum = num;
      }
      const customerCode = `C-${String(maxNum + 1).padStart(5, '0')}`;

      // C6 FIX: Generate phoneHash for duplicate detection on converted customer
      const normalizedPhone = rawPhone.replace(/\D/g, '');
      const phoneHash = normalizedPhone ? hashField(normalizedPhone) : null;

      // Create customer from lead data
      const customer = await tx.customer.create({
        data: {
          code: customerCode,
          firstName: existing.firstName,
          lastName: existing.lastName,
          fullName: existing.fullName,
          phonePrimary: encryptField(rawPhone),
          phoneSecondary: rawPhoneSecondary ? encryptField(rawPhoneSecondary) : null,
          phoneHash,
          regionId: existing.regionId || null,
          description: `تبدیل شده از سرنخ ${existing.code}`,
          createdById: userId,
        },
      });

      // Update lead to link to new customer
      await tx.lead.update({
        where: { id },
        data: {
          customerId: customer.id,
          status: 'WON',
        },
      });

      // Adjust lead score
      const { adjustLeadScore } = await import('@/lib/lead-scoring');
      await adjustLeadScore(id, 'CONTRACT_SIGNED', 'Lead converted to customer', tx);

      return customer;
    });

    // Audit log
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CONVERT_LEAD,
      entityType: 'Lead',
      entityId: id,
      oldValue: JSON.stringify({ leadCode: existing.code }),
      newValue: JSON.stringify({ customerId: result.id, customerCode: result.code }),
      ipAddress: request.headers.get('x-forwarded-for') || null,
    });

    // Fetch the updated lead with customer
    const updatedLead = await db.lead.findUnique({
      where: { id },
      include: {
        region: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, name: true } },
        customer: { select: { id: true, fullName: true, code: true } },
        tags: true,
      },
    });

    // K2 FIX: Return 201 since this creates a new Customer entity
    return jsonResponse({
      lead: prepareLeadForResponse(updatedLead),
      customer: serializeBigInt(result),
    }, 201);
  } catch (error) {
    if (error instanceof JsonParseError) return errorResponse(error.message, 400);
    log.error('Lead convert POST error:', error);
    return errorResponse(ERRORS.LEAD_CONVERT_ERROR, 500);
  }
}
