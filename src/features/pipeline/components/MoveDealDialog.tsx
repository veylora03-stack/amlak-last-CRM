'use client';

// MoveDealDialog — Confirmation dialog for sensitive deal stage transitions
// Required for: moving to WON, moving to LOST, or moving backwards

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { AlertTriangle, ArrowLeftRight, Loader2 } from 'lucide-react';
import { StageBadge } from './StageBadge';
import { formatMoneyShort } from '@/lib/utils-crm';
import type { PipelineDeal, PipelineStage, MoveDealDialogState } from '../types/pipeline-ui';
import { PIPELINE_STAGE_CONFIG } from '../types/pipeline-ui';

interface MoveDealDialogProps {
  state: MoveDealDialogState;
  onConfirm: (note: string, lossReason: string) => Promise<void>;
  onCancel: () => void;
}

export function MoveDealDialog({ state, onConfirm, onCancel }: MoveDealDialogProps) {
  const [note, setNote] = useState('');
  const [lossReason, setLossReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { deal, fromStage, toStage } = state;
  const isOpen = state.open;

  const isLost = toStage === 'LOST';
  const isWon = toStage === 'WON';

  const fromLabel = fromStage ? PIPELINE_STAGE_CONFIG[fromStage]?.label : '';
  const toLabel = toStage ? PIPELINE_STAGE_CONFIG[toStage]?.label : '';

  const handleSubmit = async () => {
    if (isLost && !lossReason.trim()) return; // lossReason is required for LOST
    setSubmitting(true);
    try {
      await onConfirm(note.trim(), lossReason.trim());
      setNote('');
      setLossReason('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setNote('');
    setLossReason('');
    onCancel();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-md crm-dialog" dir="rtl">
        <DialogHeader>
          <DialogTitle className="crm-dialog-title flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-crm-primary" />
            انتقال معامله
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground mt-1">
            تأیید انتقال معامله به مرحله جدید
          </DialogDescription>
        </DialogHeader>

        {/* Deal info */}
        {deal && (
          <div className="space-y-3 py-2">
            <div className="rounded-lg border border-border/50 p-3 bg-muted/30 space-y-2">
              <p className="text-sm font-semibold">{deal.title}</p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>{formatMoneyShort(deal.value)}</span>
                {deal.customer && <span>• {deal.customer.fullName}</span>}
              </div>
            </div>

            {/* Transition visualization */}
            <div className="flex items-center justify-center gap-3 py-2">
              <StageBadge stage={fromStage!} />
              <span className="text-muted-foreground">←</span>
              <StageBadge stage={toStage!} />
            </div>

            {/* Warning for WON/LOST */}
            {(isWon || isLost) && (
              <div className={`flex items-start gap-2 p-3 rounded-lg border ${
                isWon
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-red-500/10 border-red-500/30 text-red-400'
              }`}>
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="text-xs">
                  {isWon
                    ? 'این معامله به عنوان موفق ثبت خواهد شد. این عمل ممکن است قابل بازگشت نباشد.'
                    : 'این معامله به عنوان از دست رفته ثبت خواهد شد. ثبت دلیل از دست رفتن الزامی است.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Note field */}
        <div className="space-y-2">
          <Label className="text-sm">یادداشت (اختیاری)</Label>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="توضیح دلیل انتقال..."
            className="crm-input min-h-[60px] text-sm"
            dir="rtl"
          />
        </div>

        {/* Loss reason (required for LOST) */}
        {isLost && (
          <div className="space-y-2">
            <Label className="text-sm text-red-400">
              دلیل از دست رفتن (الزامی)
            </Label>
            <Textarea
              value={lossReason}
              onChange={(e) => setLossReason(e.target.value)}
              placeholder="قیمت بالا، رقیب، عدم پاسخگویی..."
              className="crm-input min-h-[60px] text-sm border-red-500/30 focus:border-red-500"
              dir="rtl"
            />
          </div>
        )}

        <DialogFooter className="gap-2 pt-2">
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={submitting}
            className="rounded-lg"
          >
            انصراف
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitting || (isLost && !lossReason.trim())}
            className={`rounded-lg ${isLost ? 'bg-red-500 hover:bg-red-600 text-white' : 'crm-btn-primary'}`}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin ms-1" />}
            تأیید انتقال به «{toLabel}»
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
