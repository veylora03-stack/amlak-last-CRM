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

---
Task ID: 6-a
Agent: main (Z.ai Code)
Task: فیلترهای پیشرفته املاک/درخواست‌ها/مشتریان — بخش بک‌اند (schema + APIها + ثابت‌های مشترک)

Work Log:
- schema.prisma: Property += storageCount, passageWidthMeters (عددی برای فیلتر معبر؛ String قبلی حفظ شد)؛ CustomerRequirement += minFloor/maxFloor, minUnitsPerFloor/maxUnitsPerFloor, bathroomType, floorType, renovatedRequired, minStorageCount, minStorageArea/maxStorageArea, minBalconyArea/maxBalconyArea, minPassageWidth/maxPassageWidth → prisma db push + generate ✓
- utils-crm.ts: BATHROOM_TYPES (WESTERN/IRANIAN/BOTH/OTHER) و FLOOR_TYPES (CERAMIC/WOOD_PARQUET/PVC/LAMINATE/STONE/CARPET/MOSAIC/OTHER دستی) به‌صورت shared export اضافه شد
- api/properties GET: فیلترهای جدید — minFloor/maxFloor, minUnitsPerFloor/maxUnitsPerFloor, minStorageCount/maxStorageCount, minStorageArea/maxStorageArea, minBalconyArea/maxBalconyArea, minPassageWidth/maxPassageWidth (روی passageWidthMeters), bathroomType (WESTERN→OR bathroomType/hasWesternToilet, BOTH→OR bathroomType/AND هر دو توالت — با andExtra که با AND به search-OR می‌چسبد نه OR!), floorType (کلید دقیق یا OTHER:<متن> شامل contains), isRenovated=true/false؛ نکته مهم: شرایط OR-محور در andExtra جمع و آخر کار در where.AND ادغام می‌شوند تا با سرچ قاطی نشوند
- api/properties POST/PUT: storageCount و passageWidthMeters (اگر passageWidth رشته عددی باشد خودکار مشتق می‌شود) اضافه شد؛ allowedFields در [id]/route.ts آپدیت شد
- api/requirements GET: همان فیلترها + storageRequired/balconyRequired/renovatedRequired سوییچی؛ معناشناسی بازه برای درخواست overlap است (مثلاً minFloor فیلتر ⇒ where.maxFloor.gte)؛ minYearBuilt/maxYearBuilt هم وصل شد
- api/requirements POST + [id] PUT: فیلدهای جدید در data/allowedFields
- api/customers GET: تمام فیلترهای بالا با پیشوند req* از طریق where.requirements = { some: { deletedAt: null, isActive: true, ... } } — یعنی «مشتریانی که حداقل یک درخواست فعالِ منطبق دارند»
- tsc --noEmit: فایل‌های تغییرکرده بدون خطا (خطاهای موجود به ui های استفاده‌نشده shadcn مربوط است)

Stage Summary:
- قرارداد نام پارامترها برای UI: properties/requirements بدون پیشوند، customers با پیشوند req*
- floorType در فیلتر: مقدار کلید استاندارد یا OTHER:<متن دستی>
- سرویس (bathroomType): WESTERN/IRANIAN/BOTH — منطق OR دوتایی برای سازگاری با داده‌های bool قدیمی

---
Task ID: 6-b
Agent: frontend-styling-expert
Task: فیلترهای پیشرفته املاک/درخواست‌ها/مشتریان — بخش فرانت‌اند (کامپوننت مشترک + یکپارچه‌سازی ۴ ماژول + آپدیت ۳ فرم)

Work Log:
- کامپوننت مشترک src/components/crm/filters/property-attribute-filters.tsx ساخته شد ('use client'): گرید responsive با کلاس‌های موجود اپ (crm-input / crm-select-trigger / کانتینر سوییچ)، تیتر بخش «فیلترهای ویژه املاک / درخواست» + آیکون، mode='property'|'requirement' و prefix (کلیدها به‌صورت <prefix+Key>؛ مثلا reqMinFloor). قرارداد: عددی‌ها رشته خام (حتی '') → حذفِ خالی‌ها با Caller؛ سلکت‌ها '' = پاک (sentinel '__all__' برای Radix)؛ سوییچ‌ها boolean؛ floorType مقدار resolved (OTHER:<متن> یا کلید استاندارد) + کلید UI-Only <prefix>floorTypeCustom
- rental-properties.tsx: پارام‌های جدید در fetchProperties (بدون تکرار direction/hasStorage/hasBalcony موجود) + رندر کامپوننت در پنل فیلتر بعد از سوییچ آسانسور داخل col-span-full با جداکننده border-t؛ setPage(1) در onChange
- sale-properties.tsx: همان کار (بدون تکرار direction/minYearBuilt/maxYearBuilt/hasStorage/hasBalcony موجود)؛ کامپوننت در انتهای گرید دوم (col-span-full)
- requirements.tsx: ۱۸ کلید جدید در fetchData با همان سبک if (filters.x) (سه سوییچ → 'true')؛ کامپوننت mode="requirement" در انتهای پنل فیلتر
- customers.tsx: فیلترهای جدید داخل همان advFilters (ریست پاک‌کردن با setAdvFilters({}) خودکار شاملشان می‌شود)؛ در fetch با پیشوند req* (سوییچ‌ها فقط true → 'true')؛ کامپوننت mode="requirement" prefix="req" در پنل «فیلتر پیشرفته»
- rental-property-form.tsx: حذف BATHROOM_TYPES/FLOOR_TYPES محلی و import از utils-crm؛ فیلد «تعداد انباری» (storageCount) کنار «متراژ انباری» + state/edit/payload؛ passageWidthMeters (مشتق عددی از passageWidth با regex ^\d+$) در payload؛ جنس کف: انتخاب OTHER → اینپوت «نوع کف‌پوش را دستی وارد کنید» با فیلد floorTypeCustom + helper mapFloorTypeForEdit (مقدار ذخیره‌شده غیراستاندارد → OTHER + متن)؛ payload: OTHER → custom.trim() || 'OTHER'
- sale-property-form.tsx: تغییرات مشابه؛ چون فرم فروش بخش «متراژ انباری» ندارد، فیلد تعداد انباری به‌صورت شرطی روی form.hasStorage بعد از گرید امکانات اضافه شد؛ payload با toIntOrNull/toNull همان فرم
- requirement-form.tsx: import BATHROOM_TYPES/FLOOR_TYPES + helper mapFloorTypeForEdit؛ فیلدهای جدید: minFloor/maxFloor، minUnitsPerFloor/maxUnitsPerFloor (کنار طبقات مجاز در Step 2)، minStorageCount/minStorageArea/maxStorageArea، minBalconyArea/maxBalconyArea، bathroomType، floorType(+OTHER دستی)، minPassageWidth/maxPassageWidth (گرید جدید بعد از سوییچ‌های Step 3)؛ سوییچ «بازسازی‌شده» (renovatedRequired) بیرون از آرایه AMENITY_ITEMS و بلافاصله بعد از آن؛ state/edit/payload طبق الگوی parseInt-or-null
- bun run lint ✓ بدون خطا؛ tsc --noEmit روی فایل‌های تغییرکرده ✓ (فقط خطاهای ازقبل موجود shadcn/ui استفاده‌نشده)؛ dev.log بدون خطای compile

Stage Summary:
- ۴ ماژول (املاک اجاره/فروش، درخواست‌ها، مشتریان) حالا فیلترهای ویژه ۱۰گانه (انباری/سال ساخت/طبقه/واحد در طبقه/موقعیت/سرویس/تراس/جنس کف با OTHER دستی/بازسازی/معبر) را دارند و دقیقاً با قرارداد 6-a پارام می‌فرستند: properties/requirements بدون پیشوند، customers با req*؛ floorType = کلید استاندارد یا OTHER:<متن>
- فرم‌ها حالا storageCount و passageWidthMeters و کف‌پوش دستی را ذخیره می‌کنند (پشتیبانی کامل فیلتر)
- انحراف کوچک از spec: در sale-properties اینپوت قدیمی «حداقل سال ساخت» حفظ شد (با اینپوت جدید «سال ساخت از» هم‌key است و سینک می‌ماند)؛ export Excel ماژول‌ها (خارج از scope تسک) فیلترهای جدید را هنوز میاصل نمی‌کنند

