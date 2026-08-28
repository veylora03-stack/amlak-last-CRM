'use client';

// ==================== V1.1 Granular Permission Hook ====================
// Uses the server-side PERMISSIONS matrix from auth.ts to provide
// client-side permission checks. NOT simple role-based checks.
// The permission matrix is duplicated here (mirroring auth.ts) to avoid
// importing server-side Node.js crypto/Prisma code into client bundles.

import { useMemo } from 'react';
import { useCRMStore } from '@/lib/store';
import type { V11PermissionKey } from '@/types/crm-v11';

// ── Permission Matrix (mirrors auth.ts PERMISSIONS) ──
// This is the single source of truth for client-side permission checks.
// MUST be kept in sync with src/lib/auth.ts PERMISSIONS object.
const PERMISSIONS: Record<V11PermissionKey, string[]> = {
  // Customer permissions
  CUSTOMER_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CUSTOMER_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  CUSTOMER_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CUSTOMER_DELETE: ['ADMIN', 'MANAGER'],

  // Property permissions
  PROPERTY_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  PROPERTY_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  PROPERTY_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  PROPERTY_DELETE: ['ADMIN', 'MANAGER'],

  // Requirement permissions
  REQUIREMENT_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  REQUIREMENT_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  REQUIREMENT_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  REQUIREMENT_DELETE: ['ADMIN', 'MANAGER'],

  // Contract permissions
  CONTRACT_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CONTRACT_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  CONTRACT_UPDATE: ['ADMIN', 'MANAGER'],
  CONTRACT_DELETE: ['ADMIN'],

  // Follow-up permissions
  FOLLOWUP_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  FOLLOWUP_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  FOLLOWUP_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  FOLLOWUP_DELETE: ['ADMIN', 'MANAGER'],

  // Contact log permissions
  CONTACT_LOG_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CONTACT_LOG_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  CONTACT_LOG_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  CONTACT_LOG_DELETE: ['ADMIN', 'MANAGER'],

  // User permissions
  USER_CREATE: ['ADMIN'],
  USER_READ: ['ADMIN', 'MANAGER'],
  USER_UPDATE: ['ADMIN'],
  USER_DELETE: ['ADMIN'],

  // Region permissions
  REGION_CREATE: ['ADMIN', 'MANAGER'],
  REGION_UPDATE: ['ADMIN', 'MANAGER'],
  REGION_DELETE: ['ADMIN'],

  // Dashboard / Search / Export / Settings / Audit
  DASHBOARD_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  SEARCH_USE: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  EXPORT_DATA: ['ADMIN', 'MANAGER'],
  SETTINGS_READ: ['ADMIN', 'MANAGER'],
  SETTINGS_UPDATE: ['ADMIN'],
  AUDIT_LOG_READ: ['ADMIN', 'MANAGER'],

  // Notification permissions
  NOTIFICATION_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  NOTIFICATION_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],

  // Match permissions
  MATCH_APPROVE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  MATCH_REJECT: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  MATCH_INTRODUCE: ['ADMIN', 'MANAGER', 'CONSULTANT'],

  // Lead permissions
  LEAD_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  LEAD_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  LEAD_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  LEAD_DELETE: ['ADMIN', 'MANAGER'],
  LEAD_CONVERT: ['ADMIN', 'MANAGER', 'CONSULTANT'],

  // Deal permissions
  DEAL_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  DEAL_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  DEAL_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  DEAL_DELETE: ['ADMIN', 'MANAGER'],
  DEAL_STAGE_CHANGE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  DEAL_REPORT: ['ADMIN', 'MANAGER'],

  // Activity permissions
  ACTIVITY_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  ACTIVITY_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  ACTIVITY_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  ACTIVITY_DELETE: ['ADMIN', 'MANAGER'],

  // Task permissions
  TASK_CREATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  TASK_READ: ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'],
  TASK_UPDATE: ['ADMIN', 'MANAGER', 'CONSULTANT'],
  TASK_DELETE: ['ADMIN', 'MANAGER'],
  TASK_ASSIGN: ['ADMIN', 'MANAGER'],
};

// ── All permission keys (for iteration) ──
export const V11_PERMISSION_KEYS = Object.keys(PERMISSIONS) as V11PermissionKey[];

// ── Core permission check function (non-hook, can be used anywhere) ──
export function checkPermission(userRole: string | undefined | null, permission: V11PermissionKey): boolean {
  if (!userRole) return false;
  const allowedRoles = PERMISSIONS[permission];
  return allowedRoles.includes(userRole);
}

