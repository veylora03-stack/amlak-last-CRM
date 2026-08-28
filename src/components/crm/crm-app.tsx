'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { useCRMStore } from '@/lib/store';
import { useShallow } from 'zustand/react/shallow';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { createLogger } from '@/lib/logger';
const log = createLogger('CRMApp');
import { USER_ROLE_MAP, CUSTOMER_SOURCE_MAP, PROPERTY_TYPE_MAP, RENTAL_STATUS_MAP, SALE_STATUS_MAP, DIRECTION_MAP, toPersianDigits, formatMoney } from '@/lib/utils-crm';
import { apiGet, apiPut, apiPost, handleApiResponse, isSessionExpiredError } from '@/lib/api-client';

/* ── Lazy-loaded module components (with loading skeletons) ── */
import { ModuleSkeleton, FormSkeleton, DashboardSkeleton, TableSkeleton, DetailSkeleton } from './loading-skeletons';

const Dashboard = dynamic(() => import('./dashboard').then(m => ({ default: m.Dashboard })), { ssr: false, loading: DashboardSkeleton });
const RentalProperties = dynamic(() => import('./rental-properties').then(m => ({ default: m.RentalProperties })), { ssr: false, loading: ModuleSkeleton });
const SaleProperties = dynamic(() => import('./sale-properties').then(m => ({ default: m.SaleProperties })), { ssr: false, loading: ModuleSkeleton });
const Customers = dynamic(() => import('./customers').then(m => ({ default: m.Customers })), { ssr: false, loading: ModuleSkeleton });
const Requirements = dynamic(() => import('./requirements').then(m => ({ default: m.Requirements })), { ssr: false, loading: ModuleSkeleton });
const PropertyMatches = dynamic(() => import('./property-matches').then(m => ({ default: m.PropertyMatches })), { ssr: false, loading: ModuleSkeleton });
const Contracts = dynamic(() => import('./contracts').then(m => ({ default: m.Contracts })), { ssr: false, loading: ModuleSkeleton });
const ContractDeadlines = dynamic(() => import('./contract-deadlines').then(m => ({ default: m.ContractDeadlines })), { ssr: false, loading: ModuleSkeleton });
const Followups = dynamic(() => import('./followups').then(m => ({ default: m.Followups })), { ssr: false, loading: ModuleSkeleton });
const Regions = dynamic(() => import('./regions').then(m => ({ default: m.Regions })), { ssr: false, loading: ModuleSkeleton });
const ReportsModule = dynamic(() => import('./reports').then(m => ({ default: m.ReportsModule })), { ssr: false, loading: ModuleSkeleton });
const ExportsModule = dynamic(() => import('./exports').then(m => ({ default: m.ExportsModule })), { ssr: false, loading: ModuleSkeleton });
const UsersModule = dynamic(() => import('./users').then(m => ({ default: m.UsersModule })), { ssr: false, loading: ModuleSkeleton });
const SettingsModule = dynamic(() => import('./settings').then(m => ({ default: m.SettingsModule })), { ssr: false, loading: ModuleSkeleton });
const ArchiveModule = dynamic(() => import('./archive').then(m => ({ default: m.ArchiveModule })), { ssr: false, loading: ModuleSkeleton });
const AuditLogsModule = dynamic(() => import('./audit-logs').then(m => ({ default: m.AuditLogsModule })), { ssr: false, loading: ModuleSkeleton });

/* ── Lazy-loaded v1.1 Lead Management (Phase 3.2) ── */
const LeadsPage = dynamic(() => import('@/features/leads/components/LeadsPage').then(m => ({ default: m.LeadsPage })), { ssr: false, loading: ModuleSkeleton });

/* ── Lazy-loaded v1.1 Pipeline Kanban (Phase 3.3) ── */
const PipelinePage = dynamic(() => import('@/features/pipeline/components/PipelinePage').then(m => ({ default: m.PipelinePage })), { ssr: false, loading: ModuleSkeleton });

/* ── Lazy-loaded v1.1 Deal Management (Phase 3.4) ── */
const DealsPage = dynamic(() => import('@/features/deals/components/DealsPage').then(m => ({ default: m.DealsPage })), { ssr: false, loading: ModuleSkeleton });

/* ── Lazy-loaded v1.1 Tasks + Activities (Phase 3.5) ── */
const TasksPage = dynamic(() => import('@/features/tasks/components/TasksPage').then(m => ({ default: m.TasksPage })), { ssr: false, loading: ModuleSkeleton });
const ActivitiesPage = dynamic(() => import('@/features/activities/components/ActivitiesPage').then(m => ({ default: m.ActivitiesPage })), { ssr: false, loading: ModuleSkeleton });

/* ── Lazy-loaded v1.1 Sales Dashboard (Phase 3.6) ── */
const SalesDashboardPage = dynamic(() => import('@/features/dashboard/components/SalesDashboardPage').then(m => ({ default: m.SalesDashboardPage })), { ssr: false, loading: DashboardSkeleton });