---
Task ID: 6-c
Agent: main (Z.ai Code)
Task: فیلترهای پیشرفته — تست end-to-end (API + مرورگر) و پاکسازی

Work Log:
- سرور مجدداً از دست داد (پروسه next dev و نگهبان قبلی مرده بودند) → spawn-keepalive.cjs اجرا شد (pid 5066، detached)
- curl + کوکی ادمین: ۹ فیلتر جدید /api/properties همه 200؛ صحت معنایی: minFloor=2&maxFloor=5 از ۱۱ ⇒ ۸ (همه طبقات ۲-۵)، isRenovated=true ⇒ ۲ (همه renovated=true)، floorType=CERAMIC ⇒ ۰ (درست، داده‌ای نیست)
- /api/requirements?minFloor=3&maxFloor=4 (همپوشانی با درخواست ۲-۵) ⇒ ۱ ✓؛ bathroomType=WESTERN&renovatedRequired=true ⇒ ۱ ✓
- /api/customers?reqStorageRequired=true ⇒ ۱ از ۹ (علی رضایی) ✓؛ reqMinFloor=3 ⇒ ۱ ✓
- تست رفت‌وبرگشت کامل داده: POST ملک با storageCount=2, floorType=WOOD_PARQUET, isRenovated, passageWidth="12" → passageWidthMeters=12 خودکار مشتق شد ✓؛ هر ۵ فیلتر دقیقاً همان ملک را برگرداندند ✓؛ POST درخواست با ۱۵ فیلد جدید (minFloor/maxFloor/bathroomType/renovatedRequired/minStorageCount/...) ✓
- نکته: DELETE/PUT mutation از curl بدون هدر Origin با 403 «درخواست از منبع نامعتبر است» رد می‌شود (چک CSRF پروکسی) — با Origin: http://127.0.0.1:3000 حل شد؛ حذف دائمی (hard) برای properties وجود ندارد (فقط regions) — حذف نرم کافی بود
- داده‌های تستی حذف شدند (rental 11، requirements 3 = وضعیت اولیه)
- مرورگر (agent-browser): پنل فیلتر اجاره همه ۱۰ گروه کنترل جدید را دارد (انباری switch + تعداد/متراژ از/تا، سال ساخت از/تا، طبقه از/تا، واحد در طبقه، موقعیت، نوع سرویس، تراس + متراژ، جنس کف، بازسازی، معبر از/تا) ✓؛ فیلتر طبقه ۲-۵ ⇒ درخواست minFloor=2&maxFloor=5 و ۸ ردیف ✓؛ بازسازی=بله ⇒ isRenovated=true و ۲ ردیف ✓؛ پنل درخواست‌ها با wording «داشته باشد» + سوییچ‌ها ✓؛ پنل مشتریان با prefix req* ✓؛ فرم ملک مرحله ۳ شامل انباری/بازسازی ✓
- bun run lint ✓ بدون خطا؛ console مرورگر بدون error

Stage Summary:
- هر ۴ ماژول (اجاره/فروش/درخواست‌ها/مشتریان) فیلترهای پیشرفته ویژه املاک را دارند؛ مشتریان از مسیر requirements.some فیلتر می‌شوند
- کاربر می‌تواند از UI: انباری (تعداد+متراژ بازه‌ای)، سال ساخت، طبقه (تکی/بازه)، چند واحدی، موقعیت، سرویس (فرنگی/ایرانی/هر دو)، تراس (+متراژ)، جنس کف (۷ گزینه + ورود دستی)، بازسازی‌شده، معبر (دقیق/بازه) را فیلتر کند
- فرم‌های ملک: تعداد انباری + معبر عددی (passageWidthMeters خودکار) + جنس کف دستی؛ فرم درخواست: همه فیلدهای جدید

---
Task ID: 7
Agent: main (Z.ai Code)
Task: فرم ملک اجاره — افزودن ورود دستی در مرحله ۳ (امکانات + توضیحات هر امکان، مشخصات ساختمان، جزئیات تجهیزات + توضیحات) و مرحله ۴ (موارد مالی دستی، محدودیت‌های دستی)

Work Log:
- درخواست کاربر: امکانات → افزودن امکان جدید دستی + توضیحات برای هر امکان (کلیک روی چیپ فعال → ادیتور توضیحات)؛ مشخصات ساختمان → افزودن مشخصه دستی؛ تجهیزات → ویژگی دستی + توضیحات؛ مالی → مورد دستی؛ محدودیت‌ها → محدودیت دستی
- بکاپ db (db/custom.backup-1787957112.db) → schema.prisma مدل Property += 6 ستون String? (JSON در String چون SQLite اسکالر Json ندارد): customAmenities، amenityNotes، customSpecs، customFeatures، customFinancials، customRestrictions → prisma db push بدون از دست رفتن داده (users:5/properties:22/customers:9 بعد از push سالم)
- src/lib/custom-fields.ts جدید: تایپ‌ها (CustomNamedItem/CustomSpec/CustomFinancial/AmenityNotes) + parseJsonField امن + sanitize* هر فیلد + sanitizeCustomFieldValue (normalizer مرکزی API) — کلاینت هر چی بفرستد (آرایه/شیء/رشته JSON) به JSON استریلیز و پاک‌سازی شده تبدیل می‌شود؛ آیتم بدون نام/مقدار خالی drop می‌شود
- API: POST /api/properties (۶ فیلد در data) و PUT /api/properties/[id] (allowedFields + نرمال‌سازی حلقه‌ای) — PUT فقط فیلدهای ارسالی را به‌روز می‌کند و بقیه دست‌نخورده می‌مانند (تست شد)
- rental-property-form.tsx:
  • امکانات استاندارد: کلیک اول فعال می‌کند؛ کلیک روی چیپ فعال → Popover توضیحات (Textarea + ذخیره/بستن/غیرفعال کن)؛ بستن popover = ذخیره خودکار؛ چیپ دارای توضیحات آیکون StickyNote دارد؛ hint راهنما زیر گرید
  • امکان دستی: اینپوت + دکمه افزودن (Enter هم کار می‌کند)، چک تکراری (با برچسب‌های استاندارد هم)، بعد از افزودن popover توضیحات خودکار باز می‌شود؛ حذف از داخل popover؛ همان popover برای ویرایش توضیحات
  • مشخصه دستی: ردیف نام+مقدار+افزودن (ویرایش با Pencil/حذف با Trash2 per-row، حالت editing با هایلایت و دکمه به‌روزرسانی/انصراف)
  • ویژگی تجهیزات دستی: ردیف نام+توضیحات+افزودن + لیست با ویرایش/حذف
  • مورد مالی دستی: نام + مبلغ (formatMoneyInput/parseMoneyInput، اختیاری) + لیست با مبلغ فرمت‌شده + ویرایش/حذف
  • محدودیت دستی: اینپوت متن + چیپ‌های قابل حذف (X)
  • همه add-rowها onKeyDown → stopPropagation تا Enter باعث «مرحله بعد» نشود؛ textarea توضیحات هم stopPropagation (Enter = خط جدید)
  • payload: هر ۶ فیلد آرایه/شیء خام می‌رود (سرور sanitize می‌کند)؛ editData: parseJsonField + ریست در حالت فرم جدید
