// ── Automation Engine ──
// Executes predefined automation rules based on trigger events.
// Designed to be non-blocking: automation failures never break main operations.

import { db } from '@/lib/db';
import { createLogger } from '@/lib/logger';

const log = createLogger('Automation');

// ── Input Validation ──

interface AutomationContext {
  leadId?: string;
  dealId?: string;
  customerId?: string;
  propertyId?: string;
  userId?: string;
  stage?: string;
  status?: string;
  [key: string]: unknown;
}

/**
 * Validate and sanitize the automation context to prevent injection.
 * Only allows well-formed ID and enum values; silently drops anything suspicious.
 */
function validateAutomationContext(context: Record<string, unknown>): AutomationContext {
  const validated: AutomationContext = {};

  // Validate string ID fields - must be non-empty strings if present
  const idFields = ['leadId', 'dealId', 'customerId', 'propertyId', 'userId'] as const;
  for (const field of idFields) {
    if (context[field] != null) {
      const value = String(context[field]);
      // Only allow UUID-like strings (alphanumeric + dash)
      if (/^[a-zA-Z0-9\-]+$/.test(value)) {
        validated[field] = value;
      } else {
        log.warn(`Invalid ${field} in automation context, dropping:`, context[field]);
      }
    }
  }

  // Validate enum-like string fields
  const stringFields = ['stage', 'status'] as const;
  for (const field of stringFields) {
    if (context[field] != null) {
      const value = String(context[field]);
      if (value.length <= 50 && /^[a-zA-Z_]+$/.test(value)) {
        validated[field] = value;
      } else {
        log.warn(`Invalid ${field} in automation context, dropping:`, context[field]);
      }
    }
  }

  // Pass through other primitive fields for condition matching (with safety limits)
  const knownFields = new Set<string>([...idFields, ...stringFields]);
  for (const [key, value] of Object.entries(context)) {
    if (knownFields.has(key)) continue; // already handled above
    if (typeof value === 'string') {
      // Allow short strings for condition matching; truncate long ones
      validated[key] = value.length > 200 ? value.substring(0, 200) : value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      validated[key] = value;
    }
    // Drop objects, arrays, null, undefined — they shouldn't be in context
  }

  return validated;
}

/**
 * Validate and sanitize action params parsed from JSON.
 * Only allows primitive values; strips objects/arrays to prevent injection.
 */
function validateActionParams(params: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string') {
      // Limit string length to prevent abuse
      safe[key] = value.length > 1000 ? value.substring(0, 1000) : value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      safe[key] = value;
    }
    // Ignore objects, arrays, null, undefined - they shouldn't be in params
  }
  return safe;
}

