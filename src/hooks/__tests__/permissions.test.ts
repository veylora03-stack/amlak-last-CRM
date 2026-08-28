// Permission Tests — All Roles
// Tests: Lead, Deal, Task, Activity, Dashboard permissions for all roles

import { describe, it, expect } from 'vitest';
import { checkPermission, V11_PERMISSION_KEYS } from '@/hooks/use-permissions';
import type { V11PermissionKey } from '@/types/crm-v11';

// ── Role Permission Matrix (mirrors auth.ts) ──
const EXPECTED_PERMISSIONS: Record<string, V11PermissionKey[]> = {
  ADMIN: [
    // Customer
    'CUSTOMER_CREATE', 'CUSTOMER_READ', 'CUSTOMER_UPDATE', 'CUSTOMER_DELETE',
    // Property
    'PROPERTY_CREATE', 'PROPERTY_READ', 'PROPERTY_UPDATE', 'PROPERTY_DELETE',
    // Requirement
    'REQUIREMENT_CREATE', 'REQUIREMENT_READ', 'REQUIREMENT_UPDATE', 'REQUIREMENT_DELETE',
    // Contract
    'CONTRACT_CREATE', 'CONTRACT_READ', 'CONTRACT_UPDATE', 'CONTRACT_DELETE',
    // Follow-up
    'FOLLOWUP_CREATE', 'FOLLOWUP_READ', 'FOLLOWUP_UPDATE', 'FOLLOWUP_DELETE',
    // Contact log
    'CONTACT_LOG_CREATE', 'CONTACT_LOG_READ', 'CONTACT_LOG_UPDATE', 'CONTACT_LOG_DELETE',
    // User
    'USER_CREATE', 'USER_READ', 'USER_UPDATE', 'USER_DELETE',
    // Region
    'REGION_CREATE', 'REGION_UPDATE', 'REGION_DELETE',
    // Dashboard / Search / Export / Settings / Audit
    'DASHBOARD_READ', 'SEARCH_USE', 'EXPORT_DATA', 'SETTINGS_READ', 'SETTINGS_UPDATE', 'AUDIT_LOG_READ',
    // Notification
    'NOTIFICATION_READ', 'NOTIFICATION_UPDATE',
    // Match
    'MATCH_APPROVE', 'MATCH_REJECT', 'MATCH_INTRODUCE',
    // Lead
    'LEAD_CREATE', 'LEAD_READ', 'LEAD_UPDATE', 'LEAD_DELETE', 'LEAD_CONVERT',
    // Deal
    'DEAL_CREATE', 'DEAL_READ', 'DEAL_UPDATE', 'DEAL_DELETE', 'DEAL_STAGE_CHANGE', 'DEAL_REPORT',
    // Activity
    'ACTIVITY_CREATE', 'ACTIVITY_READ', 'ACTIVITY_UPDATE', 'ACTIVITY_DELETE',
    // Task
    'TASK_CREATE', 'TASK_READ', 'TASK_UPDATE', 'TASK_DELETE', 'TASK_ASSIGN',
  ],
  MANAGER: [
    // Customer
    'CUSTOMER_CREATE', 'CUSTOMER_READ', 'CUSTOMER_UPDATE', 'CUSTOMER_DELETE',
    // Property
    'PROPERTY_CREATE', 'PROPERTY_READ', 'PROPERTY_UPDATE', 'PROPERTY_DELETE',
    // Requirement
    'REQUIREMENT_CREATE', 'REQUIREMENT_READ', 'REQUIREMENT_UPDATE', 'REQUIREMENT_DELETE',
    // Contract
    'CONTRACT_CREATE', 'CONTRACT_READ', 'CONTRACT_UPDATE',
    // Follow-up
    'FOLLOWUP_CREATE', 'FOLLOWUP_READ', 'FOLLOWUP_UPDATE', 'FOLLOWUP_DELETE',
    // Contact log
    'CONTACT_LOG_CREATE', 'CONTACT_LOG_READ', 'CONTACT_LOG_UPDATE', 'CONTACT_LOG_DELETE',
    // User
    'USER_READ',
    // Region
    'REGION_CREATE', 'REGION_UPDATE',
    // Dashboard / Search / Export / Settings / Audit
    'DASHBOARD_READ', 'SEARCH_USE', 'EXPORT_DATA', 'SETTINGS_READ', 'AUDIT_LOG_READ',
    // Notification
    'NOTIFICATION_READ', 'NOTIFICATION_UPDATE',
    // Match
    'MATCH_APPROVE', 'MATCH_REJECT', 'MATCH_INTRODUCE',
    // Lead
    'LEAD_CREATE', 'LEAD_READ', 'LEAD_UPDATE', 'LEAD_DELETE', 'LEAD_CONVERT',
    // Deal
    'DEAL_CREATE', 'DEAL_READ', 'DEAL_UPDATE', 'DEAL_DELETE', 'DEAL_STAGE_CHANGE', 'DEAL_REPORT',
    // Activity
    'ACTIVITY_CREATE', 'ACTIVITY_READ', 'ACTIVITY_UPDATE', 'ACTIVITY_DELETE',
    // Task
    'TASK_CREATE', 'TASK_READ', 'TASK_UPDATE', 'TASK_DELETE', 'TASK_ASSIGN',
  ],
  CONSULTANT: [
    // Customer
    'CUSTOMER_CREATE', 'CUSTOMER_READ', 'CUSTOMER_UPDATE',
    // Property
    'PROPERTY_CREATE', 'PROPERTY_READ', 'PROPERTY_UPDATE',
    // Requirement
    'REQUIREMENT_CREATE', 'REQUIREMENT_READ', 'REQUIREMENT_UPDATE',
    // Contract
    'CONTRACT_CREATE', 'CONTRACT_READ',
    // Follow-up
    'FOLLOWUP_CREATE', 'FOLLOWUP_READ', 'FOLLOWUP_UPDATE',
    // Contact log
    'CONTACT_LOG_CREATE', 'CONTACT_LOG_READ', 'CONTACT_LOG_UPDATE',
    // Dashboard / Search / Notification
    'DASHBOARD_READ', 'SEARCH_USE',
    'NOTIFICATION_READ', 'NOTIFICATION_UPDATE',
    // Match
    'MATCH_APPROVE', 'MATCH_REJECT', 'MATCH_INTRODUCE',
    // Lead
    'LEAD_CREATE', 'LEAD_READ', 'LEAD_UPDATE', 'LEAD_CONVERT',
    // Deal
    'DEAL_CREATE', 'DEAL_READ', 'DEAL_UPDATE', 'DEAL_STAGE_CHANGE',
    // Activity
    'ACTIVITY_CREATE', 'ACTIVITY_READ', 'ACTIVITY_UPDATE',
    // Task
    'TASK_CREATE', 'TASK_READ', 'TASK_UPDATE',
  ],
  VIEWER: [
    // Read-only across all modules
    'CUSTOMER_READ',
    'PROPERTY_READ',
    'REQUIREMENT_READ',
    'CONTRACT_READ',
    'FOLLOWUP_READ',
    'CONTACT_LOG_READ',
    'DASHBOARD_READ', 'SEARCH_USE',
    'NOTIFICATION_READ', 'NOTIFICATION_UPDATE',
    'LEAD_READ',
    'DEAL_READ',
    'ACTIVITY_READ',
    'TASK_READ',
  ],
};