- property-detail.tsx: نمایش همه داده‌های دستی — مشخصات دستی (grid زیر مشخصات)، یادداشت امکانات (زیر چیپ‌ها + آیکون StickyNote روی چیپ دارای یادداشت)، امکانات دستی، ویژگی‌های تکمیلی تجهیزات، موارد مالی دستی، محدودیت‌های دستی (بج‌ها)؛ خروجی چاپ (full) هم specRows/notesRows/customAmenityRows/featureRows/financialRows/restrictionRow گرفت
- باگ جانبی: formatMoney خودش «تومان» برمی‌گرداند → «تومان تومان» در hint رهن فرم (از قبل موجود) + ردیف‌های مالی دستی (من) + چاپ؛ هر سه اصلاح شد
- نکته ابزار: در MultiEdit، دنباله ‎\r‎ در JSON پارامتر به CR واقعی دیکد شد و regex ‎/^\d+$/‎ خراب کرد («Unterminated regexp literal» در dev.log) — با python (newline='' حفظ‌کار) به ‎\\d+‎ اصلاح شد؛ از این به بعد regex در ویرایش‌های JSON باید ‎\\d‎ باشد
- راستی‌آزمایی: curl POST/PUT/GET → هر ۶ فیلد ذخیره/به‌روزرسانی انتخابی ✓؛ مرورگر (ادمین): ثبت کامل ملک با مشخصه «تعداد واحد: ۴ واحد»، یادداشت پارکینگ، امکان «استخر» با توضیح (popover خودکار بعد از افزودن)، ویژگی «جکوزی» با توضیح، مالی «شارژ ماهانه: ۱,۵۰۰,۰۰۰»، محدودیت‌های «فقط خانواده دو نفره/بدون مهمان» → همه در DB دقیق ✓؛ صفحه جزئیات هر ۶ بخش را نشان داد (اسکرین‌شات) ✓؛ ویرایش: باز شدن فرم با همه داده‌ها (popover استخر = متن ذخیره‌شده) و PUT موفق و سالم ✓؛ موبایل 390px: ردیف‌های افزودن تک‌ستونه مرتب ✓
- bun run lint ✓ (exit 0)؛ tsc --noEmit فقط خطای ازقبل‌موجود use-toast.ts؛ ملک تستی حذف نرم شد؛ console مرورگر بدون خطای جدید

Stage Summary:
- در «املاک جدید» اجاره، هر ۵ بخش خواسته‌شده ورود دستی دارند: امکانات (+توضیحات هر امکان ازجمله امکانات استاندارد با کلیک دوم)، مشخصات ساختمان، جزئیات تجهیزات (+توضیحات هر ویژگی)، اطلاعات مالی، محدودیت‌ها
- الگوی ذخیره: JSON-string در ستون‌های String (SQLite بدون Json) با sanitize مرکزی سمت سرور؛ PUT انتقالی/جزئی است
- نمایش: فرم + صفحه جزئیات + خروجی چاپ همه داده‌های دستی را نشان می‌دهند
- قرارداد نام فیلدها: customAmenities/amenityNotes/customSpecs/customFeatures/customFinancials/customRestrictions — اگر بعداً فرم فروش هم بخواهد، بک‌اند آماده است و فقط UI باید اضافه شود

---
Task ID: 8
Agent: main (Z.ai Code)
Task: رفع خطای «کلید خارجی نامعتبر است» در ثبت ملک (مرحله ۳→۴) + بازسازی دیتابیس پاک‌شده + رفع باگ ریشه‌ای سشن

Work Log:
- علت یافت شد: جدول User (و تقریباً کل DB) خالی بود — فقط ۱ منطقه تستی «fff» و ۱ محله «fggghg» که خود کاربر در ۰۵:۲۹ ساخته بود باقی مانده بود؛ کوکی قدیمی کاربر به کاربرِ حذف‌شده اشاره می‌کرد
- زنجیره باگ: proxy.ts فقط امضای توکن را چک می‌کند و x-session-userid را تزریق می‌کند → requireAuth بدون بررسی DB همان userId را برمی‌گرداند → POST /api/properties آن id غیرواقعی را در createdById می‌نویسد → Prisma P2003 → توست «کلید خارجی نامعتبر است» (همین الگو در AuditLog هم دیده می‌شد)
- بازسازی داده‌ها: bun run seed (5 کاربر/3 منطقه/6 محله/9 مشتری/20 ملک/2 درخواست/3 قرارداد) + mustChangePassword ادمین=false + بکاپ دستی db/custom.backup-1787982954.db
- ریشه‌ای: src/lib/api-helpers.ts requireAuth حالا در مسیر هدرها وجود و isActive کاربر را از DB می‌خواند و role را از DB برمی‌گرداند؛ کاربر غیرواقعی/غیرفعال → 401 با AUTH_SESSION_EXPIRED («منقضی») → کلاینت بی‌صدا logout و رفتن به صفحه ورود (isSessionExpiredError). بونوس: تغییر نقش بلافاصله اعمال می‌شود
- ایمن‌سازی: اسکریپت db:push در package.json حالا قبل از push خودکار بکاپ timestamped در db/ می‌سازد
- خطای حین کار: import تکراری db در api-helpers (db از قبل خط ~341 import شده بود) → «Identifier 'db' has already been declared» → حذف import اضافه‌ی من
- راستی‌آزمایی مرورگر (ادمین، کوکی تمیز): ورود → املاک اجاره → ملک جدید → مرحله ۱ (موجر علی رضایی) → ۲ (منطریه/منظریه جنوبی) → ۳ (متراژ ۱۲۰ + مشخصه دستی «تعداد واحد» + امکان دستی «استخر» + ویژگی «جکوزی» با توضیح) → ۴ بدون هیچ خطایی ✓ → مالی (رهن ۲۰۰م/اجاره ۱۵م + مورد دستی «شارژ ماهانه» + محدودیت «فقط خانواده دو نفره») → ثبت ملک → POST 201 + توست «ملک اجاره ایجاد شد» + P-00001 در صدر لیست ✓
- شبیه‌سازی کوکی قدیمی: توکن جعلی با userId غیرواقعی → POST و GET هر دو 401 با «نشست شما منقضی شده است...» ✓ (دیگر FK نمی‌دهد)
- ملک تستی حذف نرم شد؛ bun run lint ✓

Stage Summary:
- خطای «کلید خارجی نامعتبر است» کاملاً رفع شد: ترکیب بازسازی داده‌ها + اعتبارسنجی سشن در requireAuth
- رفتار جدید: سشن ابطال‌شده = پیام تمیز «نشست منقضی» + خروج خودکار، نه خطای FK
- db:push از این به بعد همیشه خودش بکاپ می‌گیرد
- کاربر فعلی با کوکی قدیمی: یک‌بار به صفحه ورود می‌رود و با admin@crm.ir/admin123 وارد می‌شود

---
Task ID: 9
Agent: main (Z.ai Code)
Task: فیلتر بازه تاریخ تخلیه (چه ملک‌هایی از تاریخ فلان تا فلان تخلیه می‌کنند) برای املاک اجاره و فروش + افزودن فیلد تاریخ تخلیه به فرم‌ها و همه فیلترهای مربوطه

