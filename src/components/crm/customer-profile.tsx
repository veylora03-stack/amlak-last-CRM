'use client';

import { motion, AnimatePresence } from 'framer-motion';
import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPut, apiPost, apiDelete, apiUpload, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { formatMoney, formatMoneyShort, formatDate, formatPhone, CUSTOMER_SOURCE_MAP, getCustomerRoleLabel, COOPERATION_STATUS_MAP, RENTAL_STATUS_MAP, SALE_STATUS_MAP, CONTRACT_STATUS_MAP, REQUIREMENT_STATUS_MAP, REQUIREMENT_TYPE_MAP, PROPERTY_TYPE_MAP, getImportanceLabel, getImportanceColor, toPersianDigits, getRentalBadge, getSaleBadge, getContractBadge, getRequirementBadge, getSourceBadge, getUrgencyBadge, getUrgencyLabel, formatRemainingTime } from '@/lib/utils-crm';
import { ContactLogForm } from './forms/contact-log-form';
import type { Customer, Property, CustomerRequirement, RentalContract, ContactLog, FollowUp, AuditLog, Attachment } from '@/types/crm-core';
import { FollowupForm } from './forms/followup-form';
import { Phone, MessageSquare, Home, FileText, ClipboardList, Calendar, Tag, Paperclip, Activity, Plus, Printer, Download, Eye, Trash2, Pencil, User } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CustomerForm } from './forms/customer-form';

interface CustomerProfileProps {
  customerId: string;
  onClose?: () => void;
}