// G8 FIX: Valid enum values for type-safe automation actions
const VALID_LEAD_STATUSES = new Set(['NEW', 'CONTACTED', 'QUALIFIED', 'VISIT_SCHEDULED', 'NEGOTIATION', 'WON', 'LOST', 'ARCHIVED']);
const VALID_DEAL_STAGES = new Set(['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'CLOSING', 'WON', 'LOST']);
const VALID_TASK_PRIORITIES = new Set(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
const VALID_NOTIFICATION_TYPES = new Set(['CONTRACT_NEAR_END', 'REQUEST_NEAR_DEADLINE', 'REQUEST_EXPIRED', 'FOLLOWUP_TODAY', 'FOLLOWUP_OVERDUE', 'DIVAR_UNCONTACTED', 'PROPERTY_MATCHED', 'STATUS_CHANGED', 'CONTRACT_NOT_EXTENDED']);
const VALID_TRIGGER_TYPES = new Set(['LEAD_CREATED', 'LEAD_STATUS_CHANGED', 'DEAL_STAGE_CHANGED', 'TASK_OVERDUE', 'ACTIVITY_CREATED', 'SCHEDULED']);

/**
 * Execute all active automation rules matching a trigger type.
 * Called after a main operation succeeds (e.g., lead created, deal stage changed).
 * All errors are caught and logged — never propagated.
 *
 * @param triggerType - The event type that triggered this execution
 * @param context - Additional context data (entity IDs, values, etc.)
 */
export async function executeAutomation(
  triggerType: string,
  context: Record<string, unknown>
): Promise<void> {
  // Validate triggerType is a known enum value
  if (!triggerType || typeof triggerType !== 'string' || !VALID_TRIGGER_TYPES.has(triggerType)) {
    log.warn('Invalid triggerType in automation:', triggerType);
    return;
  }

  // Validate and sanitize context to prevent injection
  const safeContext = validateAutomationContext(context);

  try {
    // Find all active automation rules with a matching trigger
    const rules = await db.automationRule.findMany({
      where: { isActive: true },
      include: {
        triggers: {
          where: { type: triggerType as 'LEAD_CREATED' | 'LEAD_STATUS_CHANGED' | 'DEAL_STAGE_CHANGED' | 'TASK_OVERDUE' | 'ACTIVITY_CREATED' | 'SCHEDULED' },
        },
        actions: true,
      },
    });

    // Filter to rules that have at least one matching trigger
    const matchingRules = rules.filter((rule) => rule.triggers.length > 0);

    if (matchingRules.length === 0) return;

    for (const rule of matchingRules) {
      try {
        // Check trigger conditions (if any)
        const shouldExecute = rule.triggers.every((trigger) => {
          if (!trigger.condition) return true;
          try {
            const condition = JSON.parse(trigger.condition);
            // Simple condition matching: all condition keys must match sanitized context
            return Object.entries(condition).every(
              ([key, value]) => safeContext[key] === value
            );
          } catch {
            return true; // Invalid condition JSON — skip condition check
          }
        });

        if (!shouldExecute) continue;

        // Execute each action in the rule
        for (const action of rule.actions) {
          try {
            await executeAction(action.type, action.params, safeContext);
          } catch (actionError) {
            log.error(`Action ${action.type} failed for rule ${rule.id}:`, actionError);
          }
        }

        // Log successful execution
        await db.automationExecutionLog.create({
          data: {
            ruleId: rule.id,
            triggerType,
            success: true,
          },
        });
      } catch (ruleError) {
        log.error(`Rule ${rule.id} execution failed:`, ruleError);

        // Log failed execution
        try {
          await db.automationExecutionLog.create({
            data: {
              ruleId: rule.id,
              triggerType,
              success: false,
              error: ruleError instanceof Error ? ruleError.message : String(ruleError),
            },
          });
        } catch {
          // Even logging failed — nothing more we can do
        }
      }
    }
  } catch (error) {
    log.error('Automation engine error:', error);
    // Never let automation failure break the main operation
  }
}

/**
 * Execute a single automation action.
 * Handles each action type with appropriate logic.
 */
async function executeAction(
  actionType: string,
  paramsJson: string | null,
  safeContext: AutomationContext
): Promise<void> {
  const rawParams = paramsJson ? JSON.parse(paramsJson) : {};
  // Validate and sanitize params to prevent injection
  const params = validateActionParams(
    typeof rawParams === 'object' && rawParams !== null && !Array.isArray(rawParams)
      ? rawParams
      : {}
  );

  switch (actionType) {
    case 'UPDATE_LEAD_STATUS': {
      if (safeContext.leadId && params.status) {
        const status = String(params.status);
        if (!VALID_LEAD_STATUSES.has(status)) {
          log.warn(`Invalid lead status in automation: ${status}`);
          break;
        }
        await db.lead.update({
          where: { id: safeContext.leadId },
          data: { status: status as 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'VISIT_SCHEDULED' | 'NEGOTIATION' | 'WON' | 'LOST' | 'ARCHIVED' },
        });
      }
      break;
    }

    case 'CREATE_TASK': {
      await db.task.create({
        data: {
          title: (params.title as string) || 'وظیفه خودکار',
          description: (params.description as string) || null,
          priority: (VALID_TASK_PRIORITIES.has(String(params.priority)) ? String(params.priority) : 'MEDIUM') as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT',
          assignedUserId: (params.assignedUserId as string) || safeContext.userId || null,
          leadId: safeContext.leadId || null,
          dealId: safeContext.dealId || null,
          customerId: safeContext.customerId || null,
          propertyId: safeContext.propertyId || null,
          dueDate: params.dueDate ? new Date(params.dueDate as string) : null,
        },
      });
      break;
    }

    case 'SEND_NOTIFICATION': {
      if (params.userId || safeContext.userId) {
        await db.notification.create({
          data: {
            userId: (params.userId || safeContext.userId) as string,
            type: (VALID_NOTIFICATION_TYPES.has(String(params.notificationType)) ? String(params.notificationType) : 'STATUS_CHANGED') as 'CONTRACT_NEAR_END' | 'REQUEST_NEAR_DEADLINE' | 'REQUEST_EXPIRED' | 'FOLLOWUP_TODAY' | 'FOLLOWUP_OVERDUE' | 'DIVAR_UNCONTACTED' | 'PROPERTY_MATCHED' | 'STATUS_CHANGED' | 'CONTRACT_NOT_EXTENDED',
            title: (params.title as string) || 'اعلان خودکار',
            message: (params.message as string) || '',
          },
        });
      }
      break;
    }

    case 'ASSIGN_LEAD': {
      if (safeContext.leadId && params.userId) {
        await db.lead.update({
          where: { id: safeContext.leadId },
          data: { assignedUserId: params.userId as string },
        });
      }
      break;
    }

    case 'ADD_TAG': {
      if (safeContext.leadId && params.tag) {
        // Try to add tag, ignore if already exists
        try {
          await db.leadTag.create({
            data: {
              leadId: safeContext.leadId,
              tag: params.tag as string,
            },
          });
        } catch {
          // Tag already exists — ignore
        }
      }
      break;
    }

    case 'UPDATE_DEAL_STAGE': {
      if (safeContext.dealId && params.stage) {
        const stage = String(params.stage);
        if (!VALID_DEAL_STAGES.has(stage)) {
          log.warn(`Invalid deal stage in automation: ${stage}`);
          break;
        }
        await db.deal.update({
          where: { id: safeContext.dealId },
          data: { stage: stage as 'QUALIFICATION' | 'PROPOSAL' | 'NEGOTIATION' | 'CLOSING' | 'WON' | 'LOST' },
        });
      }
      break;
    }

    default:
      log.warn(`Unknown automation action type: ${actionType}`);
  }
}