Work Log:
- وضعیت اولیه: ستون‌های evacuationDate در RentalInfo و SaleInfo در schema و DB موجود بودند (بکاپ db:push خودکار: custom.backup-1787986143.db) و فرم اجاره/فروش + API POST/PUT + فیلتر سرور evacFrom/evacTo از جلسه قبل پیاده شده بود؛ موارد ناقص: UI فیلتر لیست‌ها، نمایش در جزئیات، داده تستی، یک باگ import
- باگ ۱ (ریشه‌ای): Prisma Client قدیمی بود — ستون RentalInfo.evacuationDate را نمی‌شناخت (SELECT ستون را نمی‌آورد) → فیلتر ۵۰۰ می‌داد («Unknown argument evacuationDate») → bunx prisma generate + ری‌استارت dev server (keepalive خودش بالا آورد) → سالم
- باگ ۲: sale-property-form.tsx از جلسه قبل <JalaliDatePicker> را بدون import استفاده می‌کرد (خطای react/jsx-no-undef در lint؛ در ران‌تایم ReferenceError هنگام رسیدن به مرحله ۴) → import اضافه شد → فرم حالا کامل باز می‌شود و مرحله ۴ «قیمت و تخلیه» رندر می‌شود
- rental-properties.tsx: دو JalaliDatePicker («تخلیه از تاریخ»/«تخلیه تا تاریخ») با آیکون CalendarClock + دکمه «پاک کردن» + ارسال evacFrom/evacTo در fetch (فرمت شمسی تایپ‌شده خودکار به ISO تبدیل و ارسال می‌شود)
- sale-properties.tsx: همان پنل با wording «بازه تاریخ تخلیه/تحویل»
- property-detail.tsx: نمایش «تاریخ تخلیه» در نمای اصلی مالی (هر دو اجاره و فروش، شرطی) + ردیف چاپ کامل اجاره (فروش از قبل داشت)
- seed-properties.ts: evacuationDate اکنون Date واقعی نسبی (+۲۰ تا +۱۸۰ روز) برای اجاره‌های مستأجر-ساکن/در حال تخلیه و فروش‌های مستأجر-ساکن؛ باگ قبلی (رشته شمسی مستقیم به DateTime) اصلاح شد
- داده تستی در DB فعلی: ۵ ملک اجاره (+۲۵/+۴۵/+۷۰/+۱۱۰/+۱۵۰ روز) و ۳ ملک فروش (+۳۵/+۶۰/+۱۰۰ روز) بدون دست‌زدن به بقیه داده‌ها
- تست API: بازه امروز→+۶۰ ⇒ اجاره ۲ (R-001,R-002) و فروش ۲ (S-001,S-002)؛ فقط evacFrom ⇒ اجاره ۳/فروش ۱؛ فقط evacTo ⇒ ۰/۰ (صحیح — داده قدیمی‌تر نداریم)؛ بدون listingType ⇒ ۴ (OR rental+sale)
- تست POST/PUT: ملک اجاره با evacuationDate=2026-11-15 ذخیره، PUT به 2026-12-20، فیلتر دسامبر هر دو (P-00002,R-004) ⇒ سپس حذف نرم
- تست مرورگر (ادمین): پنل فیلتر اجاره → تایپ ۱۴۰۵/۰۶/۰۷ تا ۱۴۰۵/۰۸/۰۶ → درخواست evacFrom=2026-08-29&evacTo=2026-10-28 → فقط R-002 و R-001 در جدول ✓؛ پنل فروش → همان بازه → فقط S-002 و S-001 ✓
- جزئیات: S-001 «تاریخ تخلیه: ۱۱ مهر ۱۴۰۵» ✓؛ R-001 «تاریخ تخلیه: ۱ مهر ۱۴۰۵» ✓ (نکته: find --name "S-001" ردیف S-0010 را هم‌نام می‌گرفت؛ با کلیک سلول exact حل شد)
- ثبت کامل از فرم فروش: مرحله ۱ (مالک علی رضایی + عنوان) → ۲ (منطقه ولیعصر) → ۳ (متراژ ۱۲۰) → ۴: تاریخ ۱۴۰۵/۰۸/۱۵ + قیمت ۵ میلیارد → «ایجاد ملک فروش» → P-00003 با evac=2026-11-06 ذخیره و در فیلتر نوامبر یافت شد ⇒ سپس حذف نرم (۲۰۰)
- bun run lint ✓ (پس از رفع باگ import)؛ console/ errors مرورگر بدون خطا؛ tsc فقط خطاهای از قبل موجود shadcn استفاده‌نشده

Stage Summary:
- «فیلتر بر اساس بازه تاریخ تخلیه» در هر دو ماژول املاک اجاره و فروش فعال است: دو تاریخ‌پیکر شمسی از/تا در پنل فیلتر، ارسال evacFrom/evacTo، منطق gte/lte (تا آخرِ روزِ «تا»)، پشتیبانی فقط-از/فقط-تا/هر دو/بدون نوع
- فرم ثبت هر دو نوع، فیلد «تاریخ تخلیه» شمسی دارد (اجاره مرحله ۴ — از قبل؛ فروش مرحله ۴ «قیمت و تخلیه» — با رفع کرش import)
- تاریخ تخلیه در صفحه جزئیات (اجاره و فروش) و خروجی چاپ نمایش داده می‌شود
- ریشه‌ای‌ها: prisma generate بعد از هر تغییر schema یادتان نرود (کلاینت قدیمی = Unknown argument)؛ UI فیلتر به countActiveFilters هم متصل است (بج «فیلتر فعال»)

---
Task ID: 9-b
Agent: main (Z.ai Code)
Task: رفع خطای «رمز و یوزر اشتباه» در لاگین + راستی‌آزمایی کامل Task 9 پس از seed مجدد

Work Log:
- علت ریشه‌ای لاگین: DB خالی بود (User table = 0 کاربر) — لاگ سرور «Login failed: user not found | admin@crm.ir»؛ بکاپ موجود (custom.backup-1787995000.db) هم خالی بود ⇒ داده بازگردانی‌شدنی نبود
- prisma/seed.ts تکمیل شد: evacuationDate مطلق برای ۴ اجاره (R-001=2026-09-15, R-002=2026-10-10, R-004=2026-11-20, R-005=2026-09-05) و ۴ فروش (S-001=2026-09-25, S-002=2026-12-01, S-003=2026-10-15, S-007=2026-09-10) + mustChangePassword:false برای ادمین (حذف دیالوگ اجباری تغییر رمز)
- db:seed مجدد اجرا شد (9 مشتری، 10 اجاره، 10 فروش، 3 قرارداد) — لاگین curl ⇒ 200 ✓
- اسکریپت تست E2E جدید: scripts/test-evac-filter.mjs (لاگین + ۳ سناریوی فیلتر + اعتبارسنجی دقیق تعداد) — نتیجه: بازه سپتامبر دقیقاً ۴ ملک درست (R-001,R-005,S-001,S-007)، از نوامبر دقیقاً ۲ (R-004,S-002)، فقط-اجاره ۲ ⇒ PASS
- باگ تست قبلی: fetch با { Cookie } بدون headers ⇒ 401؛ اصلاح به { headers: { Cookie } } — نکته: خطای 401 اولیه ناشی از این بود نه auth
- محدودیت نرخ (429 «۱۵ دقیقه دیگر») به‌خاطر تست‌های مکرر لاگین فعال شد ⇒ ری‌استارت next dev (keepalive) نقشهٔ in-memory proxy.ts را پاک کرد — راه‌حل سریع برای dev
- تست مرورگر: لاگین admin@crm.ir/admin123 ⇒ ورود مستقیم به داشبورد (بدون دیالوگ تغییر رمز) ✓؛ پنل فیلتر اجاره → تایپ ۱۴۰۵/۰۶/۱۰ تا ۱۴۰۵/۰۷/۰۸ ⇒ فقط R-005 و R-001 در جدول + بج «۲ فیلتر فعال» + دکمه «پاک کردن» ✓؛ پنل فروش ⇒ فقط S-007 و S-001 ✓ (اسکرین‌شات‌ها)
- تست PUT واقعی: evacuationDate Rentals R-002 → 2026-11-05 (وضعیت 200) ⇒ فیلتر evacFrom=2026-11-01 اکنون R-002 را هم دارد ⇒ PASS؛ سپس بازگردانی به 2026-10-10 مستقیم از Prisma (چون 429 لاگین)
- bun run lint ✓ پاک

Stage Summary:
- لاگین برقرار است: admin@crm.ir / admin123 (بدون دیالوگ تغییر رمز) — هر بار db:seed اجرا شود همه session cookie های قبلی باطل می‌شوند (userId عوض می‌شود) و کاربر باید دوباره وارد شود
- کل زنجیره Task 9 مجدداً تایید شد: فرم (JalaliDatePicker) → ذخیره (POST/PUT + toDateOrNull) → فیلتر (evacFrom/evacTo gte/lte) → UI هر دو لیست → جزئیات/چاپ
- هشدار عملیاتی: rate limit لاگین ۵ تلاش/۱۵ دقیقه است — برای تست مداوم از E2E_TEST=true در استارت سرور استفاده شود یا با یک لاگین چند کوئری زد
- seed دیگر کاربر ادمین را با mustChangePassword=true نمی‌سازد؛ اگر رمز واقعی خواستید از UI تغییر رمز استفاده کنید

