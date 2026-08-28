// ── Lead Scoring & Status/Stage Transition Engine ──
// Manages lead scores and validates state transitions for both Leads and Deals.

import { db } from '@/lib/db';
import { createLogger } from '@/lib/logger';

const log = createLogger('LeadScoring');

// ── Score factors with point values ──
export const SCORE_FACTORS = {
  PHONE_VERIFIED: 10,
  BUDGET_COMPLETED: 15,
  PROPERTY_VISIT: 20,
  NEGOTIATION_STARTED: 15,
  VISIT_SCHEDULED: 12,
  CONTRACT_SIGNED: 25,
  INACTIVITY_DEDUCTION: -10,
} as const;

export type ScoreFactor = keyof typeof SCORE_FACTORS;

// ── Valid transitions for Lead status ──
export const LEAD_STATUS_TRANSITIONS: Record<string, string[]> = {
  NEW: ['CONTACTED', 'ARCHIVED'],
  CONTACTED: ['QUALIFIED', 'LOST', 'ARCHIVED'],
  QUALIFIED: ['VISIT_SCHEDULED', 'NEGOTIATION', 'LOST', 'ARCHIVED'],
  VISIT_SCHEDULED: ['NEGOTIATION', 'QUALIFIED', 'LOST', 'ARCHIVED'],
  NEGOTIATION: ['WON', 'LOST', 'ARCHIVED'],
  WON: ['ARCHIVED'],
  LOST: ['ARCHIVED'],
  ARCHIVED: [],
};

// ── Valid transitions for Deal stage ──
export const DEAL_STAGE_TRANSITIONS: Record<string, string[]> = {
  QUALIFICATION: ['PROPOSAL', 'LOST'],
  PROPOSAL: ['NEGOTIATION', 'QUALIFICATION', 'LOST'],
  NEGOTIATION: ['CLOSING', 'PROPOSAL', 'LOST'],
  CLOSING: ['WON', 'NEGOTIATION', 'LOST'],
  WON: [],
  LOST: [],
};

/**
 * Clamp score to valid range [0, 100]
 */
export function clampScore(score: number): number {
  return Math.max(0, Math.min(100, score));
}

/**
 * Check if a Lead status transition is valid
 */
export function isValidLeadTransition(from: string, to: string): boolean {
  const allowed = LEAD_STATUS_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

/**
 * Check if a Deal stage transition is valid
 */
export function isValidDealTransition(from: string, to: string): boolean {
  const allowed = DEAL_STAGE_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

/**
 * Adjust a lead's score by a score factor, recording history.
 * Should be called within a transaction context (tx) for atomicity.
 *
 * @param leadId - The lead ID
 * @param factor - Which score factor to apply
 * @param reason - Human-readable reason for the adjustment
 * @param tx - Prisma transaction client
 */
export async function adjustLeadScore(
  leadId: string,
  factor: ScoreFactor,
  reason: string,
  tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]
): Promise<void> {
  try {
    const lead = await tx.lead.findUnique({
      where: { id: leadId },
      select: { score: true },
    });

    if (!lead) return;

    const oldScore = lead.score;
    const newScore = clampScore(oldScore + SCORE_FACTORS[factor]);

    if (oldScore === newScore) return; // No change needed

    await tx.lead.update({
      where: { id: leadId },
      data: { score: newScore },
    });

    await tx.leadScoreHistory.create({
      data: {
        leadId,
        oldScore,
        newScore,
        reason: reason || `${factor} (${SCORE_FACTORS[factor]} points)`,
      },
    });
  } catch (error) {
    log.error('adjustLeadScore failed:', error);
    // Score adjustment failure should not break the main operation
  }
}

/**
 * Set a lead's score to an explicit value, recording history.
 * Used for manual score adjustments (MANAGER/ADMIN only).
 *
 * @param leadId - The lead ID
 * @param newScore - The new score value (0-100)
 * @param reason - Human-readable reason
 * @param tx - Prisma transaction client (or db)
 */
export async function setLeadScore(
  leadId: string,
  newScore: number,
  reason: string,
  tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]
): Promise<void> {
  const clampedScore = clampScore(newScore);

  const lead = await tx.lead.findUnique({
    where: { id: leadId },
    select: { score: true },
  });

  if (!lead) return;

  const oldScore = lead.score;

  await tx.lead.update({
    where: { id: leadId },
    data: { score: clampedScore },
  });

  await tx.leadScoreHistory.create({
    data: {
      leadId,
      oldScore,
      newScore: clampedScore,
      reason: reason || 'Manual score adjustment',
    },
  });
}
