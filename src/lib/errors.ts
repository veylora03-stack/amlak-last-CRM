// ── Phase 6: Centralized error dictionary ──
// Standardized Persian error messages for consistent API responses.
// Routes should use these constants instead of hardcoding strings.

export const ERRORS = {
  // ── Auth errors (401) ──
  AUTH_REQUIRED: 'لطفاً ابتدا وارد سیستم شوید',
  AUTH_SESSION_EXPIRED: 'نشست شما منقضی شده است. لطفاً مجدداً وارد سیستم شوید',
  AUTH_INVALID_CREDENTIALS: 'اطلاعات ورود اشتباه است',
  AUTH_ACCOUNT_INACTIVE: 'این حساب کاربری غیرفعال شده است',
  AUTH_RATE_LIMITED: 'تعداد درخواست‌های ورود بیش از حد مجاز است. لطفاً ۱۵ دقیقه دیگر تلاش کنید',

  // ── Permission errors (403) ──
  PERMISSION_DENIED: 'شما دسترسی لازم برای این عملیات را ندارید',

  // ── Validation errors (400) ──
  VALIDATION_INVALID_JSON: 'بدیل JSON نامعتبر — ساختار JSON صحیح نیست',
  VALIDATION_MISSING_FIELDS: 'فیلدهای الزامی تکمیل نشده',
  VALIDATION_INVALID_ENUM: (field: string, allowed: string) =>
    `مقدار ${field} نامعتبر است. مقادیر مجاز: ${allowed}`,
  VALIDATION_PHONE_INVALID: (field: string) =>
    `${field} نامعتبر است — شماره موبایل: ۰۹XXXXXXXXX یا تلفن ثابت: ۰XXXXXXXXX`,
  VALIDATION_PHONE_TOO_LONG: (field: string, max: number) =>
    `${field} بیش از حد طولانی است (حداکثر ${max} رقم)`,
  VALIDATION_STRING_TOO_LONG: (field: string, max: number) =>
    `${field} بیش از حد طولانی است (حداکثر ${max} کاراکتر)`,
  VALIDATION_RANGE_INVALID: (field: string, min: number, max: number) =>
    `${field} باید بین ${min} و ${max} باشد`,
  VALIDATION_MIN_MAX_INVALID: (minField: string, maxField: string) =>
    `${minField} باید کمتر از ${maxField} باشد`,
  VALIDATION_DUPLICATE: (entity: string) =>
    `${entity} قبلا ثبت شده`,
  VALIDATION_DUPLICATE_IN_CONTEXT: (entity: string, context: string) =>
    `${entity} با این نام در ${context} قبلا ثبت شده`,
  VALIDATION_INVALID_TYPE: (field: string, allowed: string) =>
    `${field} باید ${allowed} باشد`,
  VALIDATION_EMPTY_NAME: (entity: string) =>
    `نام ${entity} الزامی است`,
  VALIDATION_REQUIRED_ID: (entity: string) =>
    `شناسه ${entity} الزامی است`,
  VALIDATION_SETTINGS_INVALID: 'فرمت تنظیمات نامعتبر',
  VALIDATION_SETTINGS_INVALID_KEYS: (keys: string) =>
    `کلیدهای نامعتبر: ${keys}`,
  VALIDATION_SETTINGS_EMPTY: 'هیچ تنظیماتی برای به‌روزرسانی مشخص نشده',

  // ── Not found errors (404) ──
  NOT_FOUND: (entity: string) => `${entity} یافت نشد`,
  NOT_FOUND_GENERIC: 'مورد یافت نشد',

  // ── Soft-delete errors (400) ──
  ENTITY_DELETED: (entity: string) => `${entity} حذف شده و قابل استفاده نیست`,

  // ── Server errors (500) ──
  SERVER_ERROR: 'خطای سرور — لطفاً بعداً تلاش کنید',

  // ── CRUD operation errors (500) ──
  CRUD_GET_ERROR: (entity: string) => `خطا در دریافت ${entity}`,
  CRUD_CREATE_ERROR: (entity: string) => `خطا در ایجاد ${entity}`,
  CRUD_UPDATE_ERROR: (entity: string) => `خطا در به‌روزرسانی ${entity}`,
  CRUD_DELETE_ERROR: (entity: string) => `خطا در حذف ${entity}`,

  // ── Specific entity errors ──
  CUSTOMER_GET_ERROR: 'خطا در دریافت لیست مشتریان',
  CUSTOMER_CREATE_ERROR: 'خطا در ایجاد مشتری',
  CUSTOMER_UPDATE_ERROR: 'خطا در به‌روزرسانی مشتری',
  CUSTOMER_DELETE_ERROR: 'خطا در حذف مشتری',

  PROPERTY_GET_ERROR: 'خطا در دریافت لیست املاک',
  PROPERTY_CREATE_ERROR: 'خطا در ایجاد ملک',
  PROPERTY_UPDATE_ERROR: 'خطا در به‌روزرسانی ملک',
  PROPERTY_DELETE_ERROR: 'خطا در حذف ملک',

  REQUIREMENT_GET_ERROR: 'خطا در دریافت لیست نیازها',
  REQUIREMENT_CREATE_ERROR: 'خطا در ایجاد نیاز',
  REQUIREMENT_UPDATE_ERROR: 'خطا در به‌روزرسانی نیاز',
  REQUIREMENT_DELETE_ERROR: 'خطا در حذف نیاز',

  CONTRACT_GET_ERROR: 'خطا در دریافت لیست قراردادها',
  CONTRACT_CREATE_ERROR: 'خطا در ایجاد قرارداد',
  CONTRACT_UPDATE_ERROR: 'خطا در به‌روزرسانی قرارداد',
  CONTRACT_DELETE_ERROR: 'خطا در حذف قرارداد',

  FOLLOWUP_GET_ERROR: 'خطا در دریافت لیست پیگیری‌ها',
  FOLLOWUP_CREATE_ERROR: 'خطا در ایجاد پیگیری',
  FOLLOWUP_UPDATE_ERROR: 'خطا در به‌روزرسانی پیگیری',
  FOLLOWUP_DELETE_ERROR: 'خطا در حذف پیگیری',

  CONTACT_LOG_GET_ERROR: 'خطا در دریافت لیست تماس‌ها',
  CONTACT_LOG_CREATE_ERROR: 'خطا در ایجاد تماس',
  CONTACT_LOG_UPDATE_ERROR: 'خطا در به‌روزرسانی تماس',
  CONTACT_LOG_DELETE_ERROR: 'خطا در حذف تماس',

  MATCH_GET_ERROR: 'خطا در دریافت تطابق',
  MATCH_UPDATE_ERROR: 'خطا در به‌روزرسانی تطابق',

  REGION_GET_ERROR: 'خطا در دریافت لیست مناطق',
  REGION_CREATE_ERROR: 'خطا در ایجاد منطقه/محله',
  REGION_UPDATE_ERROR: 'خطا در به‌روزرسانی منطقه/محله',
  REGION_DELETE_ERROR: 'خطا در حذف منطقه/محله',
  REGION_RESTORE_ERROR: 'خطا در بازیابی منطقه/محله',

  USER_GET_ERROR: 'خطا در دریافت لیست کاربران',
  USER_CREATE_ERROR: 'خطا در ایجاد کاربر',
  USER_UPDATE_ERROR: 'خطا در به‌روزرسانی کاربر',
  USER_DELETE_ERROR: 'خطا در حذف کاربر',

  SETTINGS_GET_ERROR: 'خطا در دریافت تنظیمات',
  SETTINGS_UPDATE_ERROR: 'خطا در به‌روزرسانی تنظیمات',

  DASHBOARD_ERROR: 'خطا در دریافت داده‌های داشبورد',

  NOTIFICATION_GET_ERROR: 'خطا در دریافت اعلان‌ها',
  NOTIFICATION_UPDATE_ERROR: 'خطا در به‌روزرسانی اعلان',
  NOTIFICATION_DELETE_ERROR: 'خطا در حذف اعلان',

  SEARCH_ERROR: 'خطا در جستجو',

  AUDIT_LOG_GET_ERROR: 'خطا در دریافت لاگ فعالیت',

  STATUS_HISTORY_ERROR: 'خطا در دریافت تاریخچه وضعیت',

  EXPORT_ERROR: 'خطا در خروجی اکسل',

  // ── Email/password required ──
  AUTH_EMAIL_PASSWORD_REQUIRED: 'ایمیل و رمز عبور الزامی است',

  // ── v1.1 Lead errors ──
  LEAD_GET_ERROR: 'خطا در دریافت لیست سرنخ‌ها',
  LEAD_CREATE_ERROR: 'خطا در ایجاد سرنخ',
  LEAD_UPDATE_ERROR: 'خطا در به‌روزرسانی سرنخ',
  LEAD_DELETE_ERROR: 'خطا در حذف سرنخ',
  LEAD_CONVERT_ERROR: 'خطا در تبدیل سرنخ',
  LEAD_ALREADY_CONVERTED: 'این سرنخ قبلاً تبدیل شده',
  LEAD_DUPLICATE_PHONE: 'شماره تلفن تکراری',

  // ── v1.1 Deal errors ──
  DEAL_GET_ERROR: 'خطا در دریافت لیست معاملات',
  DEAL_CREATE_ERROR: 'خطا در ایجاد معامله',
  DEAL_UPDATE_ERROR: 'خطا در به‌روزرسانی معامله',
  DEAL_DELETE_ERROR: 'خطا در حذف معامله',
  DEAL_INVALID_STAGE: 'انتقال مرحله نامعتبر',
  DEAL_ALREADY_EXISTS: 'معامله قبلاً ایجاد شده',

  // ── v1.1 Activity errors ──
  ACTIVITY_GET_ERROR: 'خطا در دریافت لیست فعالیت‌ها',
  ACTIVITY_CREATE_ERROR: 'خطا در ایجاد فعالیت',
  ACTIVITY_UPDATE_ERROR: 'خطا در به‌روزرسانی فعالیت',
  ACTIVITY_DELETE_ERROR: 'خطا در حذف فعالیت',
  ACTIVITY_NO_TARGET: 'حداقل یک هدف (Lead/Deal/Customer/Property) الزامی است',

  // ── v1.1 Task errors ──
  TASK_GET_ERROR: 'خطا در دریافت لیست وظایف',
  TASK_CREATE_ERROR: 'خطا در ایجاد وظیفه',
  TASK_UPDATE_ERROR: 'خطا در به‌روزرسانی وظیفه',
  TASK_DELETE_ERROR: 'خطا در حذف وظیفه',
  TASK_ALREADY_DONE: 'این وظیفه قبلاً تکمیل شده',
} as const;

// ── Type for error keys ──
export type ErrorKey = keyof typeof ERRORS;