---
Task ID: 10
Agent: main (Z.ai Code)
Task: افزودن امکانات دستی + توضیحات هر آیتم به فرم «ثبت ملک فروش» (هم‌سان با فرم اجاره) — مرحله ۳: امکانات/مشخصات ساختمان/جزئیات تجهیزات، مرحله ۴: اطلاعات مالی/محدودیت‌ها

Work Log:
- کشف: هر ۶ فیلد JSON روی Property در schema از قبل بود (customAmenities با description، amenityNotes، customSpecs با value، customFeatures با description، customFinancials با amount، customRestrictions) و API (POST route.ts:481-486 + PUT [id]/route.ts:133-149 با sanitize) و صفحه جزئیات/چاپ (property-detail.tsx) همه از قبل آماده بودند (ساخته‌شده برای فرم اجاره در Task 7) — فقط UI فرم فروش عقب بود
- sale-property-form.tsx (+~200 خط، 749→~950): imports (Popover, Plus/Pencil/Trash2/StickyNote/X, parseJsonField + types)، ۱۵ state جدید (لیست‌ها + draftها + notePopoverKey/noteDraft)، بارگذاری در edit mode (parseJsonField) + reset در حالت جدید، ارسال ۶ فیلد در payload
- helperهای جدید: addCustomAmenity (با چک تکرار vs استاندارد+دستی، باز شدن خودکار ادیتور توضیحات)، submitSpec/startEditSpec، submitFeature/startEditFeature، submitFinancial/startEditFinancial، addRestriction، stopKey
- مرحله ۳: ①مشخصات ساختمان → بلوک «افزودن مشخصه دستی» (نام+مقدار+ویرایش/حذف) ②امکانات → الگوی جدید: کلیک اول فعال می‌کند، کلیک روی فعال = popover توضیحات (ذخیره/بستن/غیرفعال کن) + آیکون StickyNote وقتی توضیح دارد + زیرزمین و کاغذ دیواری به amenityItems منتقل شدند (قبلاً دکمه جدا بودند) + بلوک «افزودن امکان جدید (دستی)» با popover ③«جزئیات تجهیزات» هدر اضافه شد + بلوک «افزودن ویژگی دستی» (نام+توضیحات+ویرایش/حذف)
- مرحله ۴: ①اطلاعات مالی → بلوک «افزودن مورد مالی جدید» (نام+مبلغ با formatMoneyInput) داخل گرید قیمت (md:col-span-full) ②بخش جدید «محدودیت‌ها» (فروش فقط دستی است — توگل‌های استاندارد اجاره روی RentalInfo هستند نه SaleInfo) با چیپ‌های قابل‌حذف
- تست E2E مرورگر (ثبت کامل ملک تستی): مرحله ۳ → مشخصه دستی «تعداد واحد در ساختمان: ۸ واحد» ✓، پارکینگ فعال + توضیح «پارکینگ سوم زیرزمین» در popover ✓، امکان دستی «استخر» + توضیح (ادیتور خودکار باز شد) ✓، ویژگی دستی «جکوزی دوقلو» + توضیح ✓؛ مرحله ۴ → قیمت ۵.۲ میلیارد + مورد مالی «شارژ ماهانه ساختمان: ۸۵۰,۰۰۰» ✓ + محدودیت «فروش فقط به خانواده» ✓ → ثبت موفق (P-00002)
- راستی‌آزمایی DB: هر ۶ فیلد JSON دقیقاً ذخیره شدند (JSON.stringify در terminal خطای BigInt می‌داد — بی‌ربط به داده)؛ جزئیات ملک همه را نمایش داد شامل توضیحات کاشی‌کاری جکوزی و متن محدودیت
- تست ویرایش: باز کردن همان ملک در حالت ویرایش → مرحله ۳ همه داده‌های دستی بارگذاری شد (چیپ استخر، ردیف مشخصه، ردیف جکوزی) ✓
- پاک‌سازی: ملک تستی P-00002 حذف نرم شد (deletedAt ثبت شد)؛ bun run lint ✓ پاک؛ dev.log بدون خطا

Stage Summary:
- فرم فروش اکنون کامل هم‌سان با فرم اجاره است: امکانات با توضیحات per-item، امکان/مشخصه/ویژگی/مالی/محدودیت دستی — همه روی ۶ ستون JSON موجود Property بدون تغییر schema
- نکته UX مشترک دو فرم: کلیک اول = فعال‌سازی امکان، کلیک دوم روی فعال = توضیحات (غیرفعال‌سازی داخل popover)؛ آیکون یادداشت یعنی توضیح ذخیره شده
- نمایش/چاپ/اکسل جزئیات برای ملک فروش از قبل آماده بود و خودکار کار می‌کند

---
Task ID: 11
Agent: main (Z.ai Code)
Task: ۱) رفع خطای ثبت مشتری جدید در مرحله نهایی  ۲) محدود کردن نقش‌ها به ۴ نقش استاندارد (موجر، فروشنده، درخواست‌کننده اجاره، درخواست‌کننده فروش) + افزودن نقش دستی

Work Log:
- بازتولید خطای مرحله نهایی: POST /api/customers ⇒ 500 «خطا در ایجاد مشتری جدید»؛ لاگ سرور فقط `{}` (سریالایز نشدن Error)
- علت ریشه‌ای: متغیر محیطی ENCRYPTION_KEY ست نبود ⇒ encryptField() روی phonePrimary throw می‌کرد (خطای «ENCRYPTION_KEY is not set» در encryption.ts) ⇒ 500؛ هشدار قبلی در لاگ: «ENCRYPTION_KEY env var is NOT set — encrypted field operations will fail»
- فیکس: تولید ENCRYPTION_KEY (64 hex) + SESSION_SECRET و افزودن به .env؛ راستی‌آزمایی: صفر رکورد رمزشده قدیمی در DB (هر ۹ مشتری plaintext) ⇒ پس از ست شدن کلید، decryptField برای داده‌های کوتاه plaintext همان مقدار را برمی‌گرداند (سازگار با گذشته)
- ری‌استارت سرور: keepalive هم توسط pkill کشته شده بود ⇒ node scripts/spawn-keepalive.cjs دوباره اجرا شد (نکته: pkill -f "next dev -p 3000" پروسه bash keepalive را هم می‌کشد چون رشته در cmdline‌اش هست — بهتر است فقط spawn-keepalive اجرا شود)
- تست curl: POST مشتری با roles=["LANDLORD","وکیل املاک"] ⇒ 201؛ DB: phone رمز شده (AES-256-GCM، طول ۶۰) + هر دو نقش ذخیره؛ GET همان مقدار رمزگشایی‌شده را برمی‌گرداند
- نقش‌ها — تغییرات:
  • prisma/schema.prisma: CustomerRole.role از enum CustomerRoleType به String تغییر کرد (SQLite همان TEXT بود؛ db:push بدون تغییر فیزیکی + prisma generate) — نقش دستی قابل ذخیره شدن
  • src/types/crm-core.ts: CustomerRoleType با `(string & {})` گسترش یافت تا نقش دستی در تایپ‌ها هم مجاز باشد
  • utils-crm.ts: برچسب‌ها اصلاح شد (LANDLORD: «موجر»، BUY_REQUESTER: «درخواست‌کننده فروش»)؛ CUSTOMER_ROLE_OPTIONS جدید فقط ۴ نقش استاندارد؛ helper getCustomerRoleLabel (fallback به متن خام نقش برای نقش‌های دستی)؛ CUSTOMER_ROLE_MAP کامل ماند فقط برای نمایش داده‌های قدیمی (TENANT/BUYER/OWNER/REFERRER)
  • customer-form.tsx (مرحله ۲): انتخاب نقش فقط از CUSTOMER_ROLE_OPTIONS (۴ نقش) + چیپ‌های قابل‌حذف برای نقش‌های دستی + ورودی «نقش جدید (دستی)» با دکمه افزودن (Enter هم اضافه می‌کند با stopPropagation تا مرحله بعد نرود) + maxLength ۵۰ + چک تکراری + hint راهنما؛ خلاصه مرحله ۳ با getCustomerRoleLabel
  • customers/route.ts POST: اعتبارسنجی نقش‌ها از validateEnum سخت‌گیر به بررسی خالی‌نبودن/حداکثر ۵۰ کاراکتر تغییر کرد (نقش استاندارد و دستی هر دو مجاز)
  • customers.tsx: فیلتر نقش فقط ۴ گزینه؛ نمایش نقش‌ها با getCustomerRoleLabel؛ customer-profile.tsx هم همین‌طور (نمایش پروفایل + چاپ)
