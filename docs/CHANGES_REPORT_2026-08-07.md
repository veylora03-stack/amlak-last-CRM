# گزارش کامل تغییرات بک‌اند — ۲۰۲۶/۰۸/۰۷

## 📌 خلاصه

پروژه **CRM املاک** (Next.js 16 + Prisma + احراز هویت HMAC سفارشی) به دلیل دو مشکل ریشه‌ای، در **ثبت اطلاعات در بخش‌های مختلف** خطای 500 می‌داد:

1. **فایل `.env` حذف شده بود** → بدون `DATABASE_URL` اتصال به دیتابیس قطع، بدون `ENCRYPTION_KEY` عملیات رمزنگاری تلفن/کد ملی (لید، مشتری، ملک) خطای 500 می‌داد، بدون `SESSION_SECRET` احراز هویت شکست می‌خورد.
2. **یک migration شکست‌خورده** در دیتابیس (`20260803_phase2_indexes_softdelete_relations`) → دیتابیس با اسکیما همگام نبود و کد به ستون‌های `deletedAt` وابسته بود.

علاوه بر رفع این دو، چند **باگ امنیتی و عملکردی** پیدا و فیکس شد (کش ۵ دقیقه‌ای API، لو رفتن هش پسورد در پاسخ‌ها، PII در لاگ حسابرسی، رمزنگاری‌نشده برگشتن تلفن در درخواست‌ها، مسیر هاردکد آپلود، و — **مهم‌ترین** — خرابی کامپایل CSS در Turbopack که کل فرانت را 500 می‌کرد).

**نتیجه نهایی:** تمام بخش‌های اصلی، جانبی و فرعی CRM با یوزر تست موقت تست شدند — همگی بدون خطا (۲۰۰/۲۰۱). مشکل اولیه (ارور موقع ثبت اطلاعات) کاملاً حل شد.

---

## ✅ فایل‌های تغییر داده شده

### ۱. `.env` و `.env.example` — **ایجاد شد**
| مورد | توضیح |
|------|-------|
| `DATABASE_URL` | اتصال SQLite به `db/custom.db` |
| `SESSION_SECRET` | ۴۸ بایت base64url (حداقل ۳۲ کاراکتر الزامی) |
| `ENCRYPTION_KEY` | ۳۲ بایت hex (۶۴ کاراکتر) — رمزنگاری AES-256-GCM فیلدهای حساس |
| `ENCRYPTION_KEY_V2` | کلید دوم برای چرخش کلید (key rotation) |
| `LOG_LEVEL` | سطح لاگ |

> ⚠️ **نکته امنیتی:** `.env` قبلاً در git ترک شده بود و الان حاوی کلیدهای واقعی است. پیشنهاد: `git rm --cached .env` تا سرّی‌ها commit نشوند.

---

### ۲. `docker-entrypoint.sh` — **بازیابی از git history**
فایل حذف شده بود ولی `Dockerfile` به آن وابسته است (`COPY --from=builder` و `ENTRYPOINT`). با `git show HEAD:docker-entrypoint.sh` بازیابی و `chmod +x` شد تا بیلد داکر دوباره کار کند.

---

### ۳. `src/proxy.ts` — **رفع کش ۵ دقیقه‌ای API** 🐛
**قبل:**
```ts
response.headers.set('Cache-Control', 'private, max-age=30, stale-while-revalidate=300');
```
**بعد:**
```ts
response.headers.set('Cache-Control', 'no-store');
```
**مشکل:** مرورگر پاسخ‌های API را تا ۵ دقیقه کش می‌کرد → بعد از ویرایش لید/قرارداد، کاربر داده قدیمی می‌دید. برای CRM با داده لحظه‌ای، `no-store` صحیح است.
**تأیید:** `cache-control: no-store` در هدر واقعی پاسخ.

---

### ۴. `src/lib/audit.ts` — **ماسک PII در لاگ حسابرسی** 🐛
به مجموعه `SENSITIVE_KEYS` اضافه شد:
```
phonePrimary, phoneSecondary, phoneFixed,
nationalId, nationalIdHash,
email, address
```
**مشکل:** تلفن و کد ملی به‌صورت plaintext در `auditLog` ذخیره می‌شد. حالا `[REDACTED]` می‌شود.
**تأیید:** `"phonePrimary":"[REDACTED]"` در لاگ واقعی.

---

### ۵. نشت هش پسورد در پاسخ API — **۶ فایل، ۷ نقطه** 🚨🐛
**مشکل:** include های Prisma با `consultant: true` و `reviewer: true` کل رکورد `User` (شامل فیلد `password` — هش bcrypt) را به کلاینت برمی‌گرداندند.

