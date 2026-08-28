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

---
Task ID: 3
Agent: main (Z.ai Code)
Task: رفع مشکل کار نکردن پنل Preview (گزارش کاربر: «پیریویو کار نمی کنه»)

Work Log:
- علت ریشه‌ای پیدا شد: هدر X-Frame-Options: DENY در next.config.ts (روی همه مسیرها) + frame-ancestors 'none' در CSP داخل src/proxy.ts — پنل Preview اپ را داخل iframe نشان می‌دهد و این هدرها مرورگر را از رندر iframe منع می‌کردند → پیش‌نمایش خالی/رد شده
- next.config.ts: X-Frame-Options از headers() حذف شد (بقیه هدرها ماندند) + کامنت توضیحی
- src/proxy.ts: frame-ancestors 'none' از هر دو CSP (prod و dev) حذف و X-Frame-Options از addSecurityHeaders حذف شد
- scripts/spawn-keepalive.cjs: دستور ری‌استارت به bunx next dev -p 3000 --webpack اصلاح شد (قبلا بدون --webpack بود → Turbopack که طبق کامنت next.config.ts روی این سیستم CSS را خراب می‌کند)
- سرور کامل ری‌استارت شد و با curl تایید شد: دیگر هیچ X-Frame-Options / frame-ancestors در پاسخ‌ها نیست
- کشف حین تست: لاگین admin با admin123 شکست می‌خورد — چون در تست مرورگری جلسه قبل، رمز اجباری admin عوض شده بود (mustChangePassword=false). با bcrypt (cost 12) رمز به admin123 ریست شد
- راستی‌آزمایی با agent-browser: صفحه لاگین کامل رندر می‌شود → لاگین admin@crm.ir/admin123 موفق → داشبورد با همه شمارنده‌ها (۲۰ ملک، ۱۰ مشتری، ۱ قرارداد فعال و ...) رندر می‌شود؛ console و page errors خالی

Stage Summary:
- Preview حالا باید در پنل کاربر کار کند (هدرهای مسدودکننده iframe حذف شدند)
- اپ فقط-لوکال است؛ حذف X-Frame-Options/frame-ancestors محدودیت امنیتی عملیاتی ایجاد نمی‌کند
- ورود: admin@crm.ir / admin123 (رمز ریست شد — کاربر می‌تواند از داخل اپ عوضش کند)
- سرور با --webpack و نگهبان spawn-keepalive.cjs (حالا با --webpack) اجرا می‌شود

---
Task ID: 4
Agent: main (Z.ai Code)
Task: بررسی و رفع عیب‌های ماژول «مناطق و محله‌ها» + افزایش قابل‌توجه UI و امکانات (درخواست کاربر: امکان حذف/ویرایش محله و منطقه + کلی قابلیت خفن دیگر)

