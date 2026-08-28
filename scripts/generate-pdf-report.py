#!/usr/bin/env python3
"""Generate PDF report from security audit results"""
import re
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib.colors import HexColor
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.enums import TA_CENTER

pdf_path = '/home/z/my-project/download/CRM-v1.1-Security-Audit-Report.pdf'

with open('/home/z/my-project/download/CRM-v1.1-Security-Audit-Report.md', 'r') as f:
    content = f.read()

doc = SimpleDocTemplate(pdf_path, pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle', fontName='Helvetica-Bold', fontSize=24, leading=30, alignment=TA_CENTER, textColor=HexColor('#1e293b'), spaceAfter=20))
styles.add(ParagraphStyle(name='CoverSubtitle', fontName='Helvetica', fontSize=14, leading=18, alignment=TA_CENTER, textColor=HexColor('#64748b'), spaceAfter=10))
styles.add(ParagraphStyle(name='H1', fontName='Helvetica-Bold', fontSize=18, leading=22, textColor=HexColor('#1e293b'), spaceBefore=20, spaceAfter=10))
styles.add(ParagraphStyle(name='H2', fontName='Helvetica-Bold', fontSize=14, leading=18, textColor=HexColor('#334155'), spaceBefore=15, spaceAfter=8))
styles.add(ParagraphStyle(name='H3', fontName='Helvetica-Bold', fontSize=12, leading=15, textColor=HexColor('#475569'), spaceBefore=10, spaceAfter=6))
styles.add(ParagraphStyle(name='BodyCustom', fontName='Helvetica', fontSize=10, leading=14, textColor=HexColor('#1e293b'), spaceAfter=6))
styles.add(ParagraphStyle(name='Decision', fontName='Helvetica-Bold', fontSize=16, leading=20, alignment=TA_CENTER, textColor=HexColor('#059669'), spaceBefore=20, spaceAfter=20))

story = []

# Cover
story.append(Spacer(1, 5*cm))
story.append(Paragraph('CRM v1.1', styles['CoverTitle']))
story.append(Paragraph('Phase 4.4: Final Security Audit', styles['CoverTitle']))
story.append(Paragraph('+ Production Release Checklist', styles['CoverTitle']))
story.append(Spacer(1, 1*cm))
story.append(Paragraph('Security Score: 97/100', styles['CoverSubtitle']))
story.append(Paragraph('Production Score: 80/100', styles['CoverSubtitle']))
story.append(Paragraph('Decision: B) Ready with Minor Fixes', styles['CoverSubtitle']))
story.append(Spacer(1, 2*cm))
story.append(Paragraph('Date: 2026-08-02', styles['CoverSubtitle']))
story.append(Paragraph('Auditor: Automated Security Audit System', styles['CoverSubtitle']))
story.append(PageBreak())

lines = content.split('\n')
i = 0
while i < len(lines):
    line = lines[i].strip()
    
    if not line:
        i += 1
        continue
    
    if line.startswith('# ') and not line.startswith('## '):
        i += 1
        continue
    elif line.startswith('## '):
        text = line[3:].strip()
        story.append(Paragraph(text, styles['H1']))
        i += 1
        continue
    elif line.startswith('### '):
        text = line[4:].strip()
        story.append(Paragraph(text, styles['H2']))
        i += 1
        continue
    elif line.startswith('#### '):
        text = line[5:].strip()
        story.append(Paragraph(text, styles['H3']))
        i += 1
        continue
    
    # Tables
    if line.startswith('|') and i + 1 < len(lines) and '---' in lines[i+1]:
        table_lines = []
        j = i
        while j < len(lines) and lines[j].strip().startswith('|'):
            if '---' not in lines[j]:
                cells = [c.strip() for c in lines[j].strip().split('|')[1:-1]]
                table_lines.append(cells)
            j += 1
        
        if table_lines:
            num_cols = len(table_lines[0])
            col_width = (A4[0] - 4*cm) / num_cols
            clean_data = []
            for row in table_lines:
                clean_row = []
                for cell in row:
                    cell = cell.replace('**', '').replace('`', '')
                    clean_row.append(cell)
                clean_data.append(clean_row)
            
            t = Table(clean_data, colWidths=[col_width]*num_cols)
            t.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), HexColor('#1e293b')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 9),
                ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
                ('FONTSIZE', (0, 1), (-1, -1), 8),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('GRID', (0, 0), (-1, -1), 0.5, HexColor('#e2e8f0')),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, HexColor('#f8fafc')]),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                ('LEFTPADDING', (0, 0), (-1, -1), 6),
                ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ]))
            story.append(t)
            story.append(Spacer(1, 8))
        
        i = j
        continue
    
    if line.startswith('---'):
        story.append(Spacer(1, 10))
        i += 1
        continue
    
    if 'B) Ready with Minor Fixes' in line:
        story.append(Paragraph('B) Ready with Minor Fixes', styles['Decision']))
        i += 1
        continue
    
    # Regular text
    text = line
    text = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', text)
    text = text.replace('`', '')
    
    if text:
        story.append(Paragraph(text, styles['BodyCustom']))
    
    i += 1

doc.build(story)
print(f'PDF generated: {pdf_path}')