/* ── Lazy-loaded form components ── */
const RentalPropertyForm = dynamic(() => import('./forms/rental-property-form').then(m => ({ default: m.RentalPropertyForm })), { ssr: false, loading: FormSkeleton });
const ContactLogForm = dynamic(() => import('./forms/contact-log-form').then(m => ({ default: m.ContactLogForm })), { ssr: false, loading: FormSkeleton });
const FollowupForm = dynamic(() => import('./forms/followup-form').then(m => ({ default: m.FollowupForm })), { ssr: false, loading: FormSkeleton });

/* ── Eagerly-loaded core components ── */
import { SmartSearch } from './smart-search';
import { ThemeToggle } from './theme-toggle';
import { CRMErrorBoundary } from './error-boundary';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePermissions } from '@/hooks/use-permissions';
import {
  LayoutDashboard, Home, Building2, Users, Smartphone, UserCheck,
  ClipboardList, Link2, FileText, CalendarClock, Phone, MapPin,
  BarChart3, Download, UserCog, SettingsIcon, Archive, ScrollText,
  LogOut, Bell, Search, Menu, Plus, Loader2, ChevronDown, X,
  Zap, Shield, Eye, Hexagon,
  // v1.1 Sales module icons
  UserPlus, Kanban, Handshake, CheckSquare, Activity as ActivityIcon
} from 'lucide-react';

const MENU_ITEMS = [
  { id: 'dashboard', label: 'داشبورد', icon: LayoutDashboard, group: 'main' },
  // v1.1 Sales module items
  { id: 'sales-dashboard', label: 'داشبورد فروش', icon: BarChart3, group: 'sales', permission: 'DEAL_REPORT' },
  { id: 'leads', label: 'لیدها', icon: UserPlus, group: 'sales', permission: 'LEAD_READ' },
  { id: 'pipeline', label: 'پایپلاین', icon: Kanban, group: 'sales', permission: 'DEAL_READ' },
  { id: 'deals', label: 'قراردادها', icon: Handshake, group: 'sales', permission: 'DEAL_READ' },
  { id: 'tasks', label: 'وظایف', icon: CheckSquare, group: 'sales', permission: 'TASK_READ' },
  { id: 'activities', label: 'فعالیت‌ها', icon: ActivityIcon, group: 'sales', permission: 'ACTIVITY_READ' },
  // v1.0 items (unchanged)
  { id: 'rental-properties', label: 'املاک اجاره', icon: Home, group: 'properties' },
  { id: 'sale-properties', label: 'املاک فروش', icon: Building2, group: 'properties' },
  { id: 'customers', label: 'مشتریان', icon: Users, group: 'people' },
  { id: 'divar-customers', label: 'مشتریان دیوار', icon: Smartphone, group: 'people' },
  { id: 'internal-customers', label: 'مشتریان داخلی', icon: UserCheck, group: 'people' },
  { id: 'requirements', label: 'درخواست‌های مشتریان', icon: ClipboardList, group: 'requests' },
  { id: 'property-matches', label: 'پیشنهادهای ملک', icon: Link2, group: 'requests' },
  { id: 'contracts', label: 'قراردادهای اجاره', icon: FileText, group: 'contracts' },
  { id: 'contract-deadlines', label: 'سررسید قراردادها', icon: CalendarClock, group: 'contracts' },
  { id: 'followups', label: 'پیگیری‌ها', icon: Phone, group: 'tracking' },
  { id: 'regions', label: 'مناطق و محله‌ها', icon: MapPin, group: 'admin' },
  { id: 'reports', label: 'گزارش‌ها', icon: BarChart3, group: 'admin' },
  { id: 'exports', label: 'خروجی‌ها', icon: Download, group: 'admin' },
  { id: 'users', label: 'کاربران', icon: UserCog, group: 'admin' },
  { id: 'settings', label: 'تنظیمات', icon: SettingsIcon, group: 'admin' },
  { id: 'archive', label: 'بایگانی', icon: Archive, group: 'admin' },
  { id: 'audit-logs', label: 'لاگ فعالیت‌ها', icon: ScrollText, group: 'admin' },
];

const MENU_GROUPS: Record<string, string> = {
  main: 'اصلی',
  sales: 'فروش',
  properties: 'املاک',
  people: 'اشخاص',
  requests: 'درخواست‌ها',
  contracts: 'قراردادها',
  tracking: 'پیگیری',
  admin: 'مدیریت',
};

/* ── Loading fallback for lazy components ── */
function LazyFallback() {
  return (
    <div className="flex items-center justify-center min-h-[200px] p-8" dir="rtl">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-6 h-6 text-crm-primary animate-spin" />
        <span className="text-sm text-muted-foreground">در حال بارگذاری...</span>
      </div>
    </div>
  );
}

/* ── v1.1 Placeholder component for sales modules (replaced in Phase 3.2–3.5) ── */
function V11Placeholder({ title, icon: Icon }: { title: string; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] p-12" dir="rtl">
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-crm-primary/10 flex items-center justify-center">
          <Icon className="w-8 h-8 text-crm-primary" />
        </div>
        <h2 className="text-xl font-bold crm-text-primary">{title}</h2>
        <p className="text-sm text-muted-foreground text-center max-w-sm">
          این ماژول در فاز بعدی پیاده‌سازی خواهد شد.
          زیرساخت ناوبری و سطح دسترسی فعال است.
        </p>
        <Badge variant="outline" className="mt-2">Phase 3 —6 — Coming Soon</Badge>
      </div>
    </div>
  );
}

