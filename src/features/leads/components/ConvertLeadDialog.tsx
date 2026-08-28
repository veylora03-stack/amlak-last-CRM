// ==================== ConvertLeadDialog ====================
// Dialog for converting a Lead to a Customer
// Shows warning before conversion, handles the API call, and redirects on success

'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertTriangle, Loader2, UserCheck, CheckCircle } from 'lucide-react';
import { useCRMStore } from '@/lib/store';
import type { Lead } from '@/types/crm-v11';
import { convertLead as convertLeadApi } from '../api/leads-api';

interface ConvertLeadDialogProps {
  open: boolean;
  onClose: () => void;
  lead: Lead | null;
  onSuccess?: (customerId: string) => void;
}

export function ConvertLeadDialog({ open, onClose, lead, onSuccess }: ConvertLeadDialogProps) {
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [resultCustomer, setResultCustomer] = useState<{ id: string; code: string; fullName: string } | null>(null);
  const setActiveTab = useCRMStore((s) => s.setActiveTab);

  const handleConvert = async () => {
    if (!lead) return;
    setConverting(true);
    setError(null);
    try {
      const result = await convertLeadApi(lead.id);
      if (result) {
        setSuccess(true);
        setResultCustomer(result.customer);
        if (onSuccess) {
          onSuccess(result.customer.id);
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در تبدیل لید';
      setError(message);
    } finally {
      setConverting(false);
    }
  };

  const handleClose = () => {
    setError(null);
    setSuccess(false);
    setResultCustomer(null);
    onClose();
  };

  const handleGoToCustomer = () => {
    setActiveTab('customers');
    handleClose();
  };

  if (!lead) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-crm-primary" />
            تبدیل لید به مشتری
          </DialogTitle>
        </DialogHeader>

        {success && resultCustomer ? (
          // Success state
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-4 py-4"
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="w-14 h-14 rounded-full bg-crm-success/20 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-crm-success" />
              </div>
              <h3 className="text-lg font-semibold crm-text-primary">تبدیل با موفقیت انجام شد</h3>
              <p className="text-sm text-muted-foreground">
                مشتری <span className="font-medium crm-text-primary">{resultCustomer.fullName}</span> ({resultCustomer.code}) ایجاد شد.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" onClick={handleClose}>
                بستن
              </Button>
              <Button onClick={handleGoToCustomer} className="crm-btn-primary gap-2">
                مشاهده مشتری
              </Button>
            </div>
          </motion.div>
        ) : (
          // Confirmation state
          <div className="space-y-4 py-2">
            {/* Warning */}
            <div className="flex items-start gap-3 p-4 rounded-lg bg-crm-warning/10 border border-crm-warning/30">
              <AlertTriangle className="w-5 h-5 text-crm-warning flex-shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-crm-warning">
                  با تبدیل Lead، مشتری جدید ایجاد خواهد شد
                </p>
                <p className="text-xs text-muted-foreground">
                  وضعیت لید به «موفق» تغییر خواهد کرد و اطلاعات لید به پروفایل مشتری منتقل می‌شود. این عملیات قابل بازگشت نیست.
                </p>
              </div>
            </div>

            {/* Lead info */}
            <div className="space-y-2 p-3 rounded-lg bg-crm-surface border border-crm-border/50">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">لید:</span>
                <span className="font-medium crm-text-primary">{lead.fullName}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">کد:</span>
                <span className="font-medium crm-text-primary">{lead.code}</span>
              </div>
              {lead.assignedUser && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">مشاور:</span>
                  <span className="font-medium crm-text-primary">{lead.assignedUser.name}</span>
                </div>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="p-3 rounded-lg bg-crm-danger/10 border border-crm-danger/30 text-sm text-crm-danger">
                {error}
              </div>
            )}

            {/* Already converted */}
            {lead.customerId && (
              <div className="p-3 rounded-lg bg-crm-warning/10 border border-crm-warning/30 text-sm text-crm-warning">
                این لید قبلاً به مشتری تبدیل شده است.
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={handleClose} disabled={converting}>
                انصراف
              </Button>
              <Button
                onClick={handleConvert}
                disabled={converting || !!lead.customerId}
                className="crm-btn-primary gap-2"
              >
                {converting && <Loader2 className="w-4 h-4 animate-spin" />}
                <UserCheck className="w-4 h-4" />
                تبدیل به مشتری
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