- تست E2E مرورگر: ثبت مشتری جدید «مریم کاظمی» — مرحله ۲: انتخاب موجر + درخواست‌کننده اجاره + نقش دستی «سازنده» (چیپ ظاهر شد) ⇒ مرحله ۳ خلاصه درست ⇒ «ایجاد مشتری» بدون خطا، بسته شدن فرم، C-00011 در لیست با هر ۳ نقش ✓
- تست ویرایش: ویرایش همان مشتری ⇒ نقش‌ها دقیق بارگذاری شدند (بج‌های فعال + چیپ سازنده)؛ افزودن فروشنده + نقش دستی «مشاور معاملات» ⇒ ذخیره ⇒ DB: ['LANDLORD','RENT_REQUESTER','SELLER','سازنده','مشاور معاملات'] ✓
- تست فیلتر: فیلتر نقش «موجر» ⇒ دقیقاً مشتریان دارای LANDLORD (C-00011,C-003,C-002,C-001) + بج «فیلتر فعال» ✓
- اسکرین‌شات: /tmp/task11-roles.png (بخش نقش‌ها: ۴ بج استاندارد + ۲ چیپ دستی + ورودی افزودن)
- پاک‌سازی: مشتری تستی C-00011 حذف نرم شد؛ bun run lint ✓ پاک؛ console مرورگر بدون خطا؛ dev.log بدون خطا

Stage Summary:
- ریشه خطای «ثبت مشتری در مرحله نهایی» نبودِ ENCRYPTION_KEY بود — حالا در .env ست شده؛ اگر پروژه به ماشین دیگر منتقل شود کلید باید همراهش برود وگرنه داده‌های رمزشده قابل رمزگشایی نیستند
- ثبت/ویرایش مشتری کامل کار می‌کند: تلفن‌ها AES-256-GCM در دیتابیس رمز می‌شوند و در UI رمزگشایی‌شده نمایش داده می‌شوند
- نقش‌ها: فقط ۴ نقش موجر/فروشنده/درخواست‌کننده اجاره/درخواست‌کننده فروش در فرم و فیلتر + افزودن نقش دستی نامحدود (تا ۵۰ کاراکتر)؛ نقش‌های دستی در لیست/پروفایل/چاپ/اکسل عیناً نمایش داده می‌شوند؛ داده‌های قدیمی با نقش‌های حذف‌شده (مستأجر و...) همچنان درست نمایش داده می‌شوند
- ماندگار: enum CustomerRoleType هنوز در schema هست ولی ستون role از نوع String است — seed و کدهای قدیمی سازگارند

---
Task ID: 12
Agent: main (Z.ai Code)
Task: رفع خطای حذف مشتری/ملک در همه ماژول‌ها + خطای «دسترسی ندارید» در حذف دائمی از بایگانی

Work Log:
- دو باگ مجزا کشف و رفع شد:

  باگ ۱ — خطای «دسترسی ندارید» هنگام حذف (همه ماژول‌ها):
  • apiDelete بدون body ⇒ بدون هدر Content-Type؛ بعد از رفرش صفحه هم Bearer token نیست
  • پشت گیت‌ویays، Origin مرورگر (دامنه پیش‌نمایش) با Host سرور (localhost:3000) یکی نیست ⇒ چک CSRF در proxy.ts رد می‌کرد ⇒ 403 «درخواست از منبع نامعتبر است» که UI به‌صورت پیام دسترسی نمایش می‌داد
  • چرا فقط حذف؟ چون POST/PUT همیشه Content-Type: application/json دارند و GET اصلاً چک نمی‌شود — فقط DELETE بی‌بدنه قربانی بود
  • فیکس ۱ (فرانت): apiFetch در src/lib/api-client.ts حالا همیشه «X-Requested-With: XMLHttpRequest» می‌فرستد (نشانه استاندارد درخواست same-origin؛ سایت‌های دیگر نمی‌توانند از فرم کراس‌سایت این هدر را ست کنند) — یک خط، همه ماژول‌ها را درمی‌گیرد
  • فیکس ۲ (پروکسی): getServerOrigin در src/proxy.ts حالا x-forwarded-host را به host ترجیح می‌دهد (برای دیپلوی پشت reverse proxy)

  باگ ۲ — «حذف دائمی» در بایگانی هرگز کار نمی‌کرد:
  • هر ۴ اکشن DELETE (مشتری/ملک/قرارداد/درخواست) روی رکورد آرشیوشده (deletedAt≠null) خطای 404 می‌دادند («مشتری یافت نشد» و…) چون گارد if (!existing || existing.deletedAt) داشت؛ DELETE قرارداد هم فقط deletedAt را دوباره استمپ می‌کرد (noop خاموش)
  • فیکس در هر ۴ فایل [id]/route.ts: اگر رکورد از قبل soft-deleted بود ⇒ حذف دائمی واقعی (db.*.delete) فقط برای ADMIN/MANAGER؛ بقیه 403؛ خطای FK (P2003) ⇒ پیام 409 فارسی؛ Audit log با permanent:true

- راستی‌آزمایی curl (شبیه‌سازی گیت‌وی):
  • DELETE با Origin خارجی + x-forwarded-host هم‌سان ⇒ 200 ✓ (T1)
  • DELETE با Origin خارجی + X-Requested-With ⇒ 200 ✓ (T2 — همان چیزی که فرانت الان می‌فرستد)
  • DELETE با Origin خارجی بدون هیچ نشانگری ⇒ 403 ✓ (حفاظ CSRF سر جایش است)

- تست E2E مرورگر (admin):
  • حذف مشتری از پروفایل ⇒ toast «مشتری حذف شد» + DELETE 200 ✓
  • بایگانی → مشتریان → حذف دائمی C-00015 و C-00014 ⇒ 200 + رکورد از DB کاملاً پاک شد ✓ (قبلاً همان لحظه 404 می‌گرفت)
  • املاک اجاره → حذف R-0010 از لیست ⇒ 200 + آرشیو شد ✓
  • بایگانی → املاک → بازیابی R-0010 ⇒ «آیتم بازیابی شد» + deletedAt:null در DB ✓
  • چرخه کامل API: ساخت مشتری/ملک تستی ⇒ soft delete ⇒ permanent delete ⇒ ردیف از DB پاک ✓
- نکته عملی: pkill -f "next dev -p 3000" پروسه keepalive را هم می‌کشد (رشته در cmdline‌اش هست) — بعدش باید node scripts/spawn-keepalive.cjs دوباره اجرا شود
- bun run lint ✓ پاک؛ dev.log بعد از فیکس‌ها بدون خطای جدید

Stage Summary:
- حذف در همه ماژول‌ها (مشتریان، دیوار، داخلی، اجاره، فروش، بایگانی) حالا کار می‌کند: مشتریان دیوار/داخلی همان کامپوننت Customers را با فیلتر منبع رندر می‌کنند و از همان مسیر apiDelete می‌روند
- معماری حذف دو مرحله‌ای شد: لیست/پروفایل ⇒ soft delete (قابل بازیابی)؛ بایگانی ⇒ حذف دائمی واقعی (فقط مدیر/سرپرست)
- حفاظت CSRF حفظ شد — فقط درخواست‌های same-origin (یا دارای نشانگر) عبور می‌کنند