function renderContent(tab: string): React.ReactNode {
  const wrap = (Component: React.ComponentType<any>, props?: any) => (
    <Suspense fallback={<LazyFallback />}>
      <Component {...props} />
    </Suspense>
  );
  switch (tab) {
    case 'dashboard': return wrap(Dashboard);
    case 'rental-properties': return wrap(RentalProperties);
    case 'sale-properties': return wrap(SaleProperties);
    case 'customers': return wrap(Customers);
    case 'divar-customers': return wrap(Customers, { defaultSource: 'divar' });
    case 'internal-customers': return wrap(Customers, { defaultSource: 'internal' });
    case 'requirements': return wrap(Requirements);
    case 'property-matches': return wrap(PropertyMatches);
    case 'contracts': return wrap(Contracts);
    case 'contract-deadlines': return wrap(ContractDeadlines);
    case 'followups': return wrap(Followups);
    case 'regions': return wrap(Regions);
    case 'reports': return wrap(ReportsModule);
    case 'exports': return wrap(ExportsModule);
    case 'users': return wrap(UsersModule);
    case 'settings': return wrap(SettingsModule);
    case 'archive': return wrap(ArchiveModule);
    case 'audit-logs': return wrap(AuditLogsModule);
    // v1.1 Sales module cases (placeholder components — real components built in Phase 3.2–3.5)
    case 'leads': return wrap(LeadsPage);
    case 'pipeline': return wrap(PipelinePage);
    case 'deals': return wrap(DealsPage);
    case 'tasks': return wrap(TasksPage);
    case 'activities': return wrap(ActivitiesPage);
    case 'sales-dashboard': return wrap(SalesDashboardPage);
    default: return wrap(Dashboard);
  }
}

// ==================== LOGIN FORM ====================
function LoginForm() {
  const { setCurrentUser, setSession } = useCRMStore(useShallow((s) => ({ setCurrentUser: s.setCurrentUser, setSession: s.setSession })));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Login uses apiPost — even though we don't have a token yet,
      // the cookie will be sent automatically by the browser
      const res = await apiPost('/api/auth', { email, password });
      const data = await res.json();
      if (!res.ok) { crmToast.error(data.error || crmMessages.loginFailed); return; }
      // Save user and session data (token will be in cookie too, but store for Bearer header)
      setCurrentUser(data.user);
      if (data.session?.token) {
        setSession({ userId: data.session.userId, role: data.session.role, token: data.session.token });
      }
    } catch { crmToast.error(crmMessages.serverError); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center crm-login-bg overflow-hidden">
      {/* Clean login */}
      
      <motion.div
        className="w-full max-w-md crm-login-card rounded-xl p-8 hover:shadow-lg"
        initial={{ opacity: 0, y: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, type: 'spring', stiffness: 200, damping: 20 }}
      >
        {/* Logo */}
        <motion.div
          className="text-center mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <motion.div
            className="w-16 h-16 mx-auto mb-4 relative"
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.4, duration: 0.6, type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-crm-primary/20 to-crm-accent/10 rounded-xl" />
            <div className="relative w-full h-full flex items-center justify-center">
                <Hexagon className="w-8 h-8 text-crm-primary" />
            </div>
          </motion.div>
          <motion.h1
            className="text-2xl font-bold crm-text-primary tracking-wide"
            data-text="سیستم مدیریت املاک"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.4 }}
          >
            سیستم مدیریت املاک
          </motion.h1>
          <motion.p
            className="text-sm text-muted-foreground mt-2 tracking-wider"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            CRM هوشمند | نسخه آزمایشی
          </motion.p>
          <motion.div
            className="mt-3 h-[1px]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.7, duration: 0.5 }}
            style={{ background: 'linear-gradient(90deg, transparent, oklch(0.52 0.16 195 / 0.4), transparent)', originX: 0 }}
          />
        </motion.div>

        <motion.form
          onSubmit={handleSubmit}
          className="space-y-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.3 }}
        >
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 }}>
            <label className="block text-sm font-medium text-primary/80 mb-1.5">ایمیل</label>
            <Input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              placeholder="email@example.com" 
              dir="ltr"
              className="crm-input rounded-lg text-left"
            />
          </motion.div>
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.0 }}>
            <label className="block text-sm font-medium text-primary/80 mb-1.5">رمز عبور</label>
            <Input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              placeholder="رمز عبور" 
              dir="ltr"
              className="crm-input rounded-lg text-left"
            />
          </motion.div>
          <motion.div
            whileHover={{ scale: 1.02, boxShadow: '0 4px 12px rgba(59,130,246,0.15)' }}
            whileTap={{ scale: 0.97 }}
          >
            <Button 
              type="submit" 
              className="w-full crm-btn-primary rounded-lg h-11 font-semibold text-sm tracking-wide"
              disabled={loading}
            >
              {loading && <Loader2 className="animate-spin ms-2" />}
              {!loading && <Zap className="w-4 h-4 ms-1 inline" />}
              ورود به سیستم
            </Button>
          </motion.div>
          <motion.div
            className="text-center text-xs text-muted-foreground/70 mt-5 px-4 py-2 rounded-lg bg-card/30 border border-border/20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2 }}
          >
            {/* ── F1 FIX: Removed hardcoded credentials — only show dev hint in development ── */}
            {process.env.NODE_ENV === 'development' && (
              <p>محیط توسعه — اطلاعات کاربر آزمایشی را از مدیر سیستم دریافت کنید</p>
            )}
          </motion.div>
        </motion.form>

        {/* Bottom decorative line */}
        <motion.div
          className="mt-6 h-[1px]"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 1.3, duration: 0.5 }}
          style={{ background: 'linear-gradient(90deg, transparent, oklch(0.52 0.16 195 / 0.2), transparent)', originX: 0 }}
        />
      </motion.div>
    </div>
  );
}

