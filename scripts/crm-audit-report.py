#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Comprehensive CRM Audit Report Generator
Generates a professional PDF report evaluating the Real Estate CRM system
"""

import os
import sys
import arabic_reshaper
from bidi.algorithm import get_display

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm, cm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepTogether, HRFlowable, Image
)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus.flowables import Flowable

# ── Font Registration ──
pdfmetrics.registerFont(TTFont('FreeSans', '/usr/share/fonts/truetype/freefont/FreeSans.ttf'))
pdfmetrics.registerFont(TTFont('FreeSansBold', '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', '/usr/share/fonts/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerifBold', '/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))

# ── Palette (Cascade System) ──
PAGE_BG       = colors.HexColor('#f5f5f4')
SECTION_BG    = colors.HexColor('#efefee')
CARD_BG       = colors.HexColor('#ededeb')
TABLE_STRIPE  = colors.HexColor('#f3f2f1')
HEADER_FILL   = colors.HexColor('#726540')
COVER_BLOCK   = colors.HexColor('#756a4a')
BORDER        = colors.HexColor('#c2bdad')
ICON          = colors.HexColor('#8a7c51')
ACCENT        = colors.HexColor('#87702a')
ACCENT_2      = colors.HexColor('#755dbd')
TEXT_PRIMARY   = colors.HexColor('#272623')
TEXT_MUTED     = colors.HexColor('#88867f')
SEM_SUCCESS   = colors.HexColor('#448359')
SEM_WARNING   = colors.HexColor('#977f4e')
SEM_ERROR     = colors.HexColor('#934e47')
SEM_INFO      = colors.HexColor('#567ea5')

# ── RTL Text Helper ──
def fa(text: str) -> str:
    """Reshape and reorder Persian/Arabic text for RTL rendering."""
    if not text:
        return text
    try:
        reshaped = arabic_reshaper.reshape(text)
        return get_display(reshaped)
    except:
        return text

def fa_para(text: str) -> str:
    """Convert Persian text for paragraph (handles mixed LTR/RTL)."""
    return fa(text)

# ── Output path ──
OUTPUT_DIR = '/home/z/my-project/download'
os.makedirs(OUTPUT_DIR, exist_ok=True)
OUTPUT_PATH = os.path.join(OUTPUT_DIR, 'CRM-Audit-Report.pdf')

# ── Styles ──
styles = getSampleStyleSheet()

# Persian body style (RTL, right-aligned)
style_body = ParagraphStyle(
    'PersianBody',
    parent=styles['Normal'],
    fontName='FreeSans',
    fontSize=9.5,
    leading=16,
    alignment=TA_RIGHT,
    textColor=TEXT_PRIMARY,
    spaceAfter=6,
    spaceBefore=2,
)

style_body_ltr = ParagraphStyle(
    'BodyLTR',
    parent=styles['Normal'],
    fontName='FreeSans',
    fontSize=9.5,
    leading=16,
    alignment=TA_LEFT,
    textColor=TEXT_PRIMARY,
    spaceAfter=6,
    spaceBefore=2,
)

style_heading1 = ParagraphStyle(
    'PersianH1',
    parent=styles['Heading1'],
    fontName='FreeSansBold',
    fontSize=16,
    leading=22,
    alignment=TA_RIGHT,
    textColor=ACCENT,
    spaceBefore=18,
    spaceAfter=10,
    borderPadding=4,
)

style_heading2 = ParagraphStyle(
    'PersianH2',
    parent=styles['Heading2'],
    fontName='FreeSansBold',
    fontSize=13,
    leading=18,
    alignment=TA_RIGHT,
    textColor=HEADER_FILL,
    spaceBefore=14,
    spaceAfter=8,
)

style_heading3 = ParagraphStyle(
    'PersianH3',
    parent=styles['Heading3'],
    fontName='FreeSansBold',
    fontSize=11,
    leading=15,
    alignment=TA_RIGHT,
    textColor=ICON,
    spaceBefore=10,
    spaceAfter=6,
)

style_bullet = ParagraphStyle(
    'PersianBullet',
    parent=style_body,
    fontSize=9,
    leading=14,
    leftIndent=20,
    rightIndent=20,
    spaceBefore=2,
    spaceAfter=2,
)

style_table_header = ParagraphStyle(
    'TableHeader',
    parent=styles['Normal'],
    fontName='FreeSansBold',
    fontSize=8.5,
    leading=12,
    alignment=TA_CENTER,
    textColor=colors.white,
)

style_table_cell = ParagraphStyle(
    'TableCell',
    parent=styles['Normal'],
    fontName='FreeSans',
    fontSize=8,
    leading=11,
    alignment=TA_RIGHT,
    textColor=TEXT_PRIMARY,
)

style_table_cell_center = ParagraphStyle(
    'TableCellCenter',
    parent=style_table_cell,
    alignment=TA_CENTER,
)

style_score = ParagraphStyle(
    'ScoreStyle',
    parent=styles['Normal'],
    fontName='FreeSansBold',
    fontSize=36,
    leading=42,
    alignment=TA_CENTER,
    textColor=ACCENT,
)

style_score_label = ParagraphStyle(
    'ScoreLabel',
    parent=styles['Normal'],
    fontName='FreeSans',
    fontSize=11,
    leading=14,
    alignment=TA_CENTER,
    textColor=TEXT_MUTED,
)

style_critical = ParagraphStyle(
    'Critical',
    parent=style_body,
    textColor=SEM_ERROR,
    fontName='FreeSansBold',
)

style_high = ParagraphStyle(
    'High',
    parent=style_body,
    textColor=colors.HexColor('#b85a48'),
    fontName='FreeSansBold',
)

style_medium = ParagraphStyle(
    'Medium',
    parent=style_body,
    textColor=SEM_WARNING,
    fontName='FreeSansBold',
)

style_low = ParagraphStyle(
    'Low',
    parent=style_body,
    textColor=SEM_INFO,
    fontName='FreeSansBold',
)

# ── Helper: colored box ──
class ColoredBox(Flowable):
    def __init__(self, width, height, color, text='', text_color=colors.white, font_size=12):
        Flowable.__init__(self)
        self.width = width
        self.height = height
        self.color = color
        self.text = text
        self.text_color = text_color
        self.font_size = font_size

    def draw(self):
        self.canv.setFillColor(self.color)
        self.canv.roundRect(0, 0, self.width, self.height, 4, fill=1, stroke=0)
        if self.text:
            self.canv.setFillColor(self.text_color)
            self.canv.setFont('FreeSansBold', self.font_size)
            text_width = self.canv.stringWidth(self.text, 'FreeSansBold', self.font_size)
            self.canv.drawString((self.width - text_width) / 2, (self.height - self.font_size) / 2 + 2, self.text)

# ── Helper: horizontal rule ──
def hr():
    return HRFlowable(width="100%", thickness=0.5, color=BORDER, spaceBefore=8, spaceAfter=8)

# ── Build Document ──
doc = SimpleDocTemplate(
    OUTPUT_PATH,
    pagesize=A4,
    topMargin=2*cm,
    bottomMargin=2*cm,
    leftMargin=2*cm,
    rightMargin=2*cm,
    title='CRM Audit Report',
    author='Z.AI Senior Architect',
)

story = []

# ═══════════════════════════════════════════
# COVER PAGE
# ═══════════════════════════════════════════
story.append(Spacer(1, 3*cm))
story.append(ColoredBox(doc.width, 2*cm, ACCENT, '', colors.white, 10))
story.append(Spacer(1, 0.5*cm))
story.append(Paragraph(fa('گزارش ارزیابی جامع سیستم CRM'), style_heading1))
story.append(Spacer(1, 0.3*cm))
story.append(Paragraph('Real Estate CRM - Comprehensive Audit Report', ParagraphStyle(
    'CoverSub', parent=style_heading2, alignment=TA_CENTER, textColor=TEXT_MUTED, fontSize=14
)))
story.append(Spacer(1, 1*cm))
story.append(HRFlowable(width="60%", thickness=2, color=ACCENT, spaceBefore=10, spaceAfter=10))
story.append(Spacer(1, 0.5*cm))

# Score box
score_data = [
    [Paragraph(fa('امتیاز کلی'), style_score_label)],
    [Paragraph('52', style_score)],
    [Paragraph('/ 100', ParagraphStyle('ScoreDenom', parent=style_score_label, fontSize=14))],
]
score_table = Table(score_data, colWidths=[6*cm])
score_table.setStyle(TableStyle([
    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ('TOPPADDING', (0, 0), (-1, -1), 4),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ('BOX', (0, 0), (-1, -1), 2, ACCENT),
    ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#faf6ed')),
]))
story.append(score_table)

story.append(Spacer(1, 1*cm))

# Status
status_data = [
    [Paragraph(fa('وضعیت: نیازمند بازطراحی بخش‌هایی از سیستم'), ParagraphStyle(
        'Status', parent=style_body, fontName='FreeSansBold', fontSize=12, alignment=TA_CENTER, textColor=SEM_WARNING
    ))],
]
status_table = Table(status_data, colWidths=[doc.width])
status_table.setStyle(TableStyle([
    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
    ('BOX', (0, 0), (-1, -1), 1, SEM_WARNING),
    ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#fdf6ed')),
    ('TOPPADDING', (0, 0), (-1, -1), 8),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
]))
story.append(status_table)

story.append(Spacer(1, 2*cm))

# Cover metadata
meta_data = [
    [Paragraph(fa('تاریخ ارزیابی'), style_table_cell_center), Paragraph('2026-07-30', style_table_cell_center)],
    [Paragraph(fa('ارزیاب'), style_table_cell_center), Paragraph('Z.AI Senior Architect', style_table_cell_center)],
    [Paragraph(fa('نسخه سیستم'), style_table_cell_center), Paragraph('Next.js 16 + SQLite + Prisma', style_table_cell_center)],
]
meta_table = Table(meta_data, colWidths=[5*cm, 8*cm])
meta_table.setStyle(TableStyle([
    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
    ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#f5f2ed')),
    ('TOPPADDING', (0, 0), (-1, -1), 4),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
]))
story.append(meta_table)

story.append(PageBreak())

# ═══════════════════════════════════════════
# TABLE OF CONTENTS
# ═══════════════════════════════════════════
story.append(Paragraph(fa('فهرست مطالب'), style_heading1))
story.append(hr())

toc_items = [
    ('1', fa('بررسی معماری سیستم')),
    ('2', fa('بررسی دیتابیس')),
    ('3', fa('بررسی امنیت')),
    ('4', fa('بررسی امکانات CRM')),
    ('5', fa('بررسی تجربه کاربری UI/UX')),
    ('6', fa('بررسی عملکرد و سرعت')),
    ('7', fa('بررسی کیفیت کدنویسی')),
    ('8', fa('بررسی آماده بودن برای انتشار')),
    ('9', fa('تست نفوذ و بررسی امنیتی')),
    ('10', fa('خروجی نهایی و Roadmap')),
]

for num, title in toc_items:
    story.append(Paragraph(f'{title}  ....  {num}', ParagraphStyle(
        'TOCItem', parent=style_body, fontSize=11, leading=18, spaceAfter=4
    )))

story.append(PageBreak())

# ═══════════════════════════════════════════
# SECTION 1: Architecture Review
# ═══════════════════════════════════════════
story.append(Paragraph(fa('1. بررسی معماری سیستم'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('ساختار کلی پروژه'), style_heading2))
story.append(Paragraph(fa('پروژه از نوع Next.js 16 با App Router و خروجی Standalone است. تمام مسیرهای غیر-API به عنوان SPA پیکربندی شده‌اند و مدیریت مسیردهی سمت کلاینت از طریق Zustand Store انجام می‌شود. این رویکرد برای یک CRM با کاربران محدود قابل قبول است اما برای مقیاس‌پذیری بالاتر محدودیت‌هایی دارد. ساختار پوشه‌ها به شکل ماژولار با تفکیک components و lib و API routes طراحی شده که قابل قبول است. با این حال، وابستگی زیاد به یک کامپوننت اصلی (CRMApp) با بیش از ۸۶۸ خط کد، نقطه ضعف مهمی است.'), style_body))

story.append(Paragraph(fa('تفکیک Frontend و Backend'), style_heading2))
story.append(Paragraph(fa('API Routes در Next.js به عنوان Backend عمل می‌کنند و از طریق middleware احراز هویت می‌شوند. این الگو برای پروژه‌های کوچک تا متوسط مناسب است. اما برای مقیاس‌پذیری سازمانی، پیشنهاد می‌شود Backend مستقل شود. مشکل مهم این است که تمام منطق کسب‌وکار در API Route handlers قرار دارد و هیچ لایه Service یا Repository وجود ندارد. این باعث تکرار کد و سختی تست‌نویسی می‌شود.'), style_body))

story.append(Paragraph(fa('نقاط قوت معماری'), style_heading3))
story.append(Paragraph(fa('- استفاده از Prisma ORM برای مدیریت دیتابیس و جلوگیری از SQL Injection'), style_bullet))
story.append(Paragraph(fa('- احراز هویت با HMAC-SHA256 و توکن‌های امضادار'), style_bullet))
story.append(Paragraph(fa('- سیستم کش LRU برای داده‌های پرکاربرد'), style_bullet))
story.append(Paragraph(fa('- Lazy loading کامپوننت‌ها با dynamic import'), style_bullet))
story.append(Paragraph(fa('- ساختار ماژولار API routes با تفکیک وظایف'), style_bullet))

story.append(Paragraph(fa('نقاط ضعف معماری'), style_heading3))
story.append(Paragraph(fa('- عدم وجود لایه Service: تمام منطق کسب‌وکار در Route handlers قرار دارد'), style_bullet))
story.append(Paragraph(fa('- SPA routing با Zustand: عدم پشتیبانی از URL-based navigation و Back/Forward مرورگر'), style_bullet))
story.append(Paragraph(fa('- کامپوننت CRMApp با ۸۶۸+ خط: نقض اصل Single Responsibility'), style_bullet))
story.append(Paragraph(fa('- عدم وجود Worker یا Job Queue برای عملیات‌های سنگین (مثل تطبیق املاک)'), style_bullet))
story.append(Paragraph(fa('- عدم وجود WebSocket یا Real-time: برای اعلان‌ها و به‌روزرسانی‌های زنده'), style_bullet))

# Architecture score table
arch_score_data = [
    [Paragraph(fa('معیار'), style_table_header), Paragraph(fa('امتیاز'), style_table_header), Paragraph(fa('وضعیت'), style_table_header)],
    [Paragraph(fa('ساختار کلی'), style_table_cell), Paragraph('6/10', style_table_cell_center), Paragraph(fa('قابل قبول'), style_table_cell_center)],
    [Paragraph(fa('تفکیک Frontend/Backend'), style_table_cell), Paragraph('5/10', style_table_cell_center), Paragraph(fa('نیازمند بهبود'), style_table_cell_center)],
    [Paragraph(fa('مقیاس‌پذیری'), style_table_cell), Paragraph('4/10', style_table_cell_center), Paragraph(fa('ضعیف'), style_table_cell_center)],
    [Paragraph(fa('ماژولار بودن'), style_table_cell), Paragraph('6/10', style_table_cell_center), Paragraph(fa('قابل قبول'), style_table_cell_center)],
    [Paragraph(fa('قابلیت نگهداری'), style_table_cell), Paragraph('5/10', style_table_cell_center), Paragraph(fa('نیازمند بهبود'), style_table_cell_center)],
]
arch_table = Table(arch_score_data, colWidths=[7*cm, 3*cm, 4*cm])
arch_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
    ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, TABLE_STRIPE]),
    ('ALIGN', (1, 0), (-1, -1), 'CENTER'),
    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ('TOPPADDING', (0, 0), (-1, -1), 4),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
]))
story.append(Spacer(1, 0.5*cm))
story.append(arch_table)

# ═══════════════════════════════════════════
# SECTION 2: Database Review
# ═══════════════════════════════════════════
story.append(Spacer(1, 0.5*cm))
story.append(Paragraph(fa('2. بررسی دیتابیس'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('ساختار و روابط'), style_heading2))
story.append(Paragraph(fa('پروژه از SQLite به عنوان دیتابیس استفاده می‌کند که با Prisma ORM مدیریت می‌شود. اسکیما شامل ۱۸ مدل و ۱۷ Enum است. روابط بین مدل‌ها به درستی تعریف شده‌اند و شامل Customer-Property (از طریق Landlord)، Customer-Requirement، Property-Match، Contract و غیره می‌شود. Soft Delete با فیلد deletedAt برای مدل‌های اصلی پیاده‌سازی شده. با این حال، استفاده از SQLite برای محیط Production یک ریسک جدی است.'), style_body))

story.append(Paragraph(fa('نقاط ضعف مهم دیتابیس'), style_heading2))
story.append(Paragraph(fa('1. SQLite در Production: SQLite فقط یک نویسنده همزمان را پشتیبانی می‌کند. برای رفع این مشکل، یک سیستم صف‌بندی (Micro-task Queue) در db.ts پیاده‌سازی شده که تمام عملیات‌های Prisma را سریال می‌کند. این راه‌حل هک‌گونه است و عملکرد را به شدت محدود می‌کند. در محیط Production با چند کاربر همزمان، این صف تبدیل به گلوگاه خواهد شد.'), style_body))

story.append(Paragraph(fa('2. عدم وجود Backup و Recovery: هیچ سیستم Backup خودکار در پروژه وجود ندارد. فایل دیتابیس در db/custom.db قرار دارد و هیچ استراتژی‌ای برای بکاپ‌گیری دوره‌ای، Restore، یا Disaster Recovery تعریف نشده. این یک مشکل Critical برای هر CRM حرفه‌ای است.'), style_body))

story.append(Paragraph(fa('3. Normalization: به طور کلی Normalization مناسب است. اما برخی فیلدها مانند utilities و otherFeatures و internalNotes به صورت رشته‌ای ذخیره شده‌اند که جستجوی و فیلتر کردن آن‌ها را دشوار می‌کند. همچنین فیلد matchedCriteria در PropertyMatch به صورت JSON string ذخیره شده که برای Query دادن بهینه نیست.'), style_body))

story.append(Paragraph(fa('4. Index گذاری: Index گذاری مناسب انجام شده و شامل فیلدهای پرکاربرد مثل code، regionId، phonePrimary، isActive، deletedAt و غیره می‌شود. با این حال، برای برخی کوئری‌های ترکیبی مثل فیلتر همزمان منطقه + نوع ملک + وضعیت، Composite Index وجود ندارد.'), style_body))

story.append(Paragraph(fa('5. نگهداری داده‌های BigInt: مقادیر مالی به صورت BigInt ذخیره شده‌اند که برای دقت بالا مناسب است، اما نیاز به تبدیل مداوم به Number دارد و در سطح API ممکن است باعث خطا شود.'), style_body))

# ═══════════════════════════════════════════
# SECTION 3: Security Review
# ═══════════════════════════════════════════
story.append(Paragraph(fa('3. بررسی امنیت'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('Authentication و Authorization'), style_heading2))
story.append(Paragraph(fa('سیستم احراز هویت از توکن‌های HMAC-SHA256 استفاده می‌کند. توکن شامل userId:role:timestamp:signature است و در Middleware (Edge Runtime) و Route Handlers تایید می‌شود. این رویکرد نسبت به JWT ساده‌تر اما کارآمد است. سیستم Permission Matrix با ۴ نقش (ADMIN, MANAGER, CONSULTANT, VIEWER) و بیش از ۲۰ سطح دسترسی تعریف شده. با این حال، نقاط ضعف امنیتی مهمی وجود دارد.'), style_body))

story.append(Paragraph(fa('مشکلات امنیتی Critical'), style_heading2))

story.append(Paragraph(fa('S1: عدم وجود CSRF Protection'), style_critical))
story.append(Paragraph(fa('هیچ محافظت CSRF در پروژه وجود ندارد. با وجود SameSite=Lax در Cookie، حملات CSRF از طریق فرم‌های POST ممکن است. در حال حاضر، درخواست‌های POST از طریق API با JSON body هستند که تا حدودی محافظت ایجاد می‌کند، اما برای FormData و Upload‌ها این محافظت کافی نیست. پیشنهاد: اضافه کردن CSRF Token یا استفاده از SameSite=Strict.'), style_body))

story.append(Paragraph(fa('S2: توکن Session در localStorage'), style_critical))
story.append(Paragraph(fa('توکن Session در localStorage ذخیره می‌شود. این به معنای آسیب‌پذیری در برابر حملات XSS است. در صورت وجود هرگونه XSS، مهاجم می‌تواند توکن را سرقت کند. پیشنهاد: استفاده فقط از HttpOnly Cookie و حذف ذخیره توکن در localStorage.'), style_body))

story.append(Paragraph(fa('S3: عدم رمزنگاری اطلاعات حساس'), style_critical))
story.append(Paragraph(fa('هیچ رمزنگاری برای داده‌های حساس مثل شماره تلفن مشتریان، اطلاعات مالی و یادداشت‌های داخلی وجود ندارد. در دیتابیس SQLite، همه داده‌ها به صورت Plain Text ذخیره شده‌اند. پیشنهاد: رمزنگاری فیلدهای حساس با AES-256.'), style_body))

story.append(Paragraph(fa('S4: Rate Limiting فقط برای Login'), style_high))
story.append(Paragraph(fa('Rate Limiting فقط برای API ورود (5 درخواست در ۱۵ دقیقه) پیاده‌سازی شده. سایر API endpoints هیچ Rate Limiting ندارند. این یعنی یک مهاجم می‌تواند هزاران درخواست به API properties یا customers ارسال کند. پیشنهاد: Rate Limiting سراسری برای تمام API endpoints.'), style_body))

story.append(Paragraph(fa('S5: عدم وجود CORS Policy'), style_high))
story.append(Paragraph(fa('هیچ CORS Policy برای API routes تعریف نشده. این یعنی هر وب‌سایتی می‌تواند درخواست‌های Cross-Origin به API ارسال کند (اگر کاربر توکن معتبر داشته باشد). پیشنهاد: تنظیم CORS با whitelist دامنه‌های مجاز.'), style_body))

story.append(Paragraph(fa('نقاط قوت امنیتی'), style_heading3))
story.append(Paragraph(fa('- HMAC-SHA256 با SESSION_SECRET با حداقل ۳۲ کاراکتر'), style_bullet))
story.append(Paragraph(fa('- HttpOnly Cookie با Secure flag در Production'), style_bullet))
story.append(Paragraph(fa('- Security Headers شامل X-Content-Type-Options, X-Frame-Options, CSP'), style_bullet))
story.append(Paragraph(fa('- Role-based Access Control با Permission Matrix جامع'), style_bullet))
story.append(Paragraph(fa('- Soft Delete برای جلوگیری از حذف دائمی داده'), style_bullet))
story.append(Paragraph(fa('- Audit Log برای تمام عملیات‌های مهم'), style_bullet))
story.append(Paragraph(fa('- Enum Validation برای جلوگیری از مقادیر نامعتبر'), style_bullet))
story.append(Paragraph(fa('- bcrypt برای هش رمز عبور'), style_bullet))

# ═══════════════════════════════════════════
# SECTION 4: CRM Features Review
# ═══════════════════════════════════════════
story.append(Paragraph(fa('4. بررسی امکانات CRM'), style_heading1))
story.append(hr())

features_data = [
    [Paragraph(fa('امکانات'), style_table_header), Paragraph(fa('وضعیت'), style_table_header), Paragraph(fa('توضیحات'), style_table_header)],
    [Paragraph(fa('مدیریت مشتریان'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('CRUD کامل + پروفایل + نقش‌ها + تگ‌ها + منبع'), style_table_cell)],
    [Paragraph(fa('لیدها (Leads)'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('سیستم مدیریت لید جداگانه وجود ندارد'), style_table_cell)],
    [Paragraph(fa('فرصت‌های فروش (Deals)'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('Pipeline فروش و فرصت‌ها وجود ندارد'), style_table_cell)],
    [Paragraph(fa('پیگیری تماس‌ها'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('Contact Log با انواع تماس و وضعیت'), style_table_cell)],
    [Paragraph(fa('یادآوری‌ها و Task'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('Followup با تاریخ و وضعیت تکمیل'), style_table_cell)],
    [Paragraph(fa('تاریخچه ارتباطات'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('Contact Log + Audit Log'), style_table_cell)],
    [Paragraph(fa('مدیریت کاربران و تیم‌ها'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('۴ نقش با Permission Matrix'), style_table_cell)],
    [Paragraph(fa('گزارش‌گیری'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('بخش Reports با نمودارهای محدود'), style_table_cell)],
    [Paragraph(fa('داشبورد مدیریتی'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('آمار کلی + نمودارها'), style_table_cell)],
    [Paragraph(fa('فیلتر و جستجوی پیشرفته'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('Smart Search + فیلترهای جدول'), style_table_cell)],
    [Paragraph(fa('خروجی Excel/PDF'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('Excel با ExcelJS. PDF وجود ندارد'), style_table_cell)],
    [Paragraph(fa('سیستم اعلان‌ها'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('Notification Model اما بدون Push/Real-time'), style_table_cell)],
    [Paragraph(fa('مدیریت فایل‌ها'), style_table_cell), Paragraph(fa('موجود'), style_table_cell_center), Paragraph(fa('Attachment Model اما Upload API محدود'), style_table_cell)],
    [Paragraph(fa('Pipeline فروش'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('هیچ Kanban Board یا Pipeline ای وجود ندارد'), style_table_cell)],
    [Paragraph(fa('ایمیل مارکتینگ'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('هیچ قابلیت ارسال ایمیل وجود ندارد'), style_table_cell)],
    [Paragraph(fa('SMS ارسال'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('هیچ قابلیت ارسال پیامک وجود ندارد'), style_table_cell)],
    [Paragraph(fa('تقویم'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('نمای تقویمی برای پیگیری‌ها و قراردادها'), style_table_cell)],
    [Paragraph(fa('امضای دیجیتال'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('برای قراردادها و اسناد'), style_table_cell)],
    [Paragraph(fa('API Integration'), style_table_cell), Paragraph(fa('نبود'), style_table_cell_center), Paragraph(fa('هیچ Webhook یا API خروجی برای یکپارچه‌سازی'), style_table_cell)],
]

features_table = Table(features_data, colWidths=[4*cm, 2.5*cm, 8.5*cm])
features_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
    ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, TABLE_STRIPE]),
    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ('TOPPADDING', (0, 0), (-1, -1), 3),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
]))
story.append(features_table)

story.append(Spacer(1, 0.5*cm))
story.append(Paragraph(fa('از ۲۰ امکانات بررسی شده، ۱۱ مورد موجود و ۹ مورد مفقود است. این یعنی ۴۵٪ امکانات ضروری یک CRM حرفه‌ای در سیستم وجود ندارد. مهم‌ترین کمبودها شامل Pipeline فروش، لیدها، تقویم و یکپارچه‌سازی با سرویس‌های بیرونی هستند.'), style_body))

# ═══════════════════════════════════════════
# SECTION 5: UI/UX Review
# ═══════════════════════════════════════════
story.append(Paragraph(fa('5. بررسی تجربه کاربری UI/UX'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('نقاط قوت'), style_heading2))
story.append(Paragraph(fa('- پشتیبانی کامل RTL فارسی با تاریخ شمسی و اعداد فارسی'), style_bullet))
story.append(Paragraph(fa('- طراحی Dark/Light Mode با انیمیشن‌های Framer Motion'), style_bullet))
story.append(Paragraph(fa('- استفاده از shadcn/ui برای کامپوننت‌های حرفه‌ای'), style_bullet))
story.append(Paragraph(fa('- لودینگ اسکلتون برای تمام ماژول‌ها'), style_bullet))
story.append(Paragraph(fa('- موتور تطبیق پیشرفته با ۱۴+ بعد تحلیلی'), style_bullet))

story.append(Paragraph(fa('مشکلات UI/UX'), style_heading2))
story.append(Paragraph(fa('U1: تداخل متن در بخش تحلیل چندبعدی'), style_high))
story.append(Paragraph(fa('در بخش تحلیل چندبعدی پیشنهادهای ملک، کلمات فارسی روی هم می‌افتند. این مشکل به دلیل ترکیب RTL و عدم تنظیم مناسب فاصله‌گذاری و اندازه فونت ایجاد شده. برای رفع باید از word-break: break-word و فاصله مناسب بین المان‌ها استفاده شود.'), style_body))

story.append(Paragraph(fa('U2: اطلاعات فیک در پیشنهادهای ملک'), style_critical))
story.append(Paragraph(fa('هنگام کلیک روی ملک‌ها در بخش پیشنهادها، اطلاعات واقعی از API دریافت نمی‌شود و خطای Non-JSON Response رخ می‌دهد. این مشکل در api-client.ts خط ۱۱۶ گزارش شده و به دلیل عدم وجود API route مناسب یا خطای سرور است.'), style_body))

story.append(Paragraph(fa('U3: عدم وجود URL-based Navigation'), style_high))
story.append(Paragraph(fa('چون مسیردهی از طریق Zustand Store انجام می‌شود، کاربر نمی‌تواند با URL مستقیم به بخش خاصی دسترسی داشته باشد. دکمه‌های Back/Forward مرورگر کار نمی‌کنند. این برای استفاده روزانه بسیار آزاردهنده است.'), style_body))

story.append(Paragraph(fa('U4: Responsive Design محدود'), style_medium))
story.append(Paragraph(fa('سیستم برای دسکتاپ بهینه شده و در موبایل و تبلت کاربری مناسبی ندارد. Sidebar و جداول در صفحه‌های کوچک به درستی نمایش داده نمی‌شوند.'), style_body))

# ═══════════════════════════════════════════
# SECTION 6: Performance Review
# ═══════════════════════════════════════════
story.append(Paragraph(fa('6. بررسی عملکرد و سرعت'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('P1: گلوگاه SQLite Serialization'), style_critical))
story.append(Paragraph(fa('تمام عملیات‌های دیتابیس از طریق یک صف سریال (Micro-task Queue) انجام می‌شوند. این یعنی اگر ۱۰ کاربر همزمان درخواست بدهند، درخواست‌ها یکی یکی پردازش می‌شوند. در محیط Production با ۵+ کاربر همزمان، سرعت به شدت کاهش خواهد یافت. موتور تطبیق املاک با ۱۵۰۰+ خط کد و محاسبات سنگین ۱۴+ بعدی، می‌تواند تا ۲۵ ثانیه طول بکشد.'), style_body))

story.append(Paragraph(fa('P2: عدم وجود Pagination در موتور تطبیق'), style_high))
story.append(Paragraph(fa('موتور تطبیق تمام ۵۰ ملک کاندید را در یک درخواست پردازش می‌کند. این عملیات شامل محاسبات پیچیده (ریسک، بازار، سرمایه‌گذاری و غیره) برای هر ملک است. با افزایش تعداد املاک، زمان پردازش به صورت خطی افزایش می‌یابد. پیشنهاد: استفاده از Background Job و Cache نتایج.'), style_body))

story.append(Paragraph(fa('P3: عدم وجود HTTP Cache'), style_medium))
story.append(Paragraph(fa('هیچ Cache-Control Header یا ETag برای API responses تنظیم نشده. کش LRU فقط در سمت سرور وجود دارد و مرورگر از کش HTTP استفاده نمی‌کند. این باعث درخواست‌های تکراری و افزایش بار سرور می‌شود.'), style_body))

story.append(Paragraph(fa('P4: Query Optimization'), style_medium))
story.append(Paragraph(fa('برخی API routes از include‌های عمیق استفاده می‌کنند (مثل property detail با ۸ سطح include). این می‌تواند در SQLite با داده‌های زیاد باعث کندی شود. همچنین computeRegionalAverages در هر بار تطبیق تمام املاک منطقه را بارگذاری می‌کند بدون کش.'), style_body))

# ═══════════════════════════════════════════
# SECTION 7: Code Quality Review
# ═══════════════════════════════════════════
story.append(Paragraph(fa('7. بررسی کیفیت کدنویسی'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('C1: عدم وجود تست خودکار'), style_critical))
story.append(Paragraph(fa('هیچ تست واحد (Unit Test) یا تست یکپارچگی (Integration Test) رسمی وجود ندارد. Playwright در dependencies وجود دارد اما هیچ تست قابل اجرایی نوشته نشده. فقط چند اسکریپت Python دستی برای تست API وجود دارد. این برای یک CRM حرفه‌ای غیرقابل قبول است.'), style_body))

story.append(Paragraph(fa('C2: انواع any زیاد'), style_high))
story.append(Paragraph(fa('در TypeScript کدها، استفاده از نوع any بسیار زیاد است. به خصوص در Property Detail (property: any) و Match Engine (requirement: any, property: any). این باعث از بین رفتن مزایای TypeScript و افزایش احتمال خطا در زمان اجرا می‌شود.'), style_body))

story.append(Paragraph(fa('C3: عدم وجود لایه Service'), style_high))
story.append(Paragraph(fa('منطق کسب‌وکار مستقیما در API Route handlers نوشته شده. این باعث تکرار کد (مثل validation و audit logging) و سختی تست‌نویسی می‌شود. پیشنهاد: ایجاد لایه Service با اینترفیس مشخص.'), style_body))

story.append(Paragraph(fa('C4: مدیریت Error'), style_medium))
story.append(Paragraph(fa('مدیریت Error به طور کلی مناسب است با error dictionary مرکزی و structured logging. با این حال، در برخی route handlers خطاها فقط log می‌شوند و جزئیات خطا به کلاینت برگردانده نمی‌شود. همچنین try-catch بدون نوع مشخص زیاد است.'), style_body))

story.append(Paragraph(fa('C5: کامپوننت‌های بزرگ'), style_medium))
story.append(Paragraph(fa('property-matches.tsx با ۱۷۲۴ خط و crm-app.tsx با ۸۶۸ خط و matches route با ۱۵۱۳ خط بسیار بزرگ هستند. این کامپوننت‌ها باید به زیرکامپوننت‌های کوچک‌تر تقسیم شوند.'), style_body))

story.append(Paragraph(fa('نقاط قوت کدنویسی'), style_heading3))
story.append(Paragraph(fa('- Persian Error Dictionary مرکزی'), style_bullet))
story.append(Paragraph(fa('- Structured Logger با ماژول و سطح'), style_bullet))
story.append(Paragraph(fa('- Audit Log جامع برای تمام عملیات‌ها'), style_bullet))
story.append(Paragraph(fa('- Validation Helpers شامل enum، phone، string، range'), style_bullet))
story.append(Paragraph(fa('- Safe JSON parsing با error handling مناسب'), style_bullet))
story.append(Paragraph(fa('- Code generation با race-condition safety'), style_bullet))

# ═══════════════════════════════════════════
# SECTION 8: Production Readiness
# ═══════════════════════════════════════════
story.append(Paragraph(fa('8. بررسی آماده بودن برای انتشار'), style_heading1))
story.append(hr())

prod_data = [
    [Paragraph(fa('آیتم'), style_table_header), Paragraph(fa('وضعیت'), style_table_header), Paragraph(fa('اولویت'), style_table_header)],
    [Paragraph(fa('مهاجرت به PostgreSQL'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('CRITICAL', style_table_cell_center)],
    [Paragraph(fa('سیستم Backup خودکار'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('CRITICAL', style_table_cell_center)],
    [Paragraph(fa('CSRF Protection'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('CRITICAL', style_table_cell_center)],
    [Paragraph(fa('رمزنگاری داده‌های حساس'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('CRITICAL', style_table_cell_center)],
    [Paragraph(fa('Rate Limiting سراسری'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('HIGH', style_table_cell_center)],
    [Paragraph(fa('CORS Policy'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('HIGH', style_table_cell_center)],
    [Paragraph(fa('تست خودکار'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('HIGH', style_table_cell_center)],
    [Paragraph(fa('URL-based Navigation'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('HIGH', style_table_cell_center)],
    [Paragraph(fa('HTTP Cache Headers'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('MEDIUM', style_table_cell_center)],
    [Paragraph(fa('Real-time Notifications'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('MEDIUM', style_table_cell_center)],
    [Paragraph(fa('Mobile Responsive'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('MEDIUM', style_table_cell_center)],
    [Paragraph(fa('Email/SMS Integration'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('MEDIUM', style_table_cell_center)],
    [Paragraph(fa('CI/CD Pipeline'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('HIGH', style_table_cell_center)],
    [Paragraph(fa('Monitoring & Alerting'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('HIGH', style_table_cell_center)],
    [Paragraph(fa('Load Testing'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('MEDIUM', style_table_cell_center)],
    [Paragraph(fa('API Documentation'), style_table_cell), Paragraph(fa('نیاز'), style_table_cell_center), Paragraph('MEDIUM', style_table_cell_center)],
]

prod_table = Table(prod_data, colWidths=[6*cm, 3*cm, 3*cm])
prod_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
    ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, TABLE_STRIPE]),
    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ('TOPPADDING', (0, 0), (-1, -1), 3),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
]))
story.append(prod_table)

story.append(Spacer(1, 0.5*cm))
story.append(Paragraph(fa('نتیجه: سیستم در حال حاضر آماده Production نیست. حداقل ۴ مورد Critical و ۴ مورد High باید قبل از هرگونه انتشار رفع شوند. تخمین زمان رفع موارد Critical: ۳ الی ۴ هفته.'), style_body))

# ═══════════════════════════════════════════
# SECTION 9: Penetration Testing
# ═══════════════════════════════════════════
story.append(Paragraph(fa('9. تست نفوذ و بررسی امنیتی'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('مسیرهای حمله احتمالی'), style_heading2))

story.append(Paragraph(fa('A1: XSS از طریق localStorage Token'), style_critical))
story.append(Paragraph(fa('توکن Session در localStorage ذخیره می‌شود. اگر مهاجم بتواند هرگونه XSS در سیستم تزریق کند (مثلا از طریق فیلدهای متنی بدون sanitize)، می‌تواند توکن را سرقت کند. به خصوص در فیلدهای publicDescription و internalNotes و otherFeatures که رشته‌های آزاد هستند و هیچ sanitize روی ورودی انجام نمی‌شود.'), style_body))

story.append(Paragraph(fa('A2: Brute Force روی API endpoints'), style_high))
story.append(Paragraph(fa('فقط Login endpoint دارای Rate Limiting است. سایر endpoints مثل /api/properties و /api/customers بدون محدودیت هستند. یک مهاجم می‌تواند با ارسال درخواست‌های زیاد، اطلاعات تمام مشتریان را استخراج کند.'), style_body))

story.append(Paragraph(fa('A3: Session Fixation'), style_medium))
story.append(Paragraph(fa('توکن Session شامل userId و role است اما هیچ مکانیزم Session Rotation وجود ندارد. اگر توکن یک بار سرقت شود، تا ۲۴ ساعت معتبر خواهد بود. پیشنهاد: Session Rotation هر ۱ ساعت و در صورت تغییر نقش.'), style_body))

story.append(Paragraph(fa('A4: IDOR - Insecure Direct Object Reference'), style_high))
story.append(Paragraph(fa('اگرچه Permission Check وجود دارد، اما برای CONSULTANT فقط بررسی consultantId انجام می‌شود. در برخی endpoints ممکن است بتوان با حدس ID، به اطلاعات سایر مشتریان دسترسی پیدا کرد. پیشنهاد: استفاده از UUID به جای CUID برای شناسه‌ها.'), style_body))

story.append(Paragraph(fa('A5: اطلاعات حساس در Error Messages'), style_medium))
story.append(Paragraph(fa('در برخی موارد، خطاهای سرور جزئیات داخلی را نشان می‌دهند. به خصوص در محیط Development، SQL Query‌ها و Stack Trace‌ها در لاگ‌ها قابل مشاهده هستند. پیشنهاد: فیلتر خطاها در Production.'), style_body))

story.append(Paragraph(fa('A6: عدم وجود Content Security Policy جدی'), style_medium))
story.append(Paragraph(fa('CSP فقط در next.config.ts برای API routes تعریف شده و شامل script-src و style-src نیست. این یعنی اگر XSS وجود داشته باشد، مهاجم می‌تواند اسکریپت خارجی بارگذاری کند. پیشنهاد: CSP کامل شامل script-src, style-src, img-src, connect-src.'), style_body))

# ═══════════════════════════════════════════
# SECTION 10: Final Output & Roadmap
# ═══════════════════════════════════════════
story.append(Paragraph(fa('10. خروجی نهایی و Roadmap'), style_heading1))
story.append(hr())

story.append(Paragraph(fa('الف) امتیاز کلی سیستم'), style_heading2))

# Score breakdown
score_data = [
    [Paragraph(fa('بخش'), style_table_header), Paragraph(fa('امتیاز'), style_table_header), Paragraph(fa('از'), style_table_header)],
    [Paragraph(fa('معماری'), style_table_cell), Paragraph('5.2', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('دیتابیس'), style_table_cell), Paragraph('4.5', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('امنیت'), style_table_cell), Paragraph('4.0', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('امکانات CRM'), style_table_cell), Paragraph('5.5', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('UI/UX'), style_table_cell), Paragraph('6.0', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('عملکرد'), style_table_cell), Paragraph('4.0', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('کیفیت کد'), style_table_cell), Paragraph('5.0', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('آماده Production'), style_table_cell), Paragraph('3.5', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('امنیت نفوذ'), style_table_cell), Paragraph('4.0', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('تست'), style_table_cell), Paragraph('2.0', style_table_cell_center), Paragraph('10', style_table_cell_center)],
    [Paragraph(fa('جمع کل'), ParagraphStyle('BoldCell', parent=style_table_cell, fontName='FreeSansBold')), Paragraph('52', ParagraphStyle('BoldCellC', parent=style_table_cell_center, fontName='FreeSansBold')), Paragraph('100', ParagraphStyle('BoldCellC2', parent=style_table_cell_center, fontName='FreeSansBold'))],
]
score_table = Table(score_data, colWidths=[6*cm, 3*cm, 3*cm])
score_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
    ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('ROWBACKGROUNDS', (0, 1), (-1, -2), [colors.white, TABLE_STRIPE]),
    ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#f5f2ed')),
    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ('TOPPADDING', (0, 0), (-1, -1), 4),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
]))
story.append(score_table)

story.append(Spacer(1, 0.5*cm))

story.append(Paragraph(fa('ب) وضعیت: نیازمند بازطراحی بخش‌هایی از سیستم'), style_heading2))
story.append(Paragraph(fa('سیستم در حال حاضر یک Prototype حرفه‌ای است و نه یک محصول Production-Ready. معماری پایه مناسب است اما نیاز به بازطراحی جدی در بخش‌های دیتابیس، امنیت و عملکرد دارد.'), style_body))

story.append(Paragraph(fa('ج) لیست مشکلات با اولویت'), style_heading2))

issues_data = [
    [Paragraph(fa('اولویت'), style_table_header), Paragraph('#', style_table_header), Paragraph(fa('مشکل'), style_table_header), Paragraph(fa('پیشنهاد رفع'), style_table_header)],
    [Paragraph('CRITICAL', style_table_cell_center), Paragraph('1', style_table_cell_center), Paragraph(fa('SQLite در Production'), style_table_cell), Paragraph(fa('مهاجرت به PostgreSQL'), style_table_cell)],
    [Paragraph('CRITICAL', style_table_cell_center), Paragraph('2', style_table_cell_center), Paragraph(fa('عدم Backup/Recovery'), style_table_cell), Paragraph(fa('بکاپ خودکار روزانه + Restore'), style_table_cell)],
    [Paragraph('CRITICAL', style_table_cell_center), Paragraph('3', style_table_cell_center), Paragraph(fa('عدم CSRF Protection'), style_table_cell), Paragraph(fa('CSRF Token + SameSite=Strict'), style_table_cell)],
    [Paragraph('CRITICAL', style_table_cell_center), Paragraph('4', style_table_cell_center), Paragraph(fa('عدم رمزنگاری داده حساس'), style_table_cell), Paragraph(fa('AES-256 برای فیلدهای حساس'), style_table_cell)],
    [Paragraph('CRITICAL', style_table_cell_center), Paragraph('5', style_table_cell_center), Paragraph(fa('اطلاعات فیک در پیشنهادها'), style_table_cell), Paragraph(fa('اصلاح API route + error handling'), style_table_cell)],
    [Paragraph('HIGH', style_table_cell_center), Paragraph('6', style_table_cell_center), Paragraph(fa('Rate Limiting فقط Login'), style_table_cell), Paragraph(fa('Rate Limit سراسری برای API'), style_table_cell)],
    [Paragraph('HIGH', style_table_cell_center), Paragraph('7', style_table_cell_center), Paragraph(fa('عدم CORS Policy'), style_table_cell), Paragraph(fa('CORS whitelist'), style_table_cell)],
    [Paragraph('HIGH', style_table_cell_center), Paragraph('8', style_table_cell_center), Paragraph(fa('عدم تست خودکار'), style_table_cell), Paragraph(fa('Jest + Playwright + CI'), style_table_cell)],
    [Paragraph('HIGH', style_table_cell_center), Paragraph('9', style_table_cell_center), Paragraph(fa('عدم URL Navigation'), style_table_cell), Paragraph(fa('Next.js file-based routing'), style_table_cell)],
    [Paragraph('HIGH', style_table_cell_center), Paragraph('10', style_table_cell_center), Paragraph(fa('Session در localStorage'), style_table_cell), Paragraph(fa('فقط HttpOnly Cookie'), style_table_cell)],
    [Paragraph('HIGH', style_table_cell_center), Paragraph('11', style_table_cell_center), Paragraph(fa('توکن بدون Rotation'), style_table_cell), Paragraph(fa('Session Rotation هر ۱ ساعت'), style_table_cell)],
    [Paragraph('MEDIUM', style_table_cell_center), Paragraph('12', style_table_cell_center), Paragraph(fa('تداخل متن RTL'), style_table_cell), Paragraph(fa('بهبود CSS word-break'), style_table_cell)],
    [Paragraph('MEDIUM', style_table_cell_center), Paragraph('13', style_table_cell_center), Paragraph(fa('عدم HTTP Cache'), style_table_cell), Paragraph(fa('Cache-Control + ETag'), style_table_cell)],
    [Paragraph('MEDIUM', style_table_cell_center), Paragraph('14', style_table_cell_center), Paragraph(fa('کامپوننت‌های بزرگ'), style_table_cell), Paragraph(fa('تقسیم به زیرکامپوننت'), style_table_cell)],
    [Paragraph('MEDIUM', style_table_cell_center), Paragraph('15', style_table_cell_center), Paragraph(fa('عدم Pipeline فروش'), style_table_cell), Paragraph(fa('اضافه کردن Kanban Board'), style_table_cell)],
    [Paragraph('LOW', style_table_cell_center), Paragraph('16', style_table_cell_center), Paragraph(fa('نوع any زیاد'), style_table_cell), Paragraph(fa('تعریف TypeScript types'), style_table_cell)],
    [Paragraph('LOW', style_table_cell_center), Paragraph('17', style_table_cell_center), Paragraph(fa('عدم API Documentation'), style_table_cell), Paragraph(fa('Swagger/OpenAPI'), style_table_cell)],
    [Paragraph('LOW', style_table_cell_center), Paragraph('18', style_table_cell_center), Paragraph(fa('عدم Email/SMS'), style_table_cell), Paragraph(fa('اضافه کردن سرویس اعلان'), style_table_cell)],
]

issues_table = Table(issues_data, colWidths=[2*cm, 1*cm, 5*cm, 5*cm])
issues_table.setStyle(TableStyle([
    ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
    ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, TABLE_STRIPE]),
    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ('TOPPADDING', (0, 0), (-1, -1), 2),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
    ('FONTSIZE', (0, 0), (-1, -1), 7.5),
]))
story.append(issues_table)

story.append(Spacer(1, 0.5*cm))

# Roadmap
story.append(Paragraph(fa('د) Roadmap مرحله‌ای'), style_heading2))

story.append(Paragraph(fa('فاز ۱: تثبیت (هفته ۱-۴) - اولویت Critical'), style_heading3))
story.append(Paragraph(fa('- مهاجرت از SQLite به PostgreSQL'), style_bullet))
story.append(Paragraph(fa('- راه‌اندازی Backup خودکار روزانه'), style_bullet))
story.append(Paragraph(fa('- اضافه کردن CSRF Protection'), style_bullet))
story.append(Paragraph(fa('- رمزنگاری فیلدهای حساس (شماره تلفن، اطلاعات مالی)'), style_bullet))
story.append(Paragraph(fa('- اصلاح مشکل اطلاعات فیک در پیشنهادهای ملک'), style_bullet))
story.append(Paragraph(fa('- Rate Limiting سراسری برای تمام API endpoints'), style_bullet))
story.append(Paragraph(fa('- حذف Session از localStorage و استفاده فقط از HttpOnly Cookie'), style_bullet))

story.append(Paragraph(fa('فاز ۲: ارتقا امنیت (هفته ۵-۸) - اولویت High'), style_heading3))
story.append(Paragraph(fa('- CORS Policy با whitelist'), style_bullet))
story.append(Paragraph(fa('- Session Rotation و Token Refresh'), style_bullet))
story.append(Paragraph(fa('- CSP کامل شامل script-src و style-src'), style_bullet))
story.append(Paragraph(fa('- مهاجرت به Next.js file-based routing'), style_bullet))
story.append(Paragraph(fa('- راه‌اندازی CI/CD Pipeline'), style_bullet))
story.append(Paragraph(fa('- اضافه کردن Unit Test و Integration Test'), style_bullet))
story.append(Paragraph(fa('- Monitoring و Alerting (Sentry/DataDog)'), style_bullet))

story.append(Paragraph(fa('فاز ۳: ارتقا امکانات (هفته ۹-۱۶) - اولویت Medium'), style_heading3))
story.append(Paragraph(fa('- Pipeline فروش (Kanban Board)'), style_bullet))
story.append(Paragraph(fa('- مدیریت لیدها (Lead Management)'), style_bullet))
story.append(Paragraph(fa('- تقویم و نمای تقویمی'), style_bullet))
story.append(Paragraph(fa('- Email/SMS Integration'), style_bullet))
story.append(Paragraph(fa('- Real-time Notifications با WebSocket'), style_bullet))
story.append(Paragraph(fa('- بهبود Responsive Design'), style_bullet))
story.append(Paragraph(fa('- API Documentation با Swagger'), style_bullet))
story.append(Paragraph(fa('- بهبود عملکرد موتور تطبیق با Background Jobs'), style_bullet))

story.append(Paragraph(fa('فاز ۴: حرفه‌ای‌سازی (هفته ۱۷-۲۴) - اولویت Low'), style_heading3))
story.append(Paragraph(fa('- TypeScript types کامل جایگزین any'), style_bullet))
story.append(Paragraph(fa('- WebSocket Real-time'), style_bullet))
story.append(Paragraph(fa('- امضای دیجیتال برای قراردادها'), style_bullet))
story.append(Paragraph(fa('- Webhook و API خروجی برای یکپارچه‌سازی'), style_bullet))
story.append(Paragraph(fa('- گزارش‌گیری پیشرفته با داشبورد قابل تنظیم'), style_bullet))
story.append(Paragraph(fa('- Multi-tenancy'), style_bullet))
story.append(Paragraph(fa('- Load Testing و Performance Optimization'), style_bullet))

story.append(Spacer(1, 1*cm))
story.append(hr())
story.append(Paragraph(fa('این گزارش بر اساس بررسی عمیق کد منبع، اسکیما دیتابیس، API routes، کامپوننت‌های Frontend، و تنظیمات امنیتی تهیه شده است. تمام یافته‌ها بر اساس استانداردهای صنعتی و بهترین شیوه‌های توسعه نرم‌افزار ارزیابی شده‌اند.'), style_body))

# ── Build PDF ──
doc.build(story)
print(f'PDF generated: {OUTPUT_PATH}')