// ── Hook: usePermissions ──
// Provides granular permission checks based on the current user's role
// and the server-side permission matrix.

export function usePermissions() {
  const role = useCRMStore((s) => s.currentUser?.role);

  // Memoize on role: every convenience function must keep a STABLE identity
  // across renders (consumers use them in useEffect dependency arrays — an
  // identity that changes per render causes infinite refetch loops).
  return useMemo(() => {

  /**
   * Check if the current user has a specific permission.
   * Uses the full permission matrix (not simple role hierarchy).
   */
  function hasPermission(permission: V11PermissionKey): boolean {
    return checkPermission(role, permission);
  }

  // ── Customer convenience methods ──

  function canCreateCustomer(): boolean { return hasPermission('CUSTOMER_CREATE'); }
  function canReadCustomer(): boolean { return hasPermission('CUSTOMER_READ'); }
  function canEditCustomer(): boolean { return hasPermission('CUSTOMER_UPDATE'); }
  function canDeleteCustomer(): boolean { return hasPermission('CUSTOMER_DELETE'); }

  // ── Property convenience methods ──

  function canCreateProperty(): boolean { return hasPermission('PROPERTY_CREATE'); }
  function canReadProperty(): boolean { return hasPermission('PROPERTY_READ'); }
  function canEditProperty(): boolean { return hasPermission('PROPERTY_UPDATE'); }
  function canDeleteProperty(): boolean { return hasPermission('PROPERTY_DELETE'); }

  // ── Requirement convenience methods ──

  function canCreateRequirement(): boolean { return hasPermission('REQUIREMENT_CREATE'); }
  function canReadRequirement(): boolean { return hasPermission('REQUIREMENT_READ'); }
  function canEditRequirement(): boolean { return hasPermission('REQUIREMENT_UPDATE'); }
  function canDeleteRequirement(): boolean { return hasPermission('REQUIREMENT_DELETE'); }

  // ── Contract convenience methods ──

  function canCreateContract(): boolean { return hasPermission('CONTRACT_CREATE'); }
  function canReadContract(): boolean { return hasPermission('CONTRACT_READ'); }
  function canEditContract(): boolean { return hasPermission('CONTRACT_UPDATE'); }
  function canDeleteContract(): boolean { return hasPermission('CONTRACT_DELETE'); }

  // ── Follow-up convenience methods ──

  function canCreateFollowup(): boolean { return hasPermission('FOLLOWUP_CREATE'); }
  function canReadFollowup(): boolean { return hasPermission('FOLLOWUP_READ'); }
  function canEditFollowup(): boolean { return hasPermission('FOLLOWUP_UPDATE'); }
  function canDeleteFollowup(): boolean { return hasPermission('FOLLOWUP_DELETE'); }

  // ── User convenience methods ──

  function canCreateUser(): boolean { return hasPermission('USER_CREATE'); }
  function canReadUser(): boolean { return hasPermission('USER_READ'); }
  function canEditUser(): boolean { return hasPermission('USER_UPDATE'); }
  function canDeleteUser(): boolean { return hasPermission('USER_DELETE'); }

  // ── Region convenience methods ──

  function canCreateRegion(): boolean { return hasPermission('REGION_CREATE'); }
  function canEditRegion(): boolean { return hasPermission('REGION_UPDATE'); }
  function canDeleteRegion(): boolean { return hasPermission('REGION_DELETE'); }

  // ── Dashboard / Search / Export / Settings / Audit ──

  function canReadDashboard(): boolean { return hasPermission('DASHBOARD_READ'); }
  function canUseSearch(): boolean { return hasPermission('SEARCH_USE'); }
  function canExportData(): boolean { return hasPermission('EXPORT_DATA'); }
  function canReadSettings(): boolean { return hasPermission('SETTINGS_READ'); }
  function canEditSettings(): boolean { return hasPermission('SETTINGS_UPDATE'); }
  function canReadAuditLog(): boolean { return hasPermission('AUDIT_LOG_READ'); }

  // ── Notification convenience methods ──

  function canReadNotification(): boolean { return hasPermission('NOTIFICATION_READ'); }
  function canUpdateNotification(): boolean { return hasPermission('NOTIFICATION_UPDATE'); }

  // ── Match convenience methods ──

  function canApproveMatch(): boolean { return hasPermission('MATCH_APPROVE'); }
  function canRejectMatch(): boolean { return hasPermission('MATCH_REJECT'); }
  function canIntroduceMatch(): boolean { return hasPermission('MATCH_INTRODUCE'); }

  // ── Lead-specific convenience methods ──

  function canCreateLead(): boolean { return hasPermission('LEAD_CREATE'); }
  function canReadLead(): boolean { return hasPermission('LEAD_READ'); }
  function canEditLead(): boolean { return hasPermission('LEAD_UPDATE'); }
  function canDeleteLead(): boolean { return hasPermission('LEAD_DELETE'); }
  function canConvertLead(): boolean { return hasPermission('LEAD_CONVERT'); }

  // ── Deal-specific convenience methods ──

  function canCreateDeal(): boolean { return hasPermission('DEAL_CREATE'); }
  function canReadDeal(): boolean { return hasPermission('DEAL_READ'); }
  function canEditDeal(): boolean { return hasPermission('DEAL_UPDATE'); }
  function canDeleteDeal(): boolean { return hasPermission('DEAL_DELETE'); }
  function canChangeDealStage(): boolean { return hasPermission('DEAL_STAGE_CHANGE'); }
  function canViewDealReport(): boolean { return hasPermission('DEAL_REPORT'); }

  // ── Activity-specific convenience methods ──

  function canCreateActivity(): boolean { return hasPermission('ACTIVITY_CREATE'); }
  function canReadActivity(): boolean { return hasPermission('ACTIVITY_READ'); }
  function canEditActivity(): boolean { return hasPermission('ACTIVITY_UPDATE'); }
  function canDeleteActivity(): boolean { return hasPermission('ACTIVITY_DELETE'); }

  // ── Task-specific convenience methods ──

  function canCreateTask(): boolean { return hasPermission('TASK_CREATE'); }
  function canReadTask(): boolean { return hasPermission('TASK_READ'); }
  function canEditTask(): boolean { return hasPermission('TASK_UPDATE'); }
  function canDeleteTask(): boolean { return hasPermission('TASK_DELETE'); }
  function canAssignTask(): boolean { return hasPermission('TASK_ASSIGN'); }

  // ── Composite checks ──

  /** Can access any sales module (has at least LEAD_READ or DEAL_READ) */
  function canAccessSales(): boolean {
    return canReadLead() || canReadDeal();
  }

  /** Can manage leads (create or edit) */
  function canManageLeads(): boolean {
    return canCreateLead() || canEditLead();
  }

  /** Can manage deals (create or edit or change stage) */
  function canManageDeals(): boolean {
    return canCreateDeal() || canEditDeal() || canChangeDealStage();
  }

  /** Is admin or manager */
  function isAdminOrManager(): boolean {
    return role === 'ADMIN' || role === 'MANAGER';
  }

  return {
    // Core
    hasPermission,

    // Customer
    canCreateCustomer,
    canReadCustomer,
    canEditCustomer,
    canDeleteCustomer,

    // Property
    canCreateProperty,
    canReadProperty,
    canEditProperty,
    canDeleteProperty,

    // Requirement
    canCreateRequirement,
    canReadRequirement,
    canEditRequirement,
    canDeleteRequirement,

    // Contract
    canCreateContract,
    canReadContract,
    canEditContract,
    canDeleteContract,

    // Follow-up
    canCreateFollowup,
    canReadFollowup,
    canEditFollowup,
    canDeleteFollowup,

    // User
    canCreateUser,
    canReadUser,
    canEditUser,
    canDeleteUser,

    // Region
    canCreateRegion,
    canEditRegion,
    canDeleteRegion,

    // Dashboard / Search / Export / Settings / Audit
    canReadDashboard,
    canUseSearch,
    canExportData,
    canReadSettings,
    canEditSettings,
    canReadAuditLog,

    // Notification
    canReadNotification,
    canUpdateNotification,

    // Match
    canApproveMatch,
    canRejectMatch,
    canIntroduceMatch,

    // Lead
    canCreateLead,
    canReadLead,
    canEditLead,
    canDeleteLead,
    canConvertLead,

    // Deal
    canCreateDeal,
    canReadDeal,
    canEditDeal,
    canDeleteDeal,
    canChangeDealStage,
    canViewDealReport,

    // Activity
    canCreateActivity,
    canReadActivity,
    canEditActivity,
    canDeleteActivity,

    // Task
    canCreateTask,
    canReadTask,
    canEditTask,
    canDeleteTask,
    canAssignTask,

    // Composite
    canAccessSales,
    canManageLeads,
    canManageDeals,
    isAdminOrManager,
  };
  }, [role]);
}