| فایل | متد | تغییر |
|------|-----|-------|
| `src/app/api/contracts/route.ts` | POST | `consultant: true` → select محدود |
| `src/app/api/contracts/[id]/route.ts` | PUT | `consultant: true` → select محدود |
| `src/app/api/properties/route.ts` | POST | `consultant: true` → select محدود |
| `src/app/api/properties/[id]/route.ts` | GET + PUT | `consultant: true` → select محدود |
| `src/app/api/requirements/route.ts` | POST | `consultant` + `reviewer` → select محدود |
| `src/app/api/requirements/[id]/route.ts` | PUT | `consultant` + `reviewer` → select محدود |

الگوی جایگزین: `consultant: { select: { id: true, name: true, email: true } }`
**تأیید:** تست runtime — `NO PASSWORD LEAKED` در همه پاسخ‌ها. اسکن کامل کدبیس هم هیچ include نشت‌کننده دیگری پیدا نکرد و فرانت از فیلدهای حذف‌شده استفاده نمی‌کند.

---

### ۶. `src/app/api/requirements/route.ts` — **رفع رمزنگاری‌مانده تلفن** 🐛
لیست و ساخت درخواست، تلفن مشتری را **هنوز رمزنگاری‌شده** برمی‌گرداندند (برخلاف بقیه بخش‌ها). با `decryptRelatedEntities` روی پاسخ GET و POST فیکس شد.
**تأیید:** `"phonePrimary":"09127778899"` (decrypt شده) در پاسخ.

---

### ۷. `src/app/api/attachments/route.ts` — **رفع مسیر آپلود هاردکد** 🐛
**مشکل:** مسیر آپلود به‌صورت ثابت بود:
```ts
const UPLOADS_DIR = '/home/z/my-project/public/uploads';
```
این مسیر فقط روی سرور سندباکس اصلی وجود داشت — روی ماشین کاربر آپلود شکست می‌خورد.
**بعد:**
```ts
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
```
**تغییرات همراه (سخت‌سازی):**
- محافظ path traversal دقیق‌تر: `startsWith(path.resolve(UPLOADS_DIR) + path.sep)` تا پوشه هم‌نام (`uploads_evil`) نتواند از چک عبور کند.
- در DELETE مسیر حذف فایل با `path.join` (به‌جای الحاق رشته‌ای).

**تأیید:** آپلود PNG واقعی → 201؛ فایل در `public/uploads/` روی دیسک ذخیره شد؛ سرو از طریق HTTP → 200؛ حذف → 200 و فایل از دیسک پاک شد.

---

### ۸. باگ بحرانی: خرابی کامپایل CSS در Turbopack → `--webpack` 🚨🐛

**مشکل (جدی‌ترین):** ناگهان **کل فرانت و همه صفحات** (حتی API) 500 می‌دادند با خطای:
```
Parsing CSS source code failed — Unexpected token in attribute selector
src/app/globals.css:5876
```
بررسی دقیق نشان داد:
- فایل `globals.css` روی دیسک **سالم** است (۰ null byte، مطابق HEAD).
- اجرای مستقل PostCSS+Tailwind (همان کانفیگ پروژه) خروجی **کاملاً معتبر** تولید می‌کند (۳۰۷KB، ۰ نویسه خراب).
- مشکل از **Turbopack** (پیش‌فرض Next.js 16) است: هنگام تولید CSS برای کلاس‌های Tailwind v4.1 با واریانت arbitrary مثل `data-[state=open]:fade-in-0` و `data-[state=closed]:fade-out-0` (مورد استفاده در کامپوننت‌های shadcn/ui: dialog، popover، select و...) بایت‌های خراب (NUL/ETX) در سلیکتور تولیدی تزریق می‌کند.
- خطا **قطعی** بود (ری‌استارت با کش تمیز هم تکرار شد).

**فیکس:**
| فایل | تغییر |
|------|-------|
| `package.json` | اسکریپت `dev` → `next dev -p 3000 --webpack` |
| `package.json` | اسکریپت `build` → `next build --webpack ...` |
| `next.config.ts` | کامنت توضیحی «چرا webpack — به Turbopack برنگرد» |

**تأیید:** ری‌استارت dev server با `--webpack` → صفحه اصلی 200 با تایتل واقعی «CRM هوشمند مدیریت املاک»، healthz 200، API ها 200. اسکریپت `build` هم به webpack تغییر کرد چون همان باگ را در build هم داشت.

> ℹ️ **نکته:** این یک فیکس در سطح ابزار build است، نه کد اپ. اگر خواستی بعداً به Turbopack برگردی، اول باید ارتقا/فیکس آن باگ CSS در نسخه‌های جدیدتر Next بررسی شود.

---

## 🔧 عملیات غیرفایلی

