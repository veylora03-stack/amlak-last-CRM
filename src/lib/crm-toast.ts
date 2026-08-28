/**
 * CRM Toast System — Unified notification helper
 * Wraps sonner's toast with CRM-specific icons, RTL descriptions,
 * and standardized messages for a consistent UX.
 *
 * Usage:
 *   import { crmToast } from '@/lib/crm-toast';
 *   crmToast.success('ملک فروش ایجاد شد');
 *   crmToast.error('خطا در ارتباط با سرور');
 *   crmToast.warning('شماره تلفن تکراری');
 *   crmToast.info('خروجی Excel در حال تولید...');
 *   crmToast.promise(fetchFn, { loading: 'در حال ذخیره...', success: 'ذخیره شد', error: 'خطا' });
 */

import { toast } from 'sonner';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Loader2,
} from 'lucide-react';
import React from 'react';

/* ── Icon components for each toast type ── */

const IconSuccess = () => React.createElement(CheckCircle2, { className: 'w-5 h-5 shrink-0' });
const IconError   = () => React.createElement(XCircle, { className: 'w-5 h-5 shrink-0' });
const IconWarning = () => React.createElement(AlertTriangle, { className: 'w-5 h-5 shrink-0' });
const IconInfo    = () => React.createElement(Info, { className: 'w-5 h-5 shrink-0' });
const IconLoading = () => React.createElement(Loader2, { className: 'w-5 h-5 shrink-0 animate-spin' });

/* ── Base options shared by all variants ── */

const baseOptions = {
  className: 'crm-toast',
  duration: 4000,
  icon: undefined as React.ReactNode | undefined,
};

/* ── Optional toast action button (e.g. "Undo" after a delete) ── */
export interface CrmToastAction {
  label: string;
  onClick: () => void;
}

/* ── Public API ── */

export const crmToast = {
  /**
   * Success notification — green icon, confirmation message
   * Best for: create, update, delete completions
   */
  success(message: string, description?: string, action?: CrmToastAction) {
    return toast.success(message, {
      ...baseOptions,
      icon: React.createElement(IconSuccess),
      description,
      action,
    });
  },

  /**
   * Error notification — red icon, error message with optional detail
   * Best for: API failures, validation errors, unexpected errors
   */
  error(message: string, description?: string, action?: CrmToastAction) {
    return toast.error(message, {
      ...baseOptions,
      icon: React.createElement(IconError),
      duration: 5000, // errors stay longer
      description,
      action,
    });
  },

  /**
   * Warning notification — yellow icon, caution message
   * Best for: duplicate data, pending approvals, partial failures
   */
  warning(message: string, description?: string, action?: CrmToastAction) {
    return toast.warning(message, {
      ...baseOptions,
      icon: React.createElement(IconWarning),
      duration: 5000,
      description,
      action,
    });
  },

  /**
   * Info notification — blue icon, informational message
   * Best for: export progress, print preparation, status updates
   */
  info(message: string, description?: string, action?: CrmToastAction) {
    return toast.info(message, {
      ...baseOptions,
      icon: React.createElement(IconInfo),
      description,
      action,
    });
  },

  /**
   * Loading notification — spinner icon, transient message
   * Returns a toast ID that can be dismissed or upgraded to success/error
   */
  loading(message: string, description?: string) {
    return toast.loading(message, {
      ...baseOptions,
      icon: React.createElement(IconLoading),
      description,
    });
  },

  /**
   * Promise-based notification — automatically transitions:
   *   loading → success (on resolve) or loading → error (on reject)
   * Best for: create/update/delete operations with clear feedback
   */
  promise<T>(
    promise: Promise<T>,
    opts: {
      loading?: string;
      success?: string | ((data: T) => string);
      error?: string | ((err: unknown) => string);
      description?: string;
    }
  ) {
    return toast.promise(promise, {
      loading: opts.loading ?? 'در حال انجام...',
      success: opts.success ?? 'عملیات با موفقیت انجام شد',
      error: opts.error ?? 'خطا در انجام عملیات',
      ...baseOptions,
      description: opts.description,
    });
  },

  /**
   * Dismiss a specific toast (or all toasts if no ID)
   */
  dismiss(id?: string | number) {
    return toast.dismiss(id);
  },
};