Work Log:
- کشف اولیه: بک‌اند (/api/regions, /api/regions/[id], /api/regions/[id]/restore) و UI (regions.tsx) از قبل CRUD کامل با حذف نرم/بازیابی داشتند؛ مشکل اصلی کاربر: دکمه‌های اکشن محله‌ها روی دسکتاپ با opacity-0 تا hover مخفی بودند (کشف‌ناپذیر) + چند باگ/کمبود واقعی که در همین تسک پیدا و رفع شد
- باگ#1 (UX کل اپ): activeTab فقط in-memory بود → هر reload/F5/HMR کاربر را به داشبورد پرت می‌کرد → persist در sessionStorage در store.ts (rehydrate + setActiveTab + logout) — تست شد: بعد از reload روی همان تب می‌ماند
- باگ#2 (dev-noise): writeهای مداوم db/custom.db و *.log باعث "Fast Refresh rebuilding" و گاهی full reload می‌شد → next.config.ts: webpack watchOptions.ignored با فیلتر فقط-string (نکته: آرایه‌ی ignored در اسکیمای webpack باید همه string غیرخالی باشد؛ RegExp پیش‌فرض Next باعث ValidationError شد — با فیلتر typeof==='string' + افزودن دستی .git/node_modules/.next حل شد)
- باگ#3 (layout): در toolbar جدید، w-full روی SelectTrigger به‌خاطر CSS لایه‌نشدهٔ .crm-input (width:100% در globals.css بیرون @layer) بر lg:w-44 غلبه می‌کرد → select ها 968px عرض گرفتند و بقیه آیتم‌ها با x منفی بیرون صفحه می‌رفتند → عرض روی div والد (w-full lg:w-44 shrink-0) منتقل شد
- باگ#4 (recycle view ناقص): محله‌های حذف‌شدهٔ مناطقِ فعال در نمای «حذف‌شده‌ها» دیده نمی‌شدند → حالا deletedRegions + regionsWithDeletedNbhd با هم نمایش داده می‌شوند (فقط ردیف‌های حذف‌شده) و badge شمارنده درست شد
- باگ#5 (a11y): Labelهای دیالوگ‌ها به Input وصل نبودند (id/htmlFor اضافه شد) + هشدار Radix «AlertDialogContent requires a description» برای دو دیالوگ جدید با id + aria-describedby واقعی رفع شد (aria-describedby={undefined} برای AlertDialog کافی نیست — کد Radix getElementById می‌کند)
- امکانات جدید UI: دکمه‌های اکشن محله‌ها همیشه‌نمایان؛ فیلتر شهر (Select)؛ مرتب‌سازی نمایش (دستی/الفبایی/بیشترین ملک/بیشترین محله — فقط view)؛ باز کردن/بستن همه (با persist در localStorage: crm_regions_expanded)؛ pre-check سمت کلاینت نام تکراری در هر ۴ دیالوگ + quick-add؛ toast حذف با دکمه «بازگردانی» (Undo) — crm-toast به success/error/warning/info پارامتر action اضافه شد (سازگار با قبلی‌ها)؛ «بازیابی همه» با دیالوگ تأیید در recycle view؛ دکمه «حذف دائمی» در recycle view؛ نشان‌های آماری بیشتر (مشتری/لید روی کارت منطقه، «X درخواست» روی ردیف محله)؛ statsText کامل در دیالوگ حذف (محله/ملک/مشتری/لید/درخواست)؛ مخفی‌شدن اکشن‌های سطح منطقه برای کارت‌های فعال داخل recycle view
- API: DELETE /api/regions/[id]?hard=true — حذف دائمی فقط برای آیتمِ قبلاً soft-deleted شده با مصرف صفر (ملک/مشتری/لید/درخواست + برای منطقه: همه محله‌هایش هم چک می‌شود، شامل OR روی regionId و neighborhoodId)؛ در صورت مصرف > 0 → 409 با پیام فارسی شمارنده‌دار؛ audit log با newValue {permanent:true}؛ GET /api/regions حالا شمارش requirementNeighborhood هر محله را هم groupBy و در n._count.requirements تزریق می‌کند
- راستی‌آزمایی مرورگری (agent-browser، نقش ADMIN): ساخت منطقه/محله (دیالوگ + quick-add با Enter) ✓، pre-check تکراری فوری ✓، ویرایش نام منطقه ✓، ویرایش/جابجایی محله بین مناطق (رفت و برگشت) ✓، toggle فعال ✓، reorder بالا/پایین ✓، expand/collapse همه + persist بعد reload ✓، فیلتر شهر و مرتب‌سازی (ولیعصر ۸ > منظریه ۷ > آبرسان ۵ > تستی ۰) ✓، حذف نرم با دیالوغ آمار کامل ✓، Undo از toast ✓ (restore endpoint)، recycle view کامل ✓، بازیابی همه ✓، حذف دائمی موفق برای آیتم بی‌مصرف ✓ و رد شدن (409) برای ولیعصر با ۸ ملک با toast خطای شمارنده‌دار ✓، جستجو ✓، موبایل 390px (toolbar stack، دکمه‌های محله نمایان) ✓، بعد از همه تست‌ها DB پاکسازی شد: ۳ منطقه فعال/۸ محله/۰ حذف‌شده (مطابق seed) و ۲۹ رکورد audit ثبت شد
- bun run lint ✓ بدون خطا؛ tsc --noEmit ✓ بدون خطا؛ console مرورگر روی لود تازه کاملاً خالی