| عملیات | جزئیات |
|--------|--------|
| `npm install` | نصب دپندنس‌ها (چون `bun` نصب نبود) |
| `npx prisma generate` | ساخت Prisma Client |
| `npx prisma migrate resolve --applied` | رفع migration شکست‌خورده — دیتابیس از قبل با اسکیما همگام بود (همه index ها و `deletedAt` موجود بودند)، فقط رکورد migration درست نبود |
| ری‌استارت dev server با `--webpack` | پس از فیکس باگ Turbopack |
| تست و پاک‌سازی | همه تست‌ها با یوزر موقت انجام و داده‌ها پس از آن **کاملاً پاک شد** (۰ یوزر تست باقی‌مانده) |

---

## 🧪 تست‌های انجام شده (همه ۲۰۰/۲۰۱)

### دور ۱ — بخش‌های اصلی
| بخش | عملیات | نتیجه |
|-----|--------|-------|
| Healthz | `GET /healthz` | ✅ 200 (کلیدها set، DB متصل) |
| احراز هویت | لاگین | ✅ 200 |
| لید | ساخت + لیست + جستجو | ✅ 201 / 200 |
| مشتری | ساخت (رمزنگاری تلفن) | ✅ 201 |
| منطقه/محله | ساخت | ✅ 201 |
| ملک | اجاره‌ای + فروشی + جزئیات | ✅ 201 / 200 |
| قرارداد | ساخت + لیست + جزئیات | ✅ 201 / 200 |
| درخواست | ساخت + لیست (تلفن decrypt) | ✅ 201 / 200 |
| معامله | ساخت + تغییر مرحله (پیپلاین) + history | ✅ 201 / 200 |
| وظیفه | ساخت + لیست + امروز + عقب‌افتاده | ✅ 201 / 200 |
| داشبورد | همه آمار + لیست‌ها | ✅ 200 |
| نشت پسورد | بررسی همه پاسخ‌ها | ✅ هیچ نشتی |

### دور ۲ — واردات/خروجی اکسل، اعلان‌ها، اتوماسیون (بدون باگ)
| بخش | عملیات | نتیجه |
|-----|--------|-------|
| **واردات مشتری** (CSV فارسی) | preview + import واقعی | ✅ preview ۲ ردیف — import ۲ ساخته، ۰ خطا |
| **واردات لید** (CSV فارسی) | preview + import واقعی | ✅ ۲ ساخته، ۰ خطا |
| جستجوی داده‌های واردشده | `customers?search=` و `leads?search=` | ✅ total: 2 + تلفن decrypt شده |
| **خروجی اکسل** | customers / properties / contracts / deadlines / requirements | ✅ فایل xlsx معتبر (۷–۲۰KB) |
| خروجی با ماژول نامعتبر | — | ✅ 400 با پیام واضح |
| **اعلان‌ها** | ساخت → لیست → خواندن → حذف | ✅ توالی کامل 200 |
| **اتوماسیون** | ساخت قانون (تریگر+اکشن) → غیرفعال‌سازی → حذف | ✅ 201 / 200 / 200 |

### دور ۳ — بخش‌های فرعی (attachments، contact-logs، followups، backups)
| بخش | عملیات | نتیجه |
|-----|--------|-------|
| پیگیری | ساخت → لیست → تکمیل (PUT) | ✅ 201 / 200 / 200 |
| لاگ تماس | ساخت → لیست → حذف | ✅ 201 / 200 / 200 |
| ضمیمه | آپلود PNG واقعی → لیست → سرو فایل → حذف (+ پاک‌شدن از دیسک) | ✅ 201 / 200 / 200 / 200 |
| بکاپ | لیست → ساخت → حذف (filename در body) | ✅ 200 / 201 / 200 |

### تایید نهایی
| بررسی | نتیجه |
|-------|-------|
| `tsc --noEmit` | ✅ بدون خطا |
| lint فایل‌های تغییرکرده | ✅ بدون خطا |
| `GET /healthz` + صفحه اصلی `/` | ✅ 200 / 200 (تایتل واقعی) |
| پاک‌سازی | ✅ ۰ یوزر تست، ۰ ضمیمه تست، فایل بکاپ تستی حذف شد |

---

## ✅ تأیید Build با webpack — `next build --webpack` (کامل)

برای اطمینان از اینکه فیکس CSS در **production build** هم پایدار است (نه فقط dev)، یک بار build کامل با webpack اجرا و خروجی standalone تست شد:

| بررسی | نتیجه |
|-------|-------|
| `next build --webpack` | ✅ **exit 0** — کامپایل ۳۰.۵s + TypeScript ۲۳s بدون خطا |
| صفحات استاتیک | ✅ ۳۹/۳۹ ساخته شد |
| روترهای API | ✅ هر ۶۸ روتر |
| **خطای CSS مرگبار** | ✅ **برنگشت** — فقط ۱ **warning غیرمرگبار** (همان rule دیالوگ‌ها؛ یک rule مرده در CSS تولیدی می‌سازد — انیمیشن‌ها کار می‌کنند) |
| `.next/standalone/server.js` | ✅ ساخته شد + `static` و `public` طبق اسکریپت build کپی شد |
| **اجرای واقعی standalone** (پورت 3001) | ✅ فرانت 200 با تایتل واقعی، healthz **200** در حالت production، DB متصل، کلیدها set |
| **CSS تولیدی** | ✅ ۲۴۰KB — **۰ بایت خراب (NUL/ETX)** — برخلاف Turbopack |
| سلیکتور fade-out | ✅ درست مینیمایز شد: `.data-[state=closed]:fade-out-0[data-state="closed"]{--tw-exit-opacity:0}` |

**نکات:**
- 401 لاگین با `admin123` روی build **طبیعی** است (پسورد واقعی ادمین با seed فرق دارد) — endpoint درست 401 می‌دهد، نه 500.
- سرور تست standalone (3001) پس از تست بسته شد؛ dev server با webpack روی **پورت 3000** برگشت.
- خروجی `.next/standalone/` آماده دیپلوی است — قبل از دیپلوی واقعی فقط `db/custom.db` و `docker-entrypoint.sh` (طبق روش دیپلوی پروژه) باید به آن اضافه شود.

---

## 📝 مواردی که «باگ» نبودند (اشتباه تست، نه اپ)

| مشاهده | تحلیل |
|--------|-------|
| 403 روی DELETE ها | محافظت **CSRF** درست کار می‌کند — درخواست بدون هدر `Origin` (مرورگر واقعی همیشه می‌فرستد). با هدر درست: 200 |
| 400 آپلود فایل | اعتبارسنجی نوع فایل — curl تایپ را درست نمی‌فرستاد؛ با فرم واقعی (Blob `image/png`): 201 |
| 500 حذف بکاپ | روتر `filename` را از **body** می‌خواند نه query param — با body: 200 |
| 400 تغییر مرحله مستقیم معامله (NEGOTIATION→WON) | **قانون عمدی کسب‌وکار** — پلن فروش: NEGOTIATION فقط → CLOSING/PROPOSAL/LOST. نه باگ |

---

## ⚠️ نکات مهم

1. **پسورد ادمین عوض نشده** — پسورد `admin@crm.ir` در دیتابیس با `admin123` (seed) فرق دارد؛ کاربر با پسورد خودش لاگین می‌کند.
2. **`.env` در git ترک شده** — پیشنهاد خروج از tracking برای جلوگیری از commit کلیدهای واقعی.
3. **migration در production** — اگر DB تولیدی هم با `db push` ساخته شده باشد، `prisma migrate deploy` همان خطای «index موجود» را می‌دهد؛ راه‌حل: `prisma migrate resolve --applied` در آن محیط هم.
4. **dev/build با webpack** — Turbopack (پیش‌فرض Next 16) روی این ماشین CSS را خراب می‌کند؛ اسکریپت‌های `dev` و `build` به `--webpack` تغییر کردند و در `next.config.ts` توضیح داده شد که به Turbopack برنگردد. قبل از دیپلوی بعدی یک بار `npm run build` کامل اجرا شود.
5. **تغییرات از قبل موجود:** بسیاری از فایل‌های `src/` و فایل‌های حذف‌شده (مستندات، `.zscripts`، `download/`) از قبل در working tree dirty بودند — **به آن‌ها دست نزدم**.

---

## 🗂 فهرست نهایی فایل‌های تغییر داده شده توسط این جلسه

```
.env                                (ایجاد)
.env.example                        (ایجاد)
docker-entrypoint.sh                (بازیابی)
src/proxy.ts                        (کش → no-store)
src/lib/audit.ts                    (ماسک PII)
src/app/api/contracts/route.ts      (نشت پسورد)
src/app/api/contracts/[id]/route.ts (نشت پسورد)
src/app/api/properties/route.ts     (نشت پسورد)
src/app/api/properties/[id]/route.ts (نشت پسورد — GET + PUT)
src/app/api/requirements/route.ts   (نشت پسورد + decrypt تلفن)
src/app/api/requirements/[id]/route.ts (نشت پسورد)
src/app/api/attachments/route.ts    (مسیر هاردکد آپلود → پروژه‌محور + سخت‌سازی)
package.json                        (dev/build → --webpack — رفع باگ Turbopack)
next.config.ts                      (کامنت توضیحی webpack)
docs/CHANGES_REPORT_2026-08-07.md   (این گزارش)
```