export function CustomerProfile({ customerId, onClose }: CustomerProfileProps) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [properties, setProperties] = useState<Property[]>([]);
  const [requirements, setRequirements] = useState<CustomerRequirement[]>([]);
  const [contracts, setContracts] = useState<RentalContract[]>([]);
  const [contactLogs, setContactLogs] = useState<ContactLog[]>([]);
  const [followups, setFollowups] = useState<FollowUp[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [customerAttachments, setCustomerAttachments] = useState<Attachment[]>([]);
  const [notes, setNotes] = useState('');
  const [editNotes, setEditNotes] = useState(false);
  const [showContactForm, setShowContactForm] = useState(false);
  const [showFollowupForm, setShowFollowupForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [newTag, setNewTag] = useState('');
  const { currentUser } = useCRMStore();

  useEffect(() => { fetchCustomerData(); }, [customerId]);

  const fetchCustomerData = async () => {
    setLoading(true);
    try {
      const [custData, propData, reqData, conData, clData, fuData, auData, attachData]: any[] = await Promise.all([
        handleApiResponse(await apiGet(`/api/customers/${customerId}`)),
        handleApiResponse(await apiGet(`/api/properties?landlordId=${customerId}&pageSize=50`)),
        handleApiResponse(await apiGet(`/api/requirements?customerId=${customerId}&pageSize=50`)),
        handleApiResponse(await apiGet(`/api/contracts?landlordId=${customerId}&pageSize=50`)),
        handleApiResponse(await apiGet(`/api/contact-logs?customerId=${customerId}&pageSize=50`)),
        handleApiResponse(await apiGet(`/api/followups?customerId=${customerId}&pageSize=50`)),
        handleApiResponse(await apiGet(`/api/audit-logs?entityType=Customer&entityId=${customerId}&pageSize=50`)),
        handleApiResponse(await apiGet(`/api/attachments?customerId=${customerId}`)),
      ]);
      setCustomer(custData);
      setNotes(custData.description || '');
      setProperties(propData.data || []);
      setRequirements(reqData.data || []);
      setContracts(conData.data || []);
      setContactLogs(clData.data || []);
      setFollowups(fuData.data || []);
      setAuditLogs(auData.data || []);
      setCustomerAttachments(Array.isArray(attachData) ? attachData : attachData.data || []);
    } catch { crmToast.error(crmMessages.fetchFailed); }
    finally { setLoading(false); }
  };

  const handleSaveNotes = async () => {
    try {
      await handleApiResponse(await apiPut(`/api/customers/${customerId}`, { description: notes }));
      crmToast.success(crmMessages.noteSaved);
      setEditNotes(false);
    } catch { crmToast.error(crmMessages.serverError); }
  };

  // Print customer (spec §25)
  const handlePrint = () => {
    if (!customer) return;
    const printContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa"><head><meta charset="UTF-8"><title>پروفایل ${customer.fullName}</title>
      <style>body{font-family:'Vazirmatn',Tahoma,sans-serif;padding:20mm;direction:rtl;}
      .header{border-bottom:2px solid #333;padding-bottom:10px;margin-bottom:20px;text-align:center;}
      .header h1{font-size:18pt;margin:0;}table{width:100%;border-collapse:collapse;margin:15px 0;}
      td,th{border:1px solid #ccc;padding:6px 10px;text-align:right;font-size:10pt;}
      th{background:#f5f5f5;font-weight:bold;width:30%;}.footer{border-top:1px solid #333;margin-top:30px;padding-top:10px;font-size:8pt;text-align:center;}</style></head>
      <body>
      <div class="header"><h1>CRM مدیریت املاک — پروفایل مشتری</h1></div>
      <table>
      <tr><th>کد</th><td>${customer.code}</td></tr>
      <tr><th>نام کامل</th><td>${customer.fullName}</td></tr>
      <tr><th>تلفن اصلی</th><td>${customer.phonePrimary}</td></tr>
      <tr><th>تلفن ثانویه</th><td>${customer.phoneSecondary || '—'}</td></tr>
      <tr><th>تلفن ثابت</th><td>${customer.phoneFixed || '—'}</td></tr>
      <tr><th>کد ملی</th><td>${customer.nationalId || '—'}</td></tr>
      <tr><th>آدرس</th><td>${customer.address || '—'}</td></tr>
      <tr><th>جنسیت</th><td>${customer.gender === 'male' ? 'مرد' : customer.gender === 'female' ? 'زن' : '—'}</td></tr>
      <tr><th>اهمیت</th><td>${getImportanceLabel(customer.importance)}</td></tr>
      <tr><th>وضعیت همکاری</th><td>${COOPERATION_STATUS_MAP[customer.cooperationStatus as string] || customer.cooperationStatus || '—'}</td></tr>
      <tr><th>نقش‌ها</th><td>${(customer.roles || []).map((r: any) => getCustomerRoleLabel((r as any).role)).join('، ')}</td></tr>
      <tr><th>منبع</th><td>${customer.source ? CUSTOMER_SOURCE_MAP[(customer.source as any).source || customer.source] : '—'}</td></tr>
      <tr><th>توضیحات</th><td>${customer.description || '—'}</td></tr>
      </table>
      <div class="footer">چاپ شده: ${formatDate(new Date())} | CRM هوشمند مدیریت املاک</div>
      </body></html>`;
    const pw = window.open('', '_blank');
    if (pw) { pw.document.write(printContent); pw.document.close(); pw.focus(); pw.print(); }
  };

  if (loading) return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
    <div className="space-y-6" dir="rtl">
      <div className="crm-card crm-card-accent p-5"><div className="crm-skeleton h-32" /></div>
      <div className="crm-card crm-card-accent p-5"><div className="crm-skeleton h-20" /></div>
    </div>
  </motion.div>
  );
  if (!customer) return (
    <div className="crm-empty-state">
      <div className="crm-empty-state-icon"><User className="w-5 h-5" /></div>
      <p className="crm-empty-state-title">مشتری یافت نشد</p>
      <p className="crm-empty-state-description">مشتری مورد نظر در سیستم یافت نشد</p>
    </div>
  );

  const sourceInfo = customer.source;
  const divarInfo = customer.divarInfo;
  const internalInfo = customer.internalInfo;

  const divarContactMethodMap: Record<string, string> = {
    call: 'تماس تلفنی', sms: 'پیامک', both: 'هر دو', none: 'هنوز ارتباط برقرار نشده',
  };

  const divarResultMap: Record<string, string> = {
    accepted: 'پذیرفت', rejected: 'نپذیرفت', no_response: 'پاسخ نداد', needs_followup: 'نیازمند پیگیری',
    no_decision: 'فعلاً تصمیم ندارد', wrong_number: 'شماره اشتباه',
  };

  const divarCoopTypeMap: Record<string, string> = {
    sale: 'فروش', rent: 'اجاره', both: 'هر دو',
  };

  return (
    <div className="space-y-6">
      {/* ─── Header ─── */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="crm-card crm-card-accent p-4 flex flex-col sm:flex-row sm:items-center justify-between crm-hover-glow gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 bg-crm-primary/15 border border-crm-primary/30 text-crm-primary rounded-lg flex items-center justify-center font-bold text-lg crm-text-primary shrink-0">
            {customer.fullName.charAt(0)}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold crm-text-primary truncate">{customer.fullName}</h2>
            <div className="flex items-center gap-1.5 text-sm mt-1 flex-wrap">
              <span className="text-muted-foreground font-mono text-xs shrink-0">{customer.code}</span>
              {sourceInfo && (
                <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium shrink-0 ${getSourceBadge((sourceInfo as any).source ?? sourceInfo)}`}>
                  {CUSTOMER_SOURCE_MAP[(sourceInfo as any).source ?? sourceInfo]}
                </span>
              )}
              {customer.roles?.slice(0, 2).map((r: any) => (
                <span key={r.id} className="bg-crm-primary/15 text-crm-primary border border-crm-primary/30 px-1.5 py-0.5 rounded text-xs font-medium shrink-0">
                  {getCustomerRoleLabel(r.role as string)}
                </span>
              ))}
              {customer.roles?.length > 2 && <span className="text-xs text-muted-foreground">+{toPersianDigits(customer.roles.length - 2)}</span>}
            </div>
          </div>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1" onClick={() => setShowEditForm(true)}>
            <Pencil className="w-3.5 h-3.5" />ویرایش
          </motion.button>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1" onClick={() => setShowContactForm(true)}>
            <Phone className="w-3.5 h-3.5" />تماس
          </motion.button>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1" onClick={() => setShowFollowupForm(true)}>
            <Calendar className="w-3.5 h-3.5" />پیگیری
          </motion.button>
          <button className="bg-crm-success/15 border border-crm-success/30 text-crm-success px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1 hover:bg-crm-success/25 transition-colors" onClick={handlePrint}>
            <Printer className="w-3.5 h-3.5" />چاپ
          </button>
          {onClose && (
            <button className="crm-btn-danger px-2.5 py-1.5 rounded-md text-xs" onClick={onClose}>بستن</button>
          )}
          <button className="crm-btn-danger px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1" onClick={() => setDeleteConfirm(true)}>
            <Trash2 className="w-3.5 h-3.5" />حذف
          </button>
        </div>
      </motion.div>

      {/* ─── Tabs ─── */}
      <Tabs defaultValue="info" className="w-full">
        <TabsList className="w-full grid grid-cols-3 lg:grid-cols-9 bg-crm-surface border border-crm-border rounded-lg p-1 overflow-x-auto">
          <TabsTrigger value="info" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-crm-primary/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">اطلاعات</TabsTrigger>
          <TabsTrigger value="properties" className="data-[state=active]:bg-crm-success/15 data-[state=active]:text-crm-success data-[state=active]:border-crm-success/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">املاک</TabsTrigger>
          <TabsTrigger value="requirements" className="data-[state=active]:bg-crm-warning/15 data-[state=active]:text-crm-warning data-[state=active]:border-crm-warning/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">درخواست‌ها</TabsTrigger>
          <TabsTrigger value="contracts" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-crm-primary/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">قراردادها</TabsTrigger>
          <TabsTrigger value="contacts" className="data-[state=active]:bg-crm-brand/15 data-[state=active]:text-crm-brand data-[state=active]:border-crm-brand/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">تماس‌ها</TabsTrigger>
          <TabsTrigger value="followups" className="data-[state=active]:bg-crm-warning/15 data-[state=active]:text-crm-warning data-[state=active]:border-crm-warning/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">پیگیری‌ها</TabsTrigger>
          <TabsTrigger value="notes" className="data-[state=active]:bg-crm-success/15 data-[state=active]:text-crm-success data-[state=active]:border-crm-success/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">یادداشت</TabsTrigger>
          <TabsTrigger value="files" className="data-[state=active]:bg-crm-accent/15 data-[state=active]:text-crm-accent data-[state=active]:border-crm-accent/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">فایل‌ها</TabsTrigger>
          <TabsTrigger value="history" className="data-[state=active]:bg-crm-danger/15 data-[state=active]:text-crm-danger data-[state=active]:border-crm-danger/30 text-muted-foreground text-xs rounded-md border border-transparent transition-all">تاریخچه</TabsTrigger>
        </TabsList>

        {/* ─── Info Tab ─── */}
        <TabsContent value="info" className="space-y-6 mt-4">
          <div className="crm-card crm-card-accent p-5">
            <h3 className="crm-text-primary text-sm font-bold mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4" />اطلاعات کلی
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">تلفن اصلی</span>
                <p className="font-bold text-crm-primary" dir="ltr">{formatPhone(customer.phonePrimary)}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">تلفن ثانویه</span>
                <p className="font-bold" dir="ltr">{formatPhone(customer.phoneSecondary)}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">تلفن ثابت</span>
                <p className="font-bold" dir="ltr">{formatPhone(customer.phoneFixed)}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">کد ملی</span>
                <p className="font-bold text-crm-success" dir="ltr">{customer.nationalId || '—'}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">آدرس</span>
                <p className="font-bold">{customer.address || '—'}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">تاریخ تولد</span>
                <p className="font-bold">{customer.birthDate || '—'}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">جنسیت</span>
                <p className="font-bold">{customer.gender === 'male' ? 'مرد' : customer.gender === 'female' ? 'زن' : '—'}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">اهمیت</span>
                <p className="font-bold">
                  <span className={`inline-flex px-2 py-0.5 rounded text-xs ${getImportanceColor(customer.importance)}`}>
                    {getImportanceLabel(customer.importance)}
                  </span>
                </p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">وضعیت همکاری</span>
                <p className="font-bold">{COOPERATION_STATUS_MAP[customer.cooperationStatus as string] || customer.cooperationStatus || '—'}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">آخرین ارتباط</span>
                <p className="font-bold text-crm-primary">{formatDate(customer.lastContactDate)}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">پیگیری بعدی</span>
                <p className="font-bold text-crm-warning">{formatDate(customer.nextFollowUpDate)}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">تعداد املاک</span>
                <p className="font-bold text-crm-success">{toPersianDigits(properties.length)}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">تعداد درخواست‌ها</span>
                <p className="font-bold text-crm-warning">{toPersianDigits(requirements.length)}</p>
              </div>
              <div className="bg-crm-bg/50 border border-crm-border rounded-md px-4 py-2.5">
                <span className="text-muted-foreground text-xs">تعداد قراردادها</span>
                <p className="font-bold text-crm-primary">{toPersianDigits(contracts.length)}</p>
              </div>
            </div>

            {/* Divar-specific info (spec §8) */}
            {divarInfo && (
              <div className="mt-6 crm-card crm-card-accent p-4 bg-crm-brand/5 border border-crm-brand/30">
                <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                  <span className="crm-badge-divar inline-flex px-2 py-1 rounded text-xs shrink-0 leading-4 shrink-0 leading-4">مشتری دیوار</span>
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">کد آگهی</span>
                    <p className="font-bold text-crm-brand">{divarInfo.divarAdCode || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">عنوان آگهی</span>
                    <p className="font-bold">{divarInfo.divarAdTitle || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">لینک</span>
                    <p className="font-bold">{divarInfo.divarAdLink ? <a href={divarInfo.divarAdLink} target="_blank" className="text-crm-primary underline hover:text-crm-success transition-colors">مشاهده</a> : '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">تاریخ مشاهده</span>
                    <p className="font-bold">{divarInfo.divarViewDate || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">تاریخ ورود CRM</span>
                    <p className="font-bold">{divarInfo.entryDate || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">تماس شده</span>
                    <p className="font-bold">{divarInfo.contacted ? <span className="crm-badge-available inline-flex px-2 py-0.5 rounded text-xs shrink-0 leading-4">بله ✓</span> : <span className="crm-badge-expired inline-flex px-2 py-0.5 rounded text-xs shrink-0 leading-4">نه ✗</span>}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">پیامک ارسال شده</span>
                    <p className="font-bold">{divarInfo.smsSent ? <span className="crm-badge-available inline-flex px-2 py-0.5 rounded text-xs shrink-0 leading-4">بله ✓</span> : <span className="crm-badge-expired inline-flex px-2 py-0.5 rounded text-xs shrink-0 leading-4">نه ✗</span>}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">روش اولین ارتباط</span>
                    <p className="font-bold">{divarContactMethodMap[divarInfo.firstContactMethod as string] || divarInfo.firstContactMethod || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">پیشنهاد همکاری</span>
                    <p className="font-bold">{divarInfo.cooperationOffered ? <span className="text-crm-success">بله</span> : <span className="text-muted-foreground">نه</span>}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">نتیجه پیشنهاد</span>
                    <p className="font-bold">{divarResultMap[divarInfo.cooperationResult as string] || divarInfo.cooperationResult || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">نوع همکاری</span>
                    <p className="font-bold">{divarCoopTypeMap[divarInfo.cooperationType as string] || divarInfo.cooperationType || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">نتیجه مکالمه</span>
                    <p className="font-bold">{divarInfo.conversationResult || '—'}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Internal-specific info (spec §8) */}
            {internalInfo && (
              <div className="mt-6 crm-card crm-card-accent p-4 bg-crm-primary/5 border border-crm-primary/30">
                <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                  <span className="crm-badge-internal inline-flex px-2 py-1 rounded text-xs shrink-0 leading-4">مشتری داخلی</span>
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">علت مراجعه</span>
                    <p className="font-bold">{internalInfo.visitReason || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">نتیجه مراجعه</span>
                    <p className="font-bold">{internalInfo.visitResult || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">تاریخ مراجعه</span>
                    <p className="font-bold text-crm-primary">{internalInfo.visitDate || '—'}</p>
                  </div>
                  <div className="bg-crm-bg/50 border border-crm-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground text-xs">پیگیری بعدی</span>
                    <p className="font-bold text-crm-warning">{internalInfo.nextFollowUpDate || '—'}</p>
                  </div>
                </div>
              </div>
            )}

            {customer.tags?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {customer.tags.map((t: any) => (
                  <span key={t.id} className="bg-crm-warning/15 text-crm-warning border border-crm-warning/30 px-2 py-0.5 rounded text-xs inline-flex items-center gap-1">
                    <Tag className="w-3 h-3" />{t.tag}
                    <button onClick={async () => {
                      try {
                        await handleApiResponse(await apiDelete(`/api/customers/${customerId}/tags`, { tagId: t.id }));
                        crmToast.success(crmMessages.tagRemoved);
                        fetchCustomerData();
                      } catch { crmToast.error(crmMessages.tagRemoveFailed); }
                    }} className="hover:text-crm-danger transition-colors ms-1"><Trash2 className="w-3 h-3" /></button>
                  </span>
                ))}
                <div className="flex items-center gap-1">
                  <input type="text" value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="تگ جدید..." className="crm-input w-24 text-xs rounded px-2 py-1" />
                  <button onClick={async () => {
                    if (!newTag.trim()) return;
                    try {
                      await handleApiResponse(await apiPost(`/api/customers/${customerId}/tags`, { tag: newTag.trim() }));
                      crmToast.success(crmMessages.tagAdded(newTag.trim(), 1));
                      setNewTag('');
                      fetchCustomerData();
                    } catch { crmToast.error(crmMessages.tagAddFailed); }
                  }} className="px-2 py-1 rounded text-xs border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/15 transition-all"><Plus className="w-3 h-3" /></button>
                </div>
              </div>
            )}
            {!customer.tags?.length && (
              <div className="mt-4 flex items-center gap-1">
                <input type="text" value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="افزودن تگ..." className="crm-input w-32 text-xs rounded px-2 py-1" />
                <button onClick={async () => {
                  if (!newTag.trim()) return;
                  try {
                    await handleApiResponse(await apiPost(`/api/customers/${customerId}/tags`, { tag: newTag.trim() }));
                    crmToast.success(crmMessages.tagAdded(newTag.trim(), 1));
                    setNewTag('');
                    fetchCustomerData();
                  } catch { crmToast.error(crmMessages.tagAddFailed); }
                }} className="px-2 py-1 rounded text-xs border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/15 transition-all"><Plus className="w-3 h-3" /></button>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ─── Properties Tab ─── */}
        <TabsContent value="properties" className="space-y-4 mt-4">
          {properties.length === 0 ? (
            <div className="crm-empty-state">
              <div className="crm-empty-state-icon"><Home className="w-5 h-5" /></div>
              <p className="crm-empty-state-title">ملک ثبت نشده</p>
              <p className="crm-empty-state-description">ملک جدید برای این مشتری ثبت کنید</p>
            </div>
          ) : (
            properties.map(p => (
              <div key={p.id} className="crm-card crm-card-accent p-4 cursor-pointer hover:bg-crm-success/5 transition-colors flex items-center justify-between">
                <div>
                  <span className="font-bold text-crm-primary">{p.code}</span>
                  <span className="text-muted-foreground mx-2">—</span>
                  <span className="font-medium">{p.title}</span>
                  <div className="text-xs text-muted-foreground mt-1">
                    {PROPERTY_TYPE_MAP[p.propertyType]} | {p.region?.name}
                  </div>
                </div>
                <span className={`inline-flex px-2.5 py-1 rounded text-xs font-medium ${p.listingType === "rental" ? getRentalBadge(p.rentalInfo?.fileStatus ?? "") : getSaleBadge(p.saleInfo?.fileStatus ?? "")}`}>
                  {p.listingType === "rental" ? RENTAL_STATUS_MAP[p.rentalInfo?.fileStatus ?? ""] : SALE_STATUS_MAP[p.saleInfo?.fileStatus ?? ""]}
                </span>
              </div>
            ))
          )}
        </TabsContent>

        {/* ─── Requirements Tab ─── */}
        <TabsContent value="requirements" className="space-y-4 mt-4">
          {requirements.length === 0 ? (
            <div className="crm-empty-state">
              <div className="crm-empty-state-icon"><ClipboardList className="w-5 h-5" /></div>
              <p className="crm-empty-state-title">درخواست ثبت نشده</p>
              <p className="crm-empty-state-description">درخواست جدید برای این مشتری ثبت کنید</p>
            </div>
          ) : (
            requirements.map(r => (
              <div key={r.id} className="crm-card crm-card-accent p-4 cursor-pointer hover:bg-crm-warning/5 transition-colors">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-crm-warning">{r.code}</span>
                  <span className={`inline-flex px-2.5 py-1 rounded text-xs font-medium ${getRequirementBadge(r.status)}`}>
                    {REQUIREMENT_STATUS_MAP[r.status]}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {REQUIREMENT_TYPE_MAP[r.requirementType]} | {PROPERTY_TYPE_MAP[r.propertyType as string] || '—'} | فوریت: <span className={`inline-flex px-2 py-0.5 rounded text-xs ${getUrgencyBadge(r.urgency)}`}>{getUrgencyLabel(r.urgency)}</span>
                </div>
              </div>
            ))
          )}
        </TabsContent>

        {/* ─── Contracts Tab ─── */}
        <TabsContent value="contracts" className="space-y-4 mt-4">
          {contracts.length === 0 ? (
            <div className="crm-empty-state">
              <div className="crm-empty-state-icon"><FileText className="w-5 h-5" /></div>
              <p className="crm-empty-state-title">قرارداد ثبت نشده</p>
              <p className="crm-empty-state-description">قرارداد جدید برای این مشتری ثبت کنید</p>
            </div>
          ) : (
            contracts.map(c => (
              <div key={c.id} className="crm-card crm-card-accent p-4 cursor-pointer hover:bg-crm-primary/5 transition-colors">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-crm-primary">{c.code}</span>
                  <span className={`inline-flex px-2.5 py-1 rounded text-xs font-medium ${getContractBadge(c.status)}`}>
                    {CONTRACT_STATUS_MAP[c.status]}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  رهن: <span className="text-crm-success">{formatMoneyShort(c.mortgageAmount)}</span> | اجاره: <span className="text-crm-primary">{formatMoneyShort(c.rentAmount)}</span> | {formatRemainingTime(c.endDate)}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        {/* ─── Contacts Tab ─── */}
        <TabsContent value="contacts" className="space-y-4 mt-4">
          <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-3 py-2 rounded-md text-sm flex items-center gap-1.5" onClick={() => setShowContactForm(true)}>
            <Plus className="w-4 h-4" />ثبت تماس
          </motion.button>
          {contactLogs.length === 0 ? (
            <div className="crm-empty-state">
              <div className="crm-empty-state-icon"><Phone className="w-5 h-5" /></div>
              <p className="crm-empty-state-title">تماس ثبت نشده</p>
              <p className="crm-empty-state-description">تماس جدید برای این مشتری ثبت کنید</p>
            </div>
          ) : (
            <div className="space-y-3">
              {contactLogs.map(cl => (
                <div key={cl.id} className="crm-card crm-card-accent p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="bg-crm-brand/15 text-crm-brand border border-crm-brand/30 px-2 py-0.5 rounded text-xs inline-flex items-center">
                      {cl.contactType === 'OUTBOUND_CALL' ? 'تماس خروجی' : cl.contactType === 'INBOUND_CALL' ? 'تماس ورودی' : cl.contactType === 'SMS' ? 'پیامک' : cl.contactType === 'IN_PERSON' ? 'حضوری' : cl.contactType === 'MESSENGER' ? 'پیام‌رسان' : cl.contactType}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDate(cl.date)}</span>
                  </div>
                  {cl.contactedPerson && <p className="text-xs text-muted-foreground mb-1">با: {cl.contactedPerson}</p>}
                  {cl.summary && <p className="text-sm mb-1">{cl.summary}</p>}
                  {cl.customerResponse && <p className="text-xs text-muted-foreground">پاسخ: {cl.customerResponse}</p>}
                  {cl.result && <p className="text-xs text-muted-foreground">نتیجه: {cl.result}</p>}
                  {cl.nextAction && <p className="text-xs text-crm-success">اقدام بعدی: {cl.nextAction}</p>}
                  {cl.answered && <span className="crm-badge-available inline-flex px-2 py-0.5 rounded text-xs shrink-0 leading-4 mt-1">پاسخ داده شد</span>}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ─── Followups Tab ─── */}
        <TabsContent value="followups" className="space-y-4 mt-4">
          <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-3 py-2 rounded-md text-sm flex items-center gap-1.5" onClick={() => setShowFollowupForm(true)}>
            <Plus className="w-4 h-4" />ثبت پیگیری
          </motion.button>
          {followups.length === 0 ? (
            <div className="crm-empty-state">
              <div className="crm-empty-state-icon"><Calendar className="w-5 h-5" /></div>
              <p className="crm-empty-state-title">پیگیری ثبت نشده</p>
              <p className="crm-empty-state-description">پیگیری جدید برای این مشتری ثبت کنید</p>
            </div>
          ) : (
            <div className="space-y-3">
              {followups.map(fu => (
                <div key={fu.id} className="crm-card crm-card-accent p-4 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-crm-warning">{fu.type}</span>
                    {fu.description && <span className="text-muted-foreground ms-2">— {fu.description}</span>}
                    {fu.callResult && <span className="text-xs text-muted-foreground ms-2">| نتیجه: {fu.callResult}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{formatDate(fu.dueDate)}</span>
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${fu.completed ? 'crm-badge-available' : 'crm-badge-warning'}`}>
                      {fu.completed ? 'انجام شده' : 'در انتظار'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ─── Notes Tab ─── */}
        <TabsContent value="notes" className="space-y-4 mt-4">
          <div className="crm-card crm-card-accent p-5">
            <h3 className="crm-text-primary text-sm font-bold mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />یادداشت
            </h3>
            {editNotes ? (
              <div className="space-y-3">
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="یادداشت درباره مشتری..."
                  rows={6}
                  className="crm-input w-full rounded-md resize-none"
                />
                <div className="flex gap-2">
                  <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-4 py-2 rounded-md text-sm" onClick={handleSaveNotes}>ذخیره</motion.button>
                  <button className="crm-btn-danger px-4 py-2 rounded-md text-sm" onClick={() => { setEditNotes(false); setNotes(customer.description || ''); }}>انصراف</button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm whitespace-pre-wrap leading-relaxed">{notes || <span className="text-muted-foreground italic">بدون یادداشت</span>}</p>
                <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-3 py-2 rounded-md text-sm mt-3" onClick={() => setEditNotes(true)}>ویرایش یادداشت</motion.button>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ─── Files Tab ─── */}
        <TabsContent value="files" className="space-y-4 mt-4">
          <div className="crm-card crm-card-accent p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="crm-text-primary text-sm font-bold flex items-center gap-2">
                <Paperclip className="w-4 h-4" />فایل‌های ضمیمه
              </h3>
              <div>
                <input type="file" id="file-upload" className="hidden" accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const formData = new FormData();
                  formData.append('file', file);
                  formData.append('customerId', customerId);
                  formData.append('userId', currentUser?.id || '');
                  try {
                    await handleApiResponse(await apiUpload('/api/attachments', formData));
                    crmToast.success(crmMessages.fileUploaded);
                    fetchCustomerData();
                  } catch { crmToast.error(crmMessages.uploadFailed); }
                  e.target.value = '';
                }} />
                <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-3 py-2 rounded-md text-sm flex items-center gap-1.5" onClick={() => document.getElementById('file-upload')?.click()}>
                  <Plus className="w-4 h-4" />آپلود فایل
                </motion.button>
              </div>
            </div>
            {customerAttachments.length === 0 ? (
              <div className="text-center py-8">
                <Paperclip className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                <p className="text-muted-foreground text-sm">فایل ضمیمه ثبت نشده</p>
              </div>
            ) : (
              <div className="space-y-3">
                {customerAttachments.map(att => (
                  <div key={att.id} className="bg-crm-bg/50 border border-crm-border rounded-md p-4 flex items-center justify-between hover:bg-crm-primary/5 transition-colors">
                    <div className="flex items-center gap-3">
                      <Paperclip className="w-5 h-5 text-crm-primary opacity-60" />
                      <div>
                        <p className="text-sm font-bold">{att.fileName}</p>
                        <p className="text-xs text-muted-foreground">{att.fileType} | {toPersianDigits(Math.round(att.fileSize / 1024))} KB | {formatDate(att.createdAt)}</p>
                        {att.description && <p className="text-xs mt-0.5">{att.description}</p>}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-2 py-1 rounded text-xs" onClick={() => {
                        if (att.filePath) window.open(att.filePath, '_blank');
                      }}>
                        <Eye className="w-3 h-3" />
                      </motion.button>
                      <button className="crm-btn-danger px-2 py-1 rounded text-xs" onClick={async () => {
                        try {
                          await handleApiResponse(await apiDelete(`/api/attachments?id=${att.id}`));
                          crmToast.success(crmMessages.fileDeleted);
                          fetchCustomerData();
                        } catch { crmToast.error(crmMessages.serverError); }
                      }}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* ─── History Tab ─── */}
        <TabsContent value="history" className="space-y-4 mt-4">
          <div className="crm-card crm-card-accent p-5">
            <h3 className="crm-text-primary text-sm font-bold mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4" />تاریخچه تغییرات
            </h3>
            {auditLogs.length === 0 ? (
              <div className="text-center py-8">
                <Activity className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                <p className="text-muted-foreground">تاریخچه تغییرات ثبت نشده</p>
              </div>
            ) : (
              <div className="space-y-3">
                {auditLogs.map(log => (
                  <div key={log.id} className="bg-crm-bg/50 border border-crm-border rounded-md p-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-crm-danger">{log.action}</p>
                      <p className="text-xs text-muted-foreground">{log.entityType} | {log.user?.name}</p>
                      {log.oldValue && log.newValue && (
                        <p className="text-xs mt-1">
                          <span className="text-crm-danger">{log.oldValue}</span>
                          <span className="text-muted-foreground mx-1">→</span>
                          <span className="text-crm-success">{log.newValue}</span>
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* ─── Contact form dialog ─── */}
      <Dialog open={showContactForm} onOpenChange={setShowContactForm}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">ثبت تماس با {customer.fullName}</DialogTitle>
          </DialogHeader>
          <ContactLogForm onClose={() => { setShowContactForm(false); fetchCustomerData(); }} userId={currentUser?.id} customerId={customerId} />
        </DialogContent>
      </Dialog>

      {/* ─── Followup form dialog ─── */}
      <Dialog open={showFollowupForm} onOpenChange={setShowFollowupForm}>
        <DialogContent className="crm-dialog max-w-md">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">پیگیری {customer.fullName}</DialogTitle>
          </DialogHeader>
          <FollowupForm onClose={() => { setShowFollowupForm(false); fetchCustomerData(); }} userId={currentUser?.id} customerId={customerId} />
        </DialogContent>
      </Dialog>

      {/* ─── Edit customer dialog ─── */}
      <Dialog open={showEditForm} onOpenChange={setShowEditForm}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">ویرایش {customer.fullName}</DialogTitle>
          </DialogHeader>
          <CustomerForm onClose={() => { setShowEditForm(false); fetchCustomerData(); }} userId={currentUser?.id} editData={customer} />
        </DialogContent>
      </Dialog>

      {/* ─── Delete customer alert ─── */}
      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent className="crm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="crm-text-primary">حذف مشتری</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">آیا مطمئن هستید که مشتری «{customer?.fullName}» حذف شود؟ این عمل برگشت‌ناپذیر است.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-crm-border bg-crm-surface text-muted-foreground">انصراف</AlertDialogCancel>
            <AlertDialogAction className="crm-btn-danger" onClick={async () => {
              try {
                await handleApiResponse(await apiDelete(`/api/customers/${customerId}`));
                crmToast.success(crmMessages.deleted(crmMessages.entities.customer));
                setDeleteConfirm(false);
                if (onClose) onClose();
              } catch { crmToast.error(crmMessages.deleteFailed); }
            }}>حذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