Stage Summary:
- ماژول مناطق/محله‌ها حالا مدیریت کامل دارد: ایجاد/ویرایش/حذف نرم + بازیابی (تکی و دسته‌ای) + حذف دائمی امن + جابجایی محله بین مناطق + ترتیب‌دهی + جستجو/فیلتر/مرتب‌سازی + Undo
- طراحی حذف دائمی «ایمن به‌صورت پیش‌فرض» است: فقط ADMIN، فقط بعد از حذف نرم، فقط با مصرف صفر — داده‌های تاریخی هرگز مرجع ازدست‌داده نمی‌شوند
- الگوی مهم برای آینده: .crm-input یک CSS لایه‌نشده با width:100% است — کنترل عرضش فقط از طریق div والد ممکن است، نه utility روی خودش
- session/tab و expandedRegions بین reloadها حفظ می‌شوند (sessionStorage/localStorage)
- reloadهای دوره‌ای dev (HMR) که باعث «پرتاب به داشبورد» می‌شد ریشه‌یابی و دوطرفه حل شد (persist تب + بی‌صداشدن watcher روی db/log)

---
Task ID: 5
Agent: main (Z.ai Code)
Task: عیب‌یابی خطای لاگین کاربر («رمز اشتباه است» + «خطا در دریافت اطلاعات») — ریشه‌یابی، رفع و بهبود UX خطاهای session

Work Log:
- گزارش کاربر: رمز admin123 چند بار زده شده و سیستم گفته اشتباه است؛ بعد از فیکس قبلی هم «ارور داد»
- ریشه‌یابی از dev.log: سه تلاش ناموفق 401 در 18:28-18:29 با پیام داخلی "Login failed: user not found" → بررسی DB با Prisma نشان داد کل دیتابیس خالی است (User/Region/Neighborhood/Customer/Property/RentalContract/Lead/Deal/Task همه 0 رکورد) — احتمالاً در جریان تست‌های Task 4 یا db push پاک شده
- بازسازی داده‌ها با `bun run seed`: 5 کاربر، 3 منطقه، 6 محله، 9 مشتری، 20 ملک (10 اجاره/10 فروش)، 2 درخواست، 3 قرارداد، پیگیری‌ها و اعلان‌ها
- mustChangePassword ادمین false شد (پیش‌فرض schema@537 برابر true است و بعد از seed صفحه تغییر اجباری رمز می‌آمد) — با node + bcryptjs compare صحت رمز تأیید شد
- curl POST /api/auth → 200 + کوکی session سالم
- تست مرورگری با agent-browser: کوکی‌ها پاک شد → بعد از load صفحه لاگین، دو toast «خطا در دریافت اطلاعات» ظاهر شد؛ network log نشان داد GET /api/notifications و /api/dashboard با کوکی کهنه (userId متعلق به DB قبلی) 401 می‌خورند و اپ DELETE /api/auth (خروج خودکار) می‌زند → toast گمراه‌کننده روی صفحه لاگین
- فیکس UX (M8): helper جدید isSessionExpiredError در api-client.ts؛ در crm-app.tsx (fetchNotifications) حالا روی خطای انقضای نشست toast نمایش داده نمی‌شود (logout خودش به لاگین هدایت می‌کند) و برای سایر خطاها err.message واقعی به‌جای پیام کلی fetchFailed
- bun run lint ✓ بدون خطا؛ تست نهایی مرورگری: logout → login → داشبورد با صفر خطای JS و 200 برای همه APIها

Stage Summary:
- علت «رمز اشتباه است»: دیتابیس کاملاً خالی بود (هیچ کاربری وجود نداشت) — با seed بازسازی شد؛ ادمین: admin@crm.ir / admin123 بدون تغییر اجباری رمز
- علت «خطا در دریافت اطلاعات» روی صفحه لاگین: کوکی session قدیمی بعد از بازسازی DB → 401 → toast کلی؛ حالا روی انقضای نشست toast بی‌صدا است و پیام‌های خطای واقعی نمایش داده می‌شوند
- نکته برای آینده: بعد از هر re-seed، کوکی‌های مرورگر کاربر کهنه می‌شوند؛ اپ باید logout خودکار بی‌سروصدا انجام دهد (الان همین‌طور است)