describe('Permission System', () => {
  // ── Lead Permissions ──
  describe('Lead Permissions', () => {
    it('ADMIN can create leads', () => {
      expect(checkPermission('ADMIN', 'LEAD_CREATE')).toBe(true);
    });
    it('ADMIN can delete leads', () => {
      expect(checkPermission('ADMIN', 'LEAD_DELETE')).toBe(true);
    });
    it('CONSULTANT can create leads', () => {
      expect(checkPermission('CONSULTANT', 'LEAD_CREATE')).toBe(true);
    });
    it('CONSULTANT cannot delete leads', () => {
      expect(checkPermission('CONSULTANT', 'LEAD_DELETE')).toBe(false);
    });
    it('VIEWER can read leads', () => {
      expect(checkPermission('VIEWER', 'LEAD_READ')).toBe(true);
    });
    it('VIEWER cannot create leads', () => {
      expect(checkPermission('VIEWER', 'LEAD_CREATE')).toBe(false);
    });
    it('VIEWER cannot update leads', () => {
      expect(checkPermission('VIEWER', 'LEAD_UPDATE')).toBe(false);
    });
  });

  // ── Deal Permissions ──
  describe('Deal Permissions', () => {
    it('ADMIN can view deal reports', () => {
      expect(checkPermission('ADMIN', 'DEAL_REPORT')).toBe(true);
    });
    it('MANAGER can view deal reports', () => {
      expect(checkPermission('MANAGER', 'DEAL_REPORT')).toBe(true);
    });
    it('CONSULTANT cannot view deal reports', () => {
      expect(checkPermission('CONSULTANT', 'DEAL_REPORT')).toBe(false);
    });
    it('CONSULTANT can change deal stage', () => {
      expect(checkPermission('CONSULTANT', 'DEAL_STAGE_CHANGE')).toBe(true);
    });
    it('VIEWER cannot change deal stage', () => {
      expect(checkPermission('VIEWER', 'DEAL_STAGE_CHANGE')).toBe(false);
    });
    it('VIEWER can read deals', () => {
      expect(checkPermission('VIEWER', 'DEAL_READ')).toBe(true);
    });
  });

  // ── Task Permissions ──
  describe('Task Permissions', () => {
    it('ADMIN can assign tasks', () => {
      expect(checkPermission('ADMIN', 'TASK_ASSIGN')).toBe(true);
    });
    it('MANAGER can assign tasks', () => {
      expect(checkPermission('MANAGER', 'TASK_ASSIGN')).toBe(true);
    });
    it('CONSULTANT cannot assign tasks', () => {
      expect(checkPermission('CONSULTANT', 'TASK_ASSIGN')).toBe(false);
    });
    it('CONSULTANT can create tasks', () => {
      expect(checkPermission('CONSULTANT', 'TASK_CREATE')).toBe(true);
    });
    it('VIEWER can only read tasks', () => {
      expect(checkPermission('VIEWER', 'TASK_READ')).toBe(true);
      expect(checkPermission('VIEWER', 'TASK_CREATE')).toBe(false);
      expect(checkPermission('VIEWER', 'TASK_UPDATE')).toBe(false);
      expect(checkPermission('VIEWER', 'TASK_DELETE')).toBe(false);
    });
  });

  // ── Activity Permissions ──
  describe('Activity Permissions', () => {
    it('ADMIN can delete activities', () => {
      expect(checkPermission('ADMIN', 'ACTIVITY_DELETE')).toBe(true);
    });
    it('CONSULTANT cannot delete activities', () => {
      expect(checkPermission('CONSULTANT', 'ACTIVITY_DELETE')).toBe(false);
    });
    it('CONSULTANT can create activities', () => {
      expect(checkPermission('CONSULTANT', 'ACTIVITY_CREATE')).toBe(true);
    });
    it('VIEWER can only read activities', () => {
      expect(checkPermission('VIEWER', 'ACTIVITY_READ')).toBe(true);
      expect(checkPermission('VIEWER', 'ACTIVITY_CREATE')).toBe(false);
    });
  });

  // ── Dashboard Permissions ──
  describe('Dashboard Permissions', () => {
    it('DEAL_REPORT (Dashboard access) is ADMIN/MANAGER only', () => {
      expect(checkPermission('ADMIN', 'DEAL_REPORT')).toBe(true);
      expect(checkPermission('MANAGER', 'DEAL_REPORT')).toBe(true);
      expect(checkPermission('CONSULTANT', 'DEAL_REPORT')).toBe(false);
      expect(checkPermission('VIEWER', 'DEAL_REPORT')).toBe(false);
    });
  });

  // ── Full Matrix Validation ──
  describe('Full Role Matrix', () => {
    const roles = ['ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER'];

    for (const role of roles) {
      describe(`Role: ${role}`, () => {
        for (const permission of V11_PERMISSION_KEYS) {
          const shouldHave = EXPECTED_PERMISSIONS[role]?.includes(permission) ?? false;
          it(`${shouldHave ? '✅' : '❌'} ${role} ${shouldHave ? 'has' : 'lacks'} ${permission}`, () => {
            expect(checkPermission(role, permission)).toBe(shouldHave);
          });
        }
      });
    }
  });

  // ── Edge Cases ──
  describe('Edge Cases', () => {
    it('returns false for undefined role', () => {
      expect(checkPermission(undefined, 'LEAD_READ')).toBe(false);
    });

    it('returns false for null role', () => {
      expect(checkPermission(null, 'LEAD_READ')).toBe(false);
    });

    it('returns false for empty string role', () => {
      expect(checkPermission('', 'LEAD_READ')).toBe(false);
    });

    it('returns false for unknown role', () => {
      expect(checkPermission('UNKNOWN', 'LEAD_READ')).toBe(false);
    });
  });
});
