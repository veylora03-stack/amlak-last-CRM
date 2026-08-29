# Amlak CRM

سیستم مدیریت ارتباط با مشتری برای مشاوران املاک، ساخته‌شده با Next.js، Prisma و SQLite.

## اجرای پروژه روی Windows (Localhost)

### پیش‌نیازها

- [Node.js 20 یا بالاتر](https://nodejs.org/)
- Git
- یکی از این دو گزینه برای اجرای اسکریپت‌های پروژه:
  - [Bun](https://bun.sh/) (پیشنهادی؛ اسکریپت seed با Bun اجرا می‌شود)
  - Node.js به‌همراه اجرای دستی اسکریپت‌های Prisma

### نصب و راه‌اندازی با PowerShell

```powershell
git clone https://github.com/veylora03-stack/amlak-last-CRM.git
cd amlak-last-CRM

# نصب وابستگی‌ها
bun install
# در صورت نداشتن Bun: npm ci

# ساخت فایل تنظیمات محلی
Copy-Item .env.example .env
```

فایل `.env` را باز کنید و حداقل این مقادیر را تنظیم کنید:

```env
DATABASE_URL=file:../db/custom.db
SESSION_SECRET=یک-رشته-تصادفی-حداقل-32-کاراکتری
ENCRYPTION_KEY=یک-کلید-hex-دقیقاً-64-کاراکتری
```

برای ساخت مقادیر امن در PowerShell:

```powershell
# SESSION_SECRET
[Convert]::ToHexString((1..32 | ForEach-Object { Get-Random -Maximum 256 }))

# ENCRYPTION_KEY
[Convert]::ToHexString((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

سپس دیتابیس و Prisma را آماده و داده‌های نمونه را ایجاد کنید:

```powershell
bunx prisma generate
bun run db:push
bun run db:seed
```

اجرای برنامه در حالت توسعه:

```powershell
bun run dev
```

یا:

```powershell
npm run dev
```

سپس مرورگر را باز کنید:

- http://localhost:3000
- در صورت نیاز: http://127.0.0.1:3000

### اجرای تولیدی محلی

```powershell
bun run build
bun run start
```

## اطلاعات ورود داده‌های نمونه

پس از اجرای `bun run db:seed`، حساب‌های زیر ساخته می‌شوند:

| نقش | ایمیل | رمز عبور |
|---|---|---|
| مدیر سیستم | `admin@crm.ir` | `admin123` |
| مدیر | `manager@crm.ir` | `manager123` |
| مشاور | `consultant1@crm.ir` | `cons123` |
| مشاور | `consultant2@crm.ir` | `cons123` |
| مشاهده‌گر | `viewer@crm.ir` | `view123` |

> این حساب‌ها فقط برای توسعه و تست هستند. در محیط واقعی بلافاصله رمزها را تغییر دهید و از اطلاعات ورود نمونه استفاده نکنید.

## دستورات مهم

```powershell
bun run lint          # بررسی ESLint
bun run test          # اجرای تست‌های واحد
bunx tsc --noEmit     # بررسی TypeScript
bun run db:push       # همگام‌سازی schema و ساخت بکاپ خودکار دیتابیس
bun run db:seed       # پاک‌سازی و ساخت دوباره داده‌های نمونه
```

> `db:seed` داده‌های فعلی دیتابیس را پاک و داده‌های نمونه را جایگزین می‌کند. قبل از اجرای آن از اطلاعات مهم بکاپ بگیرید.

## ساختار داده محلی

- دیتابیس SQLite در `db/custom.db` قرار می‌گیرد.
- فایل‌های `.env`، دیتابیس و بکاپ‌ها عمداً در Git commit نمی‌شوند.
- برای استفاده از PostgreSQL و Docker به `docker-compose.yml` و `.env.example` مراجعه کنید.

## عیب‌یابی سریع

### خطای نبودن متغیر محیطی

بررسی کنید فایل `.env` در ریشه پروژه وجود داشته باشد و `DATABASE_URL`، `SESSION_SECRET` و `ENCRYPTION_KEY` مقدار معتبر داشته باشند. بعد سرور توسعه را متوقف و دوباره اجرا کنید.

### خطای Prisma یا نبودن جدول‌ها

```powershell
bunx prisma generate
bun run db:push
bun run db:seed
```

### پورت 3000 اشغال است

پروسه‌ای که از پورت 3000 استفاده می‌کند ببندید یا در `package.json` پورت اسکریپت dev را تغییر دهید.

## مجوز و امنیت

این پروژه برای اجرای محلی CRM طراحی شده است. قبل از انتشار عمومی، secretهای واقعی، رمزهای کاربران نمونه، تنظیمات دیتابیس و سیاست‌های دسترسی را بازبینی کنید.