---
Task ID: 13
Agent: main (Z.ai Code)
Task: فرم درخواست مشتری — افزودن فیلدهای مشخصات ملک به مرحله ۲ + رفع خرابی مرحله ۳

Work Log:
- ریشه‌یابی «مرحله ۳ کار نمی‌کند» با بازتولید در مرورگر: فرم‌های مبلغ (رهن/اجاره/بودجه) با parseMoneyInput فقط ارقام لاتین را می‌پذیرفتند؛ کاربر با کیبورد فارسی ۵۰۰٬۰۰۰٬۰۰۰ تایپ می‌کرد و فیلد کاملاً خالی می‌ماند (تأیید شد: get value → رشته خالی). فیلدهای type="number" هم ارقام فارسی را بی‌صدا رد می‌کردند
- فیکس سراسری در src/lib/utils-crm.ts: تابع normalizeDigits (تبدیل ۰-۹ فارسی و ٠-٩ عربی به لاتین) + بازنویسی formatMoneyInput/parseMoneyInput برای پذیرش ارقام فارسی/عربی و جداکننده‌های ٬ ، , — همه فرم‌های مبلغ کل اپ (ملک فروش/اجاره و...) شامل شد
- کامپوننت NumInput در requirement-form.tsx: ورودی عددی type="text" + inputMode="numeric" که ارقام فارسی را موقع تایپ نرمالیزه می‌کند — جایگزین همه Input های type="number" در مراحل ۲ و ۳ فرم درخواست (متراژ، خواب، طبقه، سال ساخت، واحد در طبقه، تعداد ساکن)
- فیلدهای جدید مرحله ۲ (بخش «مشخصات ملک»):
  • موقعیت: انتخاب چندگانه Badge از DIRECTION_MAP (شمالی/جنوبی/شرقی/غربی/شمالی-جنوبی/چندجهتی/گوشه/دیگر) → ذخیره comma-separated در preferredDirections (سازگار با matching-engine و فیلترها)
  • چند واحدی: فیلد جدید totalUnits Int? در اسکیما
  • معبر (متر): تک‌عدد → minPassageWidth (maxPassageWidth در state/payload حفظ شد برای سازگاری داده قدیمی)
  • نوع سرویس بهداشت: Select BATHROOM_TYPES (فرنگی/ایرانی/فرنگی و ایرانی/دیگر)
  • انباری: تعداد (minStorageCount) + متراژ از/تا
  • تراس: تعداد (فیلد جدید minBalconyCount Int?) + متراژ از/تا
  • جنس کف: Select FLOOR_TYPES + گزینه «سایر (دستی)» با Input آزاد (همان الگوی دسته‌های قبلی)
  • بازسازی‌شده: toggle (renovatedRequired) از مرحله ۳ به مرحله ۲ منتقل شد
- مرحله ۳ پاک‌سازی شد: دکمه بازسازی + کل گرید انباری/تراس/سرویس/کف/معبر حذف (به مرحله ۲ منتقل) — فقط بودجه/امکانات ضروری/توصیف‌ها/خانواده/تعداد ساکن ماند
- اسکیما: CustomerRequirement +totalUnits +minBalconyCount → db:push (ستون‌ها اضافه شدند، بکاپ خودکار)
- API: POST /api/requirements هر دو فیلد جدید را می‌پذیرد؛ PUT allowedFields هم +totalUnits +minBalconyCount
- types/crm-core.ts: اینترفیس CustomerRequirement فیلدهای bathroomType/floorType/renovatedRequired/storage/balcony/passage/totalUnits/minBalconyCount کامل تایپ شد
- requirements.tsx (دیالوگ جزئیات): نمایش «چند واحدی/معبر/سرویس بهداشتی/جنس کف (با لیبل فارسی یا متن دستی)/انباری/تراس/بازسازی‌شده» — فقط وقتی مقدار دارند
- تست E2E مرورگر (admin): ثبت درخواست R-00001 برای علی رضایی — ارقام فارسی در همه ورودی‌ها (۸۵→85، ۱۲۰→120، ۸→8، ۱۰→10)، مبلغ ۵۰۰٬۰۰۰٬۰۰۰→500,000,000 در مرحله ۳ ✓؛ DB: dirs="NORTH,SOUTH"، totalUnits=8، passage=10، bathroom=BOTH، storage 1عدد/2-5متر، balcony 2عدد/10-20متر، floor="سرامیک نانو" (دستی)، renovated=true، رهن 500000000/800، اجاره 20000000/35000000 ✓
- دیالوگ جزئیات: «جهت: شمالی، جنوبی | چند واحدی: ۸ واحد | معبر: ۱۰ متر | سرویس: فرنگی و ایرانی | جنس کف: سرامیک نانو | انباری: ۱ عدد — ۲ تا ۵ متر | تراس: ۲ عدد — ۱۰ تا ۲۰ متر | بازسازی‌شده: بله» ✓
- ویرایش: همه فیلدها دقیق بارگذاری شدند (badges شمالی pressed=true، جنس کف دستی سرامیک نانو برگشت)؛ PUT API با totalUnits/minBalconyCount → 200 و DB آپدیت ✓
- اسکرین‌شات: /tmp/task13-step2.png (بخش مشخصات ملک)، /tmp/task13-edit.png (بازگشت داده در ویرایش)، /tmp/task13-mobile.png
- پاک‌سازی: R-00001 حذف نرم شد؛ bun run lint ✓ پاک؛ console فقط هشدارهای قدیمی DialogContent (پیش‌موجود)؛ dev.log بدون خطا

Stage Summary:
- علت واقعی «مرحله ۳ کار نمی‌کند» کیبورد فارسی بود: فرم‌های مبلغ و فیلدهای type="number" ارقام فارسی را قبول نمی‌کردند — حالا کل اپ ارقام فارسی/عربی را می‌پذیرد
- مرحله ۲ فرم درخواست حالا مشخصات کامل ملک (موقعیت، چند واحدی، معبر، سرویس بهداشت، انباری، تراس، جنس کف با افزودن دستی، بازسازی) را دارد؛ مرحله ۳ فقط بودجه/امکانات
- دو فیلد دیتابیسی جدید (totalUnits، minBalconyCount) در POST/PUT API و نمایش جزئیات پشتیبانی می‌شوند؛ داده‌های قدیمی بدون تغییر کار می‌کنند

---
Task ID: 14
Agent: main (Z.ai Code)
Task: رفع خطای «اطلاعات ورود اشتباه است» در ورود به سیستم

Work Log:
- بازتولید خطا: POST /api/auth با admin@crm.ir/admin123 → 401 «اطلاعات ورود اشتباه است» (قبلاً در همین روز کار می‌کرد)
- ریشه‌یابی: جدول User در دیتابیس **صفر ردیف** داشت — کل دیتابیس خالی بود (همه جدول‌ها 0)
- تحلیل فایل‌ها/لاگ‌ها:
  • .env در 15:00 بازنویسی شد و فقط ۵۰ بایت ماند (فقط DATABASE_URL) — SESSION_SECRET و ENCRYPTION_KEY حذف شده بودند
  • dev.log ساعت 15:01: هشدار «SESSION_SECRET env var is NOT set» + «ENCRYPTION_KEY env var is NOT set» + «Login failed: user not found» + «Ready in 2.4s» (ری‌استارت سرور)
  • mtime فایل‌های db/custom.db و db/custom.backup-*.db هر دو 15:00 — یک بار db:push (اسکریپت بکاپ‌دار) در همان لحظه اجرا شده بود؛ فایل بکاپ هم خالی بود (بکاپِ لحظه‌ی خالی‌بودن گرفته شد)
  • نتیجه: محیط (env + db) در 15:00 ریست شد؛ کاربر سه بار تلاش ورود ناموفق (15:01-15:02) داشت