// ==================== QUICK ADD DROPDOWN ====================
function QuickAddDropdown() {
  const { setActiveTab, setActiveDialog } = useCRMStore(useShallow((s) => ({ setActiveTab: s.setActiveTab, setActiveDialog: s.setActiveDialog })));
  const { canCreateLead, canCreateDeal } = usePermissions();

  const items = [
    { label: 'ثبت ملک اجاره', icon: Home, action: () => { setActiveTab('rental-properties'); setActiveDialog('add-rental'); } },
    { label: 'ثبت ملک فروش', icon: Building2, action: () => { setActiveTab('sale-properties'); setActiveDialog('add-sale'); } },
    { label: 'ثبت مشتری', icon: Users, action: () => { setActiveTab('customers'); setActiveDialog('add-customer'); } },
    { label: 'ثبت درخواست', icon: ClipboardList, action: () => { setActiveTab('requirements'); setActiveDialog('add-requirement'); } },
    { label: 'ثبت قرارداد', icon: FileText, action: () => { setActiveTab('contracts'); setActiveDialog('add-contract'); } },
    // v1.1 Sales quick-add items (permission-gated)
    { label: 'ایجاد لید', icon: UserPlus, action: () => { setActiveTab('leads'); setActiveDialog('add-lead'); }, visible: canCreateLead() },
    { label: 'ایجاد قرارداد فروش', icon: Handshake, action: () => { setActiveTab('deals'); setActiveDialog('add-deal'); }, visible: canCreateDeal() },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Button size="sm" className="crm-btn-primary rounded-lg font-medium">
            <Plus className="w-4 h-4 ms-1" />
            افزودن سریع
          </Button>
        </motion.div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52 bg-popover border-border rounded-lg shadow-xl">
        {items.filter(item => item.visible !== false).map((item, i) => {
          const Icon = item.icon;
          return (
            <DropdownMenuItem key={i} onClick={item.action} className="text-right text-sm px-3 py-2.5 hover:bg-crm-primary/5 focus:bg-crm-primary/5 cursor-pointer">
              <Icon className="w-4 h-4 ms-2 text-crm-primary/70" />
              {item.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ==================== NOTIFICATIONS POPOVER ====================
function NotificationsPopover() {
  const { currentUser, notifications, setNotifications } = useCRMStore(useShallow((s) => ({ currentUser: s.currentUser, notifications: s.notifications, setNotifications: s.setNotifications })));
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n: any) => !n.isRead);

  const fetchNotifications = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await apiGet(`/api/notifications?userId=${currentUser.id}&pageSize=20`);
      const data = await handleApiResponse(res);
      if (data.data) setNotifications(data.data);
      else if (Array.isArray(data)) setNotifications(data);
    } catch (err) {
      log.error('Notifications fetch error', err);
      // 401 already triggers logout + back to login screen — adding a generic
      // "fetch failed" toast on top only confuses the user (M8 FIX)
      if (isSessionExpiredError(err)) return;
      crmToast.error(err instanceof Error && err.message ? err.message : crmMessages.fetchFailed);
    }
  }, [currentUser, setNotifications]);

  const markAllRead = async () => {
    if (!currentUser) return;
    try {
      await handleApiResponse(await apiPut('/api/notifications', { userId: currentUser.id }));
      setNotifications((ns: any) => ns.map((n: any) => ({ ...n, isRead: true })));
    } catch (err) { log.error('Notifications markAllRead error', err); crmToast.error('خطا در علامت‌گذاری اعلان‌ها'); }
  };

  const markOneRead = async (id: string) => {
    try {
      await handleApiResponse(await apiPut('/api/notifications', { ids: [id] }));
      setNotifications((ns: any) => ns.map((n: any) => n.id === id ? { ...n, isRead: true } : n));
    } catch (err) { log.error('Notifications markOneRead error', err); crmToast.error('خطا در علامت‌گذاری اعلان'); }
  };

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
          <Button variant="ghost" size="icon" className="relative hover:bg-crm-primary/5 rounded-lg">
            <Bell className="w-5 h-5 text-muted-foreground" />
            {unread.length > 0 && (
              <motion.span
                className="absolute -top-1 -right-1 h-4 w-4 p-0 text-[10px] font-bold bg-crm-danger text-crm-text flex items-center justify-center rounded-full"
                animate={{ scale: [1, 1.12, 1] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              >
                {unread.length > 9 ? '9+' : toPersianDigits(unread.length)}
              </motion.span>
            )}
          </Button>
        </motion.div>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 bg-popover border-border rounded-lg shadow-xl" align="start" side="bottom">
        <div className="p-3 border-b border-border/50 flex items-center justify-between">
          <h3 className="font-bold text-sm crm-text-primary">اعلان‌ها</h3>
          {unread.length > 0 && (
            <Button variant="ghost" size="sm" onClick={markAllRead} className="text-xs text-crm-primary hover:bg-crm-primary/5">خواندن همه</Button>
          )}
        </div>
        <div className="crm-scroll-notif">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground/60 text-sm">اعلان جدیدی وجود ندارد</div>
          ) : notifications.slice(0, 15).map((n: any) => (
            <div key={n.id} className={`p-3 border-b border-border/30 cursor-pointer transition-colors ${ n.isRead ? 'hover:bg-muted' : 'bg-primary/5 hover:bg-primary/10' }`}
              onClick={() => { if (!n.isRead) markOneRead((n.id as string)); }}>
              <p className="text-sm font-medium">{n.title}</p>
              <p className="text-xs text-muted-foreground/70 mt-1">{n.message}</p>
              {!n.isRead && <Badge className="crm-badge-active text-[10px] mt-1.5">خوانده‌نشده</Badge>}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ==================== SIDEBAR ====================
function SidebarContent() {
  const { activeTab, setActiveTab, currentUser, setSidebarOpen, notifications } = useCRMStore(useShallow((s) => ({ activeTab: s.activeTab, setActiveTab: s.setActiveTab, currentUser: s.currentUser, setSidebarOpen: s.setSidebarOpen, notifications: s.notifications })));
  const isMobile = useIsMobile();
  const unreadCount = notifications.filter((n: any) => !n.isRead).length;
  
  // Group menu items
  const groupedItems: Record<string, typeof MENU_ITEMS> = {};
  MENU_ITEMS.forEach(item => {
    if (!groupedItems[item.group]) groupedItems[item.group] = [];
    groupedItems[item.group].push(item);
  });

  // Badge counts for sidebar items
  const badgeCounts: Record<string, number> = {
    'followups': unreadCount > 0 ? unreadCount : 0,
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Logo area - animated */}
      <motion.div
        className="p-4 border-b border-border/50"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-crm-primary/25 to-crm-accent/15 flex items-center justify-center shadow-[0_2px_8px_rgba(59,130,246,0.15)]">
              <Hexagon className="w-5 h-5 text-crm-primary" />
          </div>
          <div>
            <h2 className="font-bold text-sm crm-text-primary tracking-wide">
              مدیریت املاک
            </h2>
            <p className="text-[10px] text-muted-foreground/70 mt-0.5 tracking-wider">CRM هوشمند | v2.0</p>
          </div>
        </div>
        <motion.div
          className="mt-3 h-[2px] rounded-full"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          style={{ background: 'linear-gradient(90deg, oklch(0.52 0.16 195), oklch(0.55 0.20 330), oklch(0.52 0.16 195))', originX: 0 }}
        />
      </motion.div>

      {/* Navigation with groups */}
      <div className="flex-1 min-h-0 px-2.5 py-3 crm-scroll-sidebar">
        <nav className="space-y-3">
          {Object.entries(groupedItems).map(([groupKey, items], groupIdx) => (
            <motion.div
              key={groupKey}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 + groupIdx * 0.08 }}
            >
              <p className="text-[10px] font-semibold text-muted-foreground/60 mb-1 px-3 tracking-widest uppercase">
                {MENU_GROUPS[groupKey]}
              </p>
              <div className="space-y-0.5">
                {items.map((item, itemIdx) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const badge = badgeCounts[item.id];
                  return (
                    <motion.button
                      key={item.id}
                      onClick={() => { setActiveTab(item.id); if (isMobile) setSidebarOpen(false); }}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + groupIdx * 0.08 + itemIdx * 0.03, duration: 0.25 }}
                      whileHover={{ x: -3, transition: { duration: 0.12 } }}
                      whileTap={{ scale: 0.97 }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-all relative group ${isActive ? 'crm-sidebar-item-active font-semibold' : 'text-muted-foreground hover:text-crm-primary hover:bg-crm-primary/5'}`}
                    >
                      {isActive && (
                        <motion.div
                          className="absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-l-full bg-crm-primary"
                          layoutId="sidebar-indicator"
                          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                        />
                      )}
                      <Icon className={`w-[17px] h-[17px] shrink-0 transition-colors ${isActive ? 'text-crm-primary' : 'group-hover:text-crm-primary/70'}`} />
                      <span className="leading-none flex-1 text-right">{item.label}</span>
                      {badge && badge > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 text-[10px] font-bold bg-crm-danger text-white rounded-full flex items-center justify-center shrink-0">
                          {badge > 99 ? '99+' : toPersianDigits(badge)}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          ))}
        </nav>
      </div>

      {/* User info - enhanced */}
      {currentUser && (
        <motion.div
          className="p-3 border-t border-border/50 bg-card/50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-crm-primary/25 to-crm-accent/15 flex items-center justify-center text-xs font-bold text-crm-primary shrink-0 shadow-[0_2px_6px_rgba(59,130,246,0.1)]">
              {currentUser.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate leading-tight">{currentUser.name}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-crm-success shrink-0" />
                <p className="text-[10px] text-muted-foreground/60">{USER_ROLE_MAP[currentUser.role]}</p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

// ==================== HEADER ====================
function Header() {
  const { currentUser, searchQuery, setSearchQuery, sidebarOpen, setSidebarOpen, logout, activeTab, theme, toggleTheme, notifications, setActiveDialog, setActiveTab } = useCRMStore(useShallow((s) => ({ currentUser: s.currentUser, searchQuery: s.searchQuery, setSearchQuery: s.setSearchQuery, sidebarOpen: s.sidebarOpen, setSidebarOpen: s.setSidebarOpen, logout: s.logout, activeTab: s.activeTab, theme: s.theme, toggleTheme: s.toggleTheme, notifications: s.notifications, setActiveDialog: s.setActiveDialog, setActiveTab: s.setActiveTab })));
  const currentLabel = MENU_ITEMS.find(m => m.id === activeTab)?.label || 'داشبورد';
  const unread = notifications.filter((n: any) => !n.isRead);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  return (
    <motion.header
      className="h-14 border-b border-border/50 bg-card/80 flex items-center px-3 md:px-4 gap-2 md:gap-3 shrink-0 backdrop-blur-sm"
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Mobile menu button */}
      <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(!sidebarOpen)}>
        <Menu className="w-5 h-5 text-muted-foreground" />
      </Button>

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm shrink-0">
        <Home className="w-3.5 h-3.5 text-crm-primary/70 hidden sm:block" />
        <AnimatePresence mode="wait">
          <motion.span
            key={activeTab}
            className="crm-text-primary font-medium"
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.2 }}
          >
            {currentLabel}
          </motion.span>
        </AnimatePresence>
      </div>

      <Separator orientation="vertical" className="hidden md:block h-6 bg-border/50" />

      {/* Smart search — desktop inline, mobile expandable */}
      <div className="flex-1 max-w-lg mx-2 hidden md:block">
        <SmartSearch />
      </div>

      {/* Desktop: full header items */}
      <div className="hidden md:flex items-center gap-2">
        <QuickAddDropdown />
        <NotificationsPopover />
        <ThemeToggle />
      </div>

      {currentUser && (
        <div className="hidden md:flex items-center gap-2.5">
          <motion.span
            className="text-sm font-medium whitespace-nowrap"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {currentUser.name}
          </motion.span>
          <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
            <Button variant="ghost" size="icon" onClick={logout} title="خروج">
              <LogOut className="w-4 h-4 text-muted-foreground/70" />
            </Button>
          </motion.div>
        </div>
      )}

      {/* ── MOBILE: compact action icons ── */}
      <div className="flex md:hidden items-center gap-1 ms-auto">
        {/* Mobile search toggle */}
        <Button variant="ghost" size="icon" className="hover:bg-crm-primary/5 rounded-lg" onClick={() => setMobileSearchOpen(!mobileSearchOpen)}>
          <Search className="w-4.5 h-4.5 text-muted-foreground" />
        </Button>

        {/* Mobile notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative hover:bg-crm-primary/5 rounded-lg">
              <Bell className="w-4.5 h-4.5 text-muted-foreground" />
              {unread.length > 0 && (
                <span className="absolute -top-1 -right-1 h-3.5 w-3.5 p-0 text-[9px] font-bold bg-crm-danger text-crm-text flex items-center justify-center rounded-full">
                  {unread.length > 9 ? '9+' : toPersianDigits(unread.length)}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 bg-popover border-border rounded-lg shadow-xl">
            <div className="p-3 border-b border-border/50 flex items-center justify-between">
              <span className="font-bold text-sm">اعلان‌ها</span>
            </div>
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground/60 text-sm">اعلان جدیدی نیست</div>
            ) : notifications.slice(0, 10).map((n: any) => (
              <DropdownMenuItem key={n.id} className="text-sm px-3 py-2">
                {(n.message as string)?.substring(0, 60)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Mobile quick-add */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <motion.div whileTap={{ scale: 0.9 }}>
              <Button size="icon" className="crm-btn-primary rounded-lg h-8 w-8">
                <Plus className="w-4 h-4" />
              </Button>
            </motion.div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 bg-popover border-border rounded-lg shadow-xl">
            <DropdownMenuItem onClick={() => { setActiveTab('rental-properties'); setActiveDialog('add-rental'); }} className="text-sm px-3 py-2">
              <Home className="w-4 h-4 ms-2 text-crm-primary/70" /> ملک اجاره
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setActiveTab('sale-properties'); setActiveDialog('add-sale'); }} className="text-sm px-3 py-2">
              <Building2 className="w-4 h-4 ms-2 text-crm-primary/70" /> ملک فروش
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setActiveTab('customers'); setActiveDialog('add-customer'); }} className="text-sm px-3 py-2">
              <Users className="w-4 h-4 ms-2 text-crm-primary/70" /> مشتری
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setActiveTab('requirements'); setActiveDialog('add-requirement'); }} className="text-sm px-3 py-2">
              <ClipboardList className="w-4 h-4 ms-2 text-crm-primary/70" /> درخواست
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setActiveTab('contracts'); setActiveDialog('add-contract'); }} className="text-sm px-3 py-2">
              <FileText className="w-4 h-4 ms-2 text-crm-primary/70" /> قرارداد
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Mobile user menu */}
        {currentUser && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="hover:bg-crm-primary/5 rounded-lg">
                <div className="w-6 h-6 rounded bg-gradient-to-br from-crm-primary/20 to-crm-accent/10 flex items-center justify-center text-[10px] font-bold text-crm-primary">
                  {currentUser.name.charAt(0)}
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-popover border-border rounded-lg shadow-xl">
              <div className="p-3 border-b border-border/50">
                <p className="text-sm font-medium">{currentUser.name}</p>
                <p className="text-xs text-muted-foreground">{USER_ROLE_MAP[currentUser.role]}</p>
              </div>
              <DropdownMenuItem onClick={() => { toggleTheme(); }} className="text-sm px-3 py-2">
                <Zap className="w-4 h-4 ms-2" /> تغییر تم
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-sm px-3 py-2 text-red-500">
                <LogOut className="w-4 h-4 ms-2" /> خروج
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* ── MOBILE: expanded search overlay ── */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.div
            className="md:hidden absolute inset-x-0 top-0 h-14 bg-card/95 backdrop-blur-sm border-b border-border/50 flex items-center px-3 gap-2 z-10"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex-1">
              <SmartSearch />
            </div>
            <Button variant="ghost" size="icon" onClick={() => setMobileSearchOpen(false)}>
              <X className="w-4.5 h-4.5 text-muted-foreground" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

// ==================== MOBILE SIDEBAR OVERLAY ====================
function MobileSidebarOverlay({ onClose }: { onClose: () => void }) {
  const sidebarRef = useRef<HTMLDivElement>(null);

  // Focus trap: focus first button when sidebar opens
  useEffect(() => {
    const firstBtn = sidebarRef.current?.querySelector('button');
    if (firstBtn) firstBtn.focus();
  }, []);

  // Escape key handler
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  // Focus trap: keep focus inside sidebar
  const handleTrapFocus = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>('button, [tabindex]:not([tabindex="-1"])');
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <motion.div
      className="md:hidden fixed inset-0 z-50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      role="dialog"
      aria-modal="true"
      aria-label="منوی موبایل"
    >
      <motion.div
        className="absolute inset-0 crm-sidebar-overlay"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        aria-hidden="true"
      />
      <motion.aside
        ref={sidebarRef}
        className="absolute right-0 top-0 bottom-0 w-64 shadow-2xl"
        initial={{ x: 256 }}
        animate={{ x: 0 }}
        exit={{ x: 256 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        onKeyDown={handleTrapFocus}
        aria-label="منوی اصلی"
      >
        <SidebarContent />
      </motion.aside>
    </motion.div>
  );
}

// ==================== CHANGE PASSWORD DIALOG (Phase 11) ====================
function ChangePasswordDialog() {
  const { currentUser, setCurrentUser } = useCRMStore(useShallow((s) => ({ currentUser: s.currentUser, setCurrentUser: s.setCurrentUser })));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!currentUser?.mustChangePassword) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword !== confirmPassword) {
      setError('رمز عبور جدید و تکرار آن مطابقت ندارند');
      return;
    }

    if (newPassword.length < 8) {
      setError('رمز عبور جدید باید حداقل ۸ کاراکتر باشد');
      return;
    }

    const hasUpper = /[A-Z]/.test(newPassword);
    const hasLower = /[a-z]/.test(newPassword);
    const hasDigit = /[0-9]/.test(newPassword);

    if (!hasUpper || !hasLower || !hasDigit) {
      setError('رمز عبور باید شامل حروف بزرگ، حروف کوچک و اعداد باشد');
      return;
    }

    setLoading(true);
    try {
      const res = await apiPost('/api/auth/change-password', { currentPassword, newPassword });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'خطا در تغییر رمز عبور');
        return;
      }
      // Update user in store — mustChangePassword is now false
      setCurrentUser({ ...currentUser, mustChangePassword: false });
      crmToast.success('رمز عبور با موفقیت تغییر کرد');
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center crm-login-bg" dir="rtl">
      <motion.div
        className="w-full max-w-md crm-login-card rounded-xl p-8"
        initial={{ opacity: 0, y: 30, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, type: 'spring', stiffness: 200, damping: 20 }}
      >
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-amber-500/10 flex items-center justify-center">
            <Shield className="w-7 h-7 text-amber-500" />
          </div>
          <h2 className="text-xl font-bold crm-text-primary">تغییر رمز عبور</h2>
          <p className="text-sm text-muted-foreground mt-2">
            برای امنیت حساب کاربری، لطفاً رمز عبور خود را تغییر دهید
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-primary/80 mb-1.5">رمز عبور فعلی</label>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              dir="ltr"
              className="crm-input rounded-lg text-left"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-primary/80 mb-1.5">رمز عبور جدید</label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              dir="ltr"
              className="crm-input rounded-lg text-left"
              required
            />
            <p className="text-[10px] text-muted-foreground/60 mt-1">
              حداقل ۸ کاراکتر شامل حروف بزرگ، کوچک و عدد
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-primary/80 mb-1.5">تکرار رمز عبور جدید</label>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              dir="ltr"
              className="crm-input rounded-lg text-left"
              required
            />
          </div>

          {error && (
            <div className="text-sm text-red-500 bg-red-500/10 p-3 rounded-lg">
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="w-full crm-btn-primary rounded-lg h-11 font-semibold text-sm"
            disabled={loading}
          >
            {loading && <Loader2 className="animate-spin ms-2" />}
            تغییر رمز عبور
          </Button>
        </form>
      </motion.div>
    </div>
  );
}

// ==================== MAIN CRM APP ====================
export function CRMApp() {
  const { currentUser, activeTab, sidebarOpen, setSidebarOpen, activeDialog, setActiveDialog, _hydrated } = useCRMStore(useShallow((s) => ({ currentUser: s.currentUser, activeTab: s.activeTab, sidebarOpen: s.sidebarOpen, setSidebarOpen: s.setSidebarOpen, activeDialog: s.activeDialog, setActiveDialog: s.setActiveDialog, _hydrated: s._hydrated })));

  // Rehydrate from localStorage after client mount — prevents hydration mismatch
  // Use useCRMStore.getState().rehydrate inside useEffect to avoid stale closure issues
  useEffect(() => {
    try {
      useCRMStore.getState().rehydrate();
    } catch (err) {
      log.error('Rehydration error', err);
      // Ensure _hydrated is set even on error so the app doesn't hang
      try { useCRMStore.setState({ _hydrated: true }); } catch {}
    }
  }, []);

  // Wait until rehydration completes before rendering auth-dependent UI
  // This ensures server and client produce identical HTML on first render
  if (!_hydrated) return <DashboardSkeleton />;

  if (!currentUser) return <LoginForm />;

  // Phase 11: Force password change on first login
  if (currentUser.mustChangePassword) return <ChangePasswordDialog />;

  return (
    <motion.div
      className="crm-main-layout"
      dir="rtl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >

      {/* Sidebar - desktop */}
      <aside className="hidden md:flex w-64 border-inline-end border-border/50 shrink-0 flex-col min-h-0" aria-label="منوی اصلی">
        <SidebarContent />
      </aside>

      {/* Sidebar - mobile overlay with slide animation + focus trap */}
      <AnimatePresence>
        {sidebarOpen && (
          <MobileSidebarOverlay onClose={() => setSidebarOpen(false)} />
        )}
      </AnimatePresence>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 relative z-[1]">
        <Header />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-7 crm-page-content">
          <CRMErrorBoundary module={MENU_ITEMS.find(m => m.id === activeTab)?.label || 'داشبورد'}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                data-section={activeTab}
                initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }}
                animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                style={{ willChange: 'opacity, transform, filter' }}
              >

                {renderContent((activeTab as string))}
              </motion.div>
            </AnimatePresence>
          </CRMErrorBoundary>
        </main>
      </div>

      {/* Global Form Dialogs — lazy-loaded forms with Suspense */}
      <Dialog open={activeDialog === 'add-rental'} onOpenChange={(o) => !o && setActiveDialog(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto crm-dialog" >
          <DialogHeader><DialogTitle className="crm-dialog-title">ثبت ملک اجاره جدید</DialogTitle></DialogHeader>
          <Suspense fallback={<LazyFallback />}><RentalPropertyForm onClose={() => setActiveDialog(null)} /></Suspense>
        </DialogContent>
      </Dialog>
      {/* NOTE: add-sale / add-customer / add-requirement / add-contract are rendered
          by their modules (sale-properties, customers, requirements, contracts) so the
          list refreshes after creation. Only dialogs without a module-local twin live here. */}
      <Dialog open={activeDialog === 'add-contact'} onOpenChange={(o) => !o && setActiveDialog(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-lg max-h-[90vh] overflow-y-auto crm-dialog">
          <DialogHeader><DialogTitle className="crm-dialog-title">ثبت تماس جدید</DialogTitle></DialogHeader>
          <Suspense fallback={<LazyFallback />}><ContactLogForm onClose={() => setActiveDialog(null)} /></Suspense>
        </DialogContent>
      </Dialog>
      <Dialog open={activeDialog === 'add-followup'} onOpenChange={(o) => !o && setActiveDialog(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-lg max-h-[90vh] overflow-y-auto crm-dialog">
          <DialogHeader><DialogTitle className="crm-dialog-title">ثبت پیگیری</DialogTitle></DialogHeader>
          <Suspense fallback={<LazyFallback />}><FollowupForm onClose={() => setActiveDialog(null)} /></Suspense>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
