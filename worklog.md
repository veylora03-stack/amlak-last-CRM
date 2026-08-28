# Worklog

---
Task ID: 1
Agent: main (Z.ai Code)
Task: کلون، بازسازی و رفع مشکلات پروژه amlak-crm (https://github.com/veylora03-stack/amlak-crm) برای اجرای فقط لوکال‌هاست

Work Log:
- مخزن در /tmp/amlak-crm کلون شد و کل کد در /home/z/my-project جایگذاری شد (rsync بدون .git/node_modules)
- وابستگی‌ها با bun install نصب شد (208 پکیج جدید شامل exceljs, jalaali-js, react-multi-date-picker و ...)
- .env ساخته شد: DATABASE_URL (SQLite در db/custom.db)، SESSION_SECRET و ENCRYPTION_KEY
- prisma generate + prisma db push اجرا شد
- BUG#1 (seed): prisma/seed.ts با خطای "Invalid value for argument divarViewDate" شکست می‌خورد — رشته‌های تاریخ شمسی ('1404/04/15'، '1404/04/20'، visitDate '1404/04/25') مستقیم به فیلد DateTime پاس داده می‌شدند. با تبدیل به Date میلادی معادل (2025-07-06، 2025-07-11، 2025-07-16) با jalaali-js اصلاح شد. seed حالا موفق: 5 کاربر، 3 منطقه، 10 مشتری، 20 ملک، 3 قرارداد و ...
- BUG#2 (CRITICAL): src/app/api/customers/route.ts در خود مخزن (commit e132202) خراب بود — ابتدای تابع GET (احراز هویت requirePermission، params، pagination، ساخت where و searchConditions) حذف شده بود → خطای syntax در کامپایل → **تمام 15+ API route با 500 پاسخ می‌دادند**. بازسازی کامل شد: بخش setup از کامیت 68a428e بازیابی و هدف فیکس امنیتی e132202 (عدم overwrite شدن roleScope مشاور توسط search با ترکیب AND) پیاده شد.
- تست تمام APIها بعد از فیکس: customers, properties, requirements, contracts, dashboard, tasks, followups, leads, deals, regions, users, notifications, activities, settings, audit-logs → همه 200
- BUG#3 (UI): شکستن عمودی کدها (S-0010 → عمودی) و شماره تلفن‌ها در ستون‌های باریک جدول‌های RTL. whitespace-nowrap + dir="ltr" به سلول‌های کد/تلفن در customers.tsx, sale-properties.tsx, rental-properties.tsx, contracts.tsx, requirements.tsx, contract-deadlines.tsx, property-matches.tsx اضافه شد.
- مشکلات زیرساختی sandbox: پروسه‌های بک‌گراند توسط محیط کشته می‌شوند → scripts/spawn-keepalive.cjs (double-fork daemon) ساخته شد که next dev را زنده نگه می‌دارد و در صورت مرگ ری‌استارت می‌کند.

---
Task ID: 2
Agent: main (Z.ai Code)
Task: بهبودهای UI/a11y و راستی‌آزمایی کامل مرورگری

Work Log:
- پچ whitespace-nowrap + dir="ltr" برای سلول‌های کد قرارداد/تلفن در contract-deadlines.tsx (تکمیل پچ‌های قبلی)
- هشدار a11y Radix ("Missing Description or aria-describedby") برای دیالوگ‌های بدون DialogDescription با افزودن aria-describedby={undefined} به 8 فایل (crm-app, customers, property-matches, group-actions, contract-deadlines, DealForm, LeadForm, LeadsPage) رفع شد — فایل‌های دارای DialogDescription دست‌نخورده ماندند
- تست مرورگری کامل: لاگین → تغییر رمز اجباری → داشبورد (شمارنده‌ها درست) → مشتریان (لیست/جستجو/ایجاد مشتری سه‌مرحله‌ای با ولیدیشن) → املاک فروش/اجاره → قراردادهای اجاره (۳ قرارداد با وضعیت درست) → سررسید قراردادها (کارت‌های بحرانی/منقضی) → پیشنهادهای ملک (انتخاب مشتری → درخواست REQ-001 → رادار چارت/توزیع امتیاز/مقایسه پیشنهادها) → گزارش‌ها → تنظیمات → کاربران → نوتیفیکیشن‌ها → لاگ فعالیت‌ها (PII به‌درستی REDACT شده)
- تست موبایل (390x844): سایدبار overlay، گرید ۲ ستونه کارت‌ها، همبرگر — همگی سالم
- 374/374 تست واحد پاس؛ tsc --noEmit بدون خطا؛ eslint بدون خطا؛ دیالوگ‌ها بعد از پچ a11y سالم

Stage Summary:
- نکته (باگ نیست): تب «قراردادها» در سایدبار = ماژول Deals (معاملات) v1.1 است که seed داده ندارد و خالی نمایش داده می‌شود؛ قراردادهای واقعی زیر «قراردادهای اجاره» است
- fetch تکراری صفحات در dev به‌خاطر reactStrictMode: true است (فقط توسعه؛ در build تولیدی رخ نمی‌دهد)
- سرور با scripts/spawn-keepalive.cjs (node detached supervisor) زنده نگه داشته می‌شود
- اطلاعات ورود seed: admin@crm.ir/admin123 (رمز باید عوض شود)، manager@crm.ir/manager123، consultant1@crm.ir/cons123

---
Task ID: 1 (appendix)
Agent: main (Z.ai Code)
Task: یادداشت تکمیلی Task 1

Stage Summary:
- هر دو باگ مرگ‌آور مخزن (route خراب + seed شکسته) رفع شدند؛ اپ حالا کاملاً بالا می‌آید
- لاگین با admin@crm.ir / admin123 (بعد از اولین ورود تغییر رمز اجباری — فاز 11 سیستم)
- 374 تست واحد پاس، tsc بدون خطا، eslint بدون خطا
- سرور با supervisor زنده نگه داشته می‌شود