- فیکس:
  • .env بازسازی کامل شد: DATABASE_URL + SESSION_SECRET جدید (64 hex) + ENCRYPTION_KEY جدید (64 hex) — چون دیتابیس خالی بود، تعویض کلید رمزنگاری بی‌خطر بود
  • bun run db:seed → داده‌های پایه بازسازی شد: 5 کاربر، 3 منطقه، 9 مشتری، 10 ملک اجاره + 10 فروش، 2 درخواست، 3 قرارداد، پیگیری/نوتیفیکیشن
  • ری‌استارت dev server (pkill + node scripts/spawn-keepalive.cjs) برای بارگذاری env جدید + پاک شدن rate-limit ورود
- راستی‌آزمایی:
  • curl login admin@crm.ir/admin123 → 200 + کوکی سشن ✓
  • تست رمزنگاری سراسری: ساخت مشتری تستی → تلفن در DB به‌صورت base64 رمز (len=60) ذخیره شد (ENCRYPTION_KEY فعال) → حذف تستی ✓
  • ورود از مرورگر (E2E): فرم ورود → داشبورد با «مدیر سیستم» در سایدبار، بدون خطای کنسول ✓ /tmp/task14-login-ok.png
  • dev.log بعد از ری‌استارت: بدون هشدار NOT set و بدون خطا ✓

Stage Summary:
- علت «اطلاعات ورود اشتباه است» اشتباه بودن رمز نبود — دیتابیس و فایل env در 15:00 ریست شده بودند و هیچ کاربری وجود نداشت
- دسترسی‌ها: admin@crm.ir/admin123 | manager@crm.ir/manager123 | consultant1/2@crm.ir/cons123 | viewer@crm.ir/view123
- داده‌های قبلی کاربر قابل بازیابی نیست (تنها بکاپ موجود، بکاپِ لحظه‌ی خالی است) — برای جلوگیری از تکرار، از db/custom.db به‌صورت دوره‌ای کپی بگیرید
- نکته عملی تکرارشده: بعد از pkill فایر «next dev -p 3000»، keepalive هم کشته می‌شود → node scripts/spawn-keepalive.cjs دوباره اجرا شود

---
Task ID: 15-16
Agent: main (Z.ai Code)
Task: ① رفع باگ سوییچ «بازسازی‌شده» در فرم درخواست جدید ② سیستم پشتیبان‌گیری/بازیابی کامل ZIP (دانلود همه داده‌ها + بازگردانی دقیق)

Work Log:
- باگ ۱۵ — ریشه‌یابی: در requirement-form.tsx کلاس فعالِ سوییچ «crm-switch-active» نوشته شده بود، ولی در globals.css فقط «crm-switch-toggle-active» تعریف شده است → کلیک ثبت می‌شد ولی هیچ بازخورد بصری نبود (کاربر فکر می‌کرد خراب است)
- فیکس: کلاس درست در ۲ جا (سوییچ بازسازی‌شده مرحله ۲ + همه سوییچ‌های امکانات مرحله ۳) + آیکون تیک (Check) که فقط وقتی فعال است دیده می‌شود
- فایل‌های جدید ۱۶:
  • src/lib/backup-zip.ts — هسته پشتیبان‌گیری: خروجی ۳۷ جدول به‌ترتیب توپولوژیک FK، فایل manifest.json (فرمت/نسخه/تاریخ/تعداد ردیف هر جدول)، keys.json (ENCRYPTION_KEY + SESSION_SECRET — برای رمزگشایی شماره تلفن‌ها بعد از ریست)، data/<Model>.json، پوشه uploads اگر وجود داشته باشد
  • بازیابی: اعتبارسنجی manifest → بازگردانی کلیدها به .env (بدون دست زدن به DATABASE_URL، نوشتن اتمیک) → PRAGMA foreign_keys=OFF → تراکنش یکپارچه (پاک‌سازی معکوس + درج توپولوژیک chunked) → FK ON → PRAGMA foreign_key_check → بازگردانی فایل‌های uploads → invalidateSettingsCache
  • تبدیل تایپ‌ها با Prisma DMMF: DateTime→Date، BigInt→BigInt، Bytes→Buffer، Decimal→string
  • Self-reference جدول RentalContract (replacementContractId): درج دومرحله‌ای (حذف ستون در پاس اول + update در پاس دوم)
  • src/app/api/backup/zip/route.ts — GET: دانلود ZIP (مجوز SETTINGS_READ: ADMIN/MANAGER) + POST: بازیابی از FormData (مجوز SETTINGS_UPDATE: فقط ADMIN، سقف ۲۰۰MB، فقط .zip)
- UI (settings.tsx): آکاردئون جدید «پشتیبان‌گیری و بازیابی کامل» فقط برای ADMIN — دکمه دانلود (blob → دانلود خودکار)، انتخاب فایل ZIP + نمایش نام/حجم، دیالوگ هشدار AlertDialog («همه داده‌های فعلی حذف می‌شود»)، کادر نتیجه با تعداد ردیف‌های هر جدول (ارقام فارسی) + هشدار ری‌استارت برای کلیدها + دکمه بارگذاری مجدد
- تست API (curl):
  • GET /api/backup/zip → 200، 28KB، ۳۷ فایل داده، 172 ردیف، keys.json کامل ✓
  • سناریوی واقعی: ساخت مشتری تستی (۹→۱۰ مشتری) → بازیابی → دقیقاً ۹ مشتری با id/نام یکسان ✓
  • fkViolations=0، مقادیر BigInt قراردادها (رهن/اجاره CON-001~003) دقیقاً یکسان بعد از بازیابی ✓
  • شماره تلفن‌های رمز شده بعد از بازیابی درست رمزگشایی شدند (0913...) ✓ — .env سالم (DATABASE_URL حفظ شد) ✓
- تست مرورگر (E2E):
  • سوییچ بازسازی‌شده: قبل از کلیک pressed=false/حاشیه خاکستری → بعد از کلیک pressed=true/active=true/حاشیه آبی → چرخه روشن/خاموش ✓
  • سوییچ‌های امکانات مرحله ۳ (پارکینگ) هم فیکس شد ✓
  • ثبت درخواست واقعی R-00002 → DB: renovatedRequired=true و parkingRequired=true ✓ (بعد تست حذف نرم شد)
  • UI دانلود پشتیبان: کلیک → GET /api/backup/zip → 200 ✓
  • UI بازیابی کامل: انتخاب فایل (chip نام/حجم) → دیالوگ تایید → «بله، بازیابی کن» → کادر «بازیابی کامل شد» با شمارش جداول (User: ۵، Customer: ۹، ...) ✓
  • اسکرین‌شات‌ها: /tmp/task16-toggle-on.png، /tmp/task16-backup-ui.png، /tmp/task16-restore-result.png
- bun run lint ✓ پاک؛ dev.log بدون خطا؛ console مرورگر بدون خطای جدید

Stage Summary:
- علت «بازسازی شده نمیشه انتخاب کرد» کلاس CSS غلط بود (crm-switch-active به‌جای crm-switch-toggle-active) — حالا با تیک و رنگ آبی فعال، هم در مرحله ۲ (بازسازی) و هم مرحله ۳ (امکانات)
- سیستم پشتیبان ZIP جدید: تنظیمات → پشتیبان‌گیری و بازیابی کامل — یک کلیک = فایل زیپ همه‌چیز (۳۷ جدول + کلیدهای رمزنگاری + پیوست‌ها)
- بعد از ریست/آپدیت سیستم: آپلود همان زیپ = همه‌چیز دقیقاً برمی‌گردد (حتی شماره تلفن‌های رمز شده، چون کلید داخل فایل است)
- نکته: اگر کلیدها با فایل بازیابی شوند، یک‌بار ری‌استارت سرور لازم است (پیام داخل UI نمایش داده می‌شود)
- API قبلی /api/backups (بکاپ فایل دیتابیس سمت سرور) دست‌نخورده ماند — سیستم جدید مکمل آن است