/* ── Convenience: Commonly used standardized messages ── */

export const crmMessages = {
  /* ── Success ── */
  created:       (entity: string) => `${entity} ایجاد شد`,
  updated:       (entity: string) => `${entity} به‌روزرسانی شد`,
  deleted:       (entity: string) => `${entity} حذف شد`,
  saved:         'ذخیره شد',
  activated:     (count: number) => `${count} آیتم فعال شد`,
  deactivated:   (count: number) => `${count} آیتم غیرفعال شد`,
  archived:      (count: number) => `${count} آیتم بایگانی شد`,
  restored:      'آیتم بازیابی شد',
  permanentlyDeleted: 'آیتم حذف دائمی شد',
  statusChanged: (count: number) => `وضعیت ${count} آیتم تغییر شد`,
  exportStarted: 'خروجی Excel در حال تولید...',
  exportDownloaded: 'خروجی Excel دانلود شد',
  printReady:    'صفحه برای چاپ آماده شد',
  printOpened:   'پنجره چاپ باز شد',
  consultantAssigned: 'مشاور تخصیص شد',
  tagAdded:      (tag: string, count: number) => `تگ "${tag}" به ${count} آیتم اضافه شد`,
  tagRemoved:    'تگ حذف شد',
  followUpSet:   (count: number) => `پیگیری برای ${count} آیتم تنظیم شد`,
  followUpDone:  'پیگیری انجام شد',
  fileUploaded:  'فایل آپلود شد',
  fileDeleted:   'فایل حذف شد',
  matchApproved: 'تطبیق تأیید شد',
  matchRejected: 'تطبیق رد شد',
  matchPresented: 'تطبیق به مشتری ارائه شد',
  noteSaved:     'یادداشت ذخیره شد',

  /* ── Error ── */
  fetchFailed:     'خطا در دریافت اطلاعات',
  saveFailed:      'خطا در ذخیره',
  deleteFailed:    'خطا در حذف',
  serverError:     'خطا در ارتباط با سرور',
  loginFailed:     'خطا در ورود',
  duplicatePhone:  'شماره تلفن تکراری',
  archiveFailed:   'خطا در بایگانی',
  permanentDeleteFailed: 'خطا در حذف دائمی',
  restoreFailed:   'خطا در بازیابی',
  exportFailed:    'خطا در تولید خروجی',
  printFailed:     'خطا در باز کردن پنجره چاپ',
  uploadFailed:    'خطا در آپلود',
  tagAddFailed:    'خطا در افزودن تگ',
  tagRemoveFailed: 'خطا در حذف تگ',
  followUpFailed:  'خطا در تنظیم پیگیری',
  matchApproveFailed: 'خطا در تأیید تطبیق',
  matchRejectFailed:  'خطا در رد تطبیق',
  matchPresentFailed: 'خطا در ارائه تطبیق',
  requiredFields:  'فیلدهای الزامی را پر کنید',
  genericError:    'خطای غیرمنتظره',

  /* ── Warning ── */
  selectFirst:     'ابتدا آیتم‌ها را انتخاب کنید',
  noData:          'اطلاعاتی برای نمایش وجود ندارد',

  /* ── Entity names (for substitution) ── */
  entities: {
    customer:    'مشتری',
    saleProperty: 'ملک فروش',
    rentalProperty: 'ملک اجاره',
    contract:    'قرارداد',
    requirement: 'درخواست',
    followUp:    'پیگیری',
    contactLog:  'تماس',
    region:      'منطقه',
    neighborhood: 'محله',
    user:        'کاربر',
    property:    'ملک',
    settings:    'تنظیمات',
    note:        'یادداشت',
    tag:         'تگ',
    file:        'فایل',
  },
};
