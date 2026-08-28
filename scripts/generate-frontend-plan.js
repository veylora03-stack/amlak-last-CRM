const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableOfContents, LevelFormat,
} = require("docx");
const fs = require("fs");

// ─── Palette: Proposal/Plan style ───
const P = {
  primary: "1E3A5F",
  body: "2C3E50",
  secondary: "5B6B7D",
  accent: "3B82F6",
  surface: "F1F5F9",
  white: "FFFFFF",
  light: "E2E8F0",
  tableHead: "1E3A5F",
  tableHeadText: "FFFFFF",
  link: "3B82F6",
};

const c = (hex) => hex.replace("#", "");

// ─── Helpers ───
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 200, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: c(P.primary), font: { ascii: "Calibri", eastAsia: "SimHei" } })],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 150, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: c(P.primary), font: { ascii: "Calibri", eastAsia: "SimHei" } })],
  });
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 24, color: c(P.primary), font: { ascii: "Calibri", eastAsia: "SimHei" } })],
  });
}

function body(text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: 480 },
    spacing: { line: 312, after: 80 },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
  });
}

function bodyNoIndent(text) {
  return new Paragraph({
    spacing: { line: 312, after: 80 },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
  });
}

function bodyRTL(text) {
  return new Paragraph({
    alignment: AlignmentType.RIGHT,
    spacing: { line: 312, after: 60 },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
  });
}

function bullet(text, level = 0) {
  return new Paragraph({
    bullet: { level },
    spacing: { line: 312, after: 40 },
    indent: { left: 720 + level * 360 },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
  });
}

function boldBullet(label, desc, level = 0) {
  return new Paragraph({
    bullet: { level },
    spacing: { line: 312, after: 40 },
    indent: { left: 720 + level * 360 },
    children: [
      new TextRun({ text: label, bold: true, size: 22, color: c(P.body), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } }),
      new TextRun({ text: desc, size: 22, color: c(P.body), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } }),
    ],
  });
}

function emptyPara() {
  return new Paragraph({ spacing: { after: 60 }, children: [] });
}

// Table builder
function makeTable(headers, rows, colWidths) {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
      left: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
      right: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: "E2E8F0" },
      insideVertical: { style: BorderStyle.SINGLE, size: 1, color: "E2E8F0" },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: headers.map((h, i) =>
          new TableCell({
            width: { size: Math.round((colWidths[i] / totalW) * 100), type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: c(P.tableHead) },
            margins: { top: 60, bottom: 60, left: 100, right: 100 },
            children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 20, color: c(P.tableHeadText), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })] })],
          })
        ),
      }),
      ...rows.map((row) =>
        new TableRow({
          cantSplit: true,
          children: row.map((cell, i) =>
            new TableCell({
              width: { size: Math.round((colWidths[i] / totalW) * 100), type: WidthType.PERCENTAGE },
              margins: { top: 50, bottom: 50, left: 100, right: 100 },
              children: [new Paragraph({ children: [new TextRun({ text: String(cell), size: 20, color: c(P.body), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })] })],
            })
          ),
        })
      ),
    ],
  });
}

// ─── Cover Section (R4-style Top Color Block) ───
function buildCover() {
  return [
    new Paragraph({ spacing: { before: 3600 }, children: [] }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200, line: 600, lineRule: "atLeast" },
      children: [new TextRun({ text: "CRM v1.1", bold: true, size: 56, color: c(P.accent), font: { ascii: "Calibri", eastAsia: "SimHei" } })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100, line: 480, lineRule: "atLeast" },
      children: [new TextRun({ text: "Frontend Implementation Plan", bold: true, size: 40, color: c(P.primary), font: { ascii: "Calibri", eastAsia: "SimHei" } })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: "Phase 3 \u2014 Sales Pipeline & Lead Management UI", size: 24, color: c(P.secondary), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
    }),
    new Paragraph({ spacing: { before: 600 }, children: [] }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: "Date: 2026-08-01", size: 22, color: c(P.secondary), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: "Stack: Next.js 16 + React 19 + TypeScript + Zustand + shadcn/ui", size: 22, color: c(P.secondary), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: "Pre-requisites: Phase 1 (DB) \u2713  |  Phase 2 (Backend API) \u2713", size: 22, color: c(P.secondary), font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
    }),
  ];
}

// ─── Document ───
const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" }, size: 22, color: c(P.body) },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: { ascii: "Calibri", eastAsia: "SimHei" }, size: 32, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 400, after: 200, line: 312 } },
      },
      heading2: {
        run: { font: { ascii: "Calibri", eastAsia: "SimHei" }, size: 28, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 300, after: 150, line: 312 } },
      },
      heading3: {
        run: { font: { ascii: "Calibri", eastAsia: "SimHei" }, size: 24, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 240, after: 120, line: 312 } },
      },
    },
  },
  sections: [
    // ─── Cover Section ───
    {
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: buildCover(),
    },
    // ─── TOC + Body Section ───
    {
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: {
        default: new Header({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: "CRM v1.1 \u2014 Frontend Implementation Plan", size: 18, color: "94A3B8", font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
          })],
        }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "94A3B8" })],
          })],
        }),
      },
      children: [
        // TOC
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: "Table of Contents", bold: true, size: 28, color: c(P.primary), font: { ascii: "Calibri", eastAsia: "SimHei" } })],
        }),
        new TableOfContents("TOC", {
          hyperlink: true,
          headingLevelRange: "1-3",
        }),
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: "Hint: Right-click the TOC and select \u201cUpdate Field\u201d to refresh page numbers.", italics: true, size: 18, color: "94A3B8" })],
        }),
        new Paragraph({ children: [new PageBreak()] }),

        // ═══════════════════════════════════════════════
        // SECTION 1: Current Frontend Audit
        // ═══════════════════════════════════════════════
        h1("1. Current Frontend Audit"),
        body("This section provides a comprehensive analysis of the existing CRM v1.0 frontend architecture, identifying components and patterns that must be preserved, extended, or refactored for v1.1 integration. The audit covers the full stack from routing to styling, with specific attention to how the SPA shell, state management, and API client will accommodate the new Lead, Deal, Activity, and Task modules."),

        h2("1.1 Architecture Overview"),
        body("The current CRM is built as a Single-Page Application (SPA) within Next.js 16 App Router. Despite the App Router infrastructure, only one route exists (/) which renders the entire CRMApp component. Navigation is handled entirely client-side through Zustand store's activeTab state, with tab switching via a renderContent() function that maps tab IDs to dynamically imported components. This architecture is unusual but intentional: it provides instant tab transitions via Framer Motion AnimatePresence, avoids route-based re-renders, and keeps the entire app state in a single Zustand store. The implication for v1.1 is that new modules are added by registering new menu items and extending renderContent(), not by creating new route directories."),

        h3("1.1.1 Key Architecture Facts"),
        makeTable(
          ["Aspect", "Current State", "v1.1 Impact"],
          [
            ["Routing", "Client-side tab switching (Zustand activeTab)", "Add new tab IDs for leads, pipeline, deals, tasks, activities"],
            ["Layout", "Single CRMApp shell (sidebar + header + content)", "Extend shell with new sidebar items and QuickAdd entries"],
            ["Components", "Flat structure in src/components/crm/", "Add new feature components in same directory"],
            ["Forms", "7 multi-step wizard forms (manual useState)", "Add 4 new forms: LeadForm, DealForm, ActivityForm, TaskForm"],
            ["UI Library", "shadcn/ui (20 components installed)", "Need additional: Tooltip, Command, Progress, Avatar, Sheet"],
            ["Charts", "Recharts (used in dashboard + reports)", "Use Recharts for sales dashboard KPIs and funnel"],
            ["State", "Zustand v5 global store", "Extend store for pipeline filters, task views, lead search"],
            ["Data Fetching", "Direct useState+useEffect+apiGet pattern", "Introduce custom hooks per feature for reuse"],
            ["Types", "Weakly typed (any[] everywhere)", "Create src/types/crm-v11.ts for Lead, Deal, Activity, Task"],
            ["Auth/Perm", "Server middleware + client role helpers", "Add granular LEAD_/DEAL_/TASK_/ACTIVITY_ helpers"],
          ],
          [120, 220, 280]
        ),

        h2("1.2 What Must Be Preserved"),
        body("The following elements are production-tested and must not be altered. They form the stable foundation that v1.1 builds upon. Any changes to these would risk breaking v1.0 functionality, which must remain fully operational throughout and after the upgrade."),
        bullet("CRMApp shell architecture (sidebar, header, renderContent pattern)"),
        bullet("Zustand store core (activeTab, currentUser, session, _hydrated, theme, sidebarOpen)"),
        bullet("api-client.ts (apiGet/apiPost/apiPut/apiPatch/apiDelete, handleApiResponse, dual auth)"),
        bullet("middleware.ts (Edge Runtime auth, CSRF, rate limiting, security headers)"),
        bullet("All existing v1.0 pages: customers, properties, requirements, matches, contracts, followups, reports, exports, users, settings, archive, audit-logs"),
        bullet("All existing form components (7 forms in src/components/crm/forms/)"),
        bullet("globals.css CRM design token system (--crm-* CSS variables and .crm-* utility classes)"),
        bullet("Framer Motion animation system (AnimatePresence tab transitions, stagger, hover effects)"),
        bullet("RTL support (dir=rtl, Vazirmatn font, JalaliDatePicker, Persian number formatting)"),
        bullet("Loading/Empty/Error skeleton system (LoadingSkeletons with ModuleSkeleton, TableSkeleton, etc.)"),

        h2("1.3 What Must Be Extended"),
        body("These existing elements need additive changes to support v1.1 features. The extension strategy is always additive: new entries appended to arrays, new properties added to interfaces, new files created alongside existing ones. No existing code is deleted or fundamentally altered."),
        bullet("MENU_ITEMS array in crm-app.tsx: Add 5 new items (leads, pipeline, deals, tasks, activities) under new 'sales' group"),
        bullet("MENU_GROUPS object: Add sales: '\u0641\u0631\u0648\u0634' group"),
        bullet("renderContent() switch: Add cases for new tab IDs mapping to lazy-loaded components"),
        bullet("QuickAddDropdown: Add 'Lead' and 'Deal' quick-add entries (with permission gating)"),
        bullet("Zustand store interface: Add pipelineFilters, taskViewMode, leadSearchQuery optional fields"),
        bullet("utils-crm.ts: Add LEAD_STATUS_MAP, DEAL_STAGE_MAP, ACTIVITY_TYPE_MAP, TASK_STATUS_MAP, TASK_PRIORITY_MAP label maps"),
        bullet("utils-crm.ts: Add granular permission helpers (canManageLeads, canConvertLead, canChangeDealStage, canAssignTask, etc.)"),
        bullet("globals.css: Add .crm-badge-* classes for lead statuses and deal stages"),
        bullet("SmartSearch: Extend NLP parser to recognize lead/deal/task queries"),

        h2("1.4 What Needs Refactoring"),
        body("These areas have technical debt that would propagate into v1.1 if not addressed. The refactoring is limited in scope and focused on establishing patterns that v1.1 components will follow. Existing v1.0 components are not rewritten; only the shared infrastructure is improved."),
        boldBullet("TypeScript Types: ", "Create src/types/crm-v11.ts with proper interfaces. v1.0 components continue using any[] but new v1.1 components use strict types. This is a non-breaking change since TypeScript type annotations are compile-time only."),
        boldBullet("Data Fetching Hooks: ", "Create src/hooks/use-lead.ts, use-deal.ts, use-activity.ts, use-task.ts. Existing components keep their inline useState+useEffect pattern. New hooks use the same apiGet/apiPost calls but encapsulate the loading/error/pagination logic for reuse across list view, detail view, and forms."),
        boldBullet("Permission Helpers: ", "The current canCreate/canEdit/canDelete helpers are role-based but too coarse. They check role hierarchy (ADMIN > MANAGER > CONSULTANT) but not specific permissions. The server already has granular PERMISSIONS (LEAD_CONVERT, DEAL_STAGE_CHANGE, TASK_ASSIGN). The client needs matching granular helpers that check hasPermission() rather than just role. Existing components are not affected since they use the old helpers."),
        boldBullet("Sidebar Permission Filtering: ", "Currently all MENU_ITEMS are visible to every logged-in user regardless of role. A VIEWER can see admin-only items like 'Users' and 'Settings'. This should be refactored to filter menu items based on permissions, but is a separate task from v1.1 and should be done in a dedicated refactor phase to avoid scope creep."),

        // ═══════════════════════════════════════════════
        // SECTION 2: Navigation Design
        // ═══════════════════════════════════════════════
        h1("2. Navigation Design"),
        body("The sidebar navigation must be restructured to accommodate the new Sales module while preserving the existing CRM structure. The design follows a hierarchical grouping pattern where related items are visually clustered under group headers. The new 'Sales' group is inserted between 'Main' and 'Properties' to reflect the sales-first workflow: leads enter the pipeline, get qualified, create deals, and deals result in contracts."),

        h2("2.1 Final Sidebar Structure"),
        makeTable(
          ["Group", "ID", "Label (Persian)", "Icon", "Permission Required"],
          [
            ["main", "dashboard", "\u062f\u0627\u0634\u0628\u0648\u0631\u062f", "LayoutDashboard", "DASHBOARD_READ"],
            ["sales", "leads", "\u0644\u06cc\u062f\u0647\u0627", "UserPlus", "LEAD_READ"],
            ["sales", "pipeline", "\u067e\u0627\u06cc\u067e\u0644\u0627\u06cc\u0646", "Kanban", "DEAL_READ"],
            ["sales", "deals", "\u0642\u0631\u0627\u0631\u062f\u0627\u062f\u0647\u0627", "Handshake", "DEAL_READ"],
            ["sales", "tasks", "\u0648\u0638\u0627\u06cc\u0641", "CheckSquare", "TASK_READ"],
            ["sales", "activities", "\u0641\u0639\u0627\u0644\u06cc\u062a\u200c\u0647\u0627", "Activity", "ACTIVITY_READ"],
            ["properties", "rental-properties", "\u0627\u0645\u0644\u0627\u06a9 \u0627\u062c\u0627\u0631\u0647", "Building", "PROPERTY_READ"],
            ["properties", "sale-properties", "\u0627\u0645\u0644\u0627\u06a9 \u0641\u0631\u0648\u0634", "Building2", "PROPERTY_READ"],
            ["people", "customers", "\u0645\u0634\u062a\u0631\u06cc\u0627\u0646", "Users", "CUSTOMER_READ"],
            ["people", "divar-customers", "\u0645\u0634\u062a\u0631\u06cc\u0627\u0646 \u062f\u06cc\u0648\u0627\u0631", "Users", "CUSTOMER_READ"],
            ["people", "internal-customers", "\u0645\u0634\u062a\u0631\u06cc\u0627\u0646 \u062f\u0627\u062e\u0644\u06cc", "Users", "CUSTOMER_READ"],
            ["requests", "requirements", "\u062f\u0631\u062e\u0648\u0627\u0633\u062a\u200c\u0647\u0627", "ClipboardList", "REQUIREMENT_READ"],
            ["requests", "property-matches", "\u067e\u06cc\u0634\u0646\u0647\u0627\u062f\u0647\u0627", "GitCompare", "MATCH_APPROVE"],
            ["contracts", "contracts", "\u0642\u0631\u0627\u0631\u062f\u0627\u062f\u0647\u0627", "FileText", "CONTRACT_READ"],
            ["contracts", "contract-deadlines", "\u0633\u0631\u0631\u0633\u06cc\u062f", "Calendar", "CONTRACT_READ"],
            ["tracking", "followups", "\u067e\u06cc\u06af\u06cc\u0631\u06cc\u200c\u0647\u0627", "Phone", "FOLLOWUP_READ"],
            ["admin", "regions", "\u0645\u0646\u0627\u0637\u0642", "MapPin", "REGION_CREATE"],
            ["admin", "reports", "\u06af\u0632\u0627\u0631\u0634\u200c\u0647\u0627", "BarChart3", "EXPORT_DATA"],
            ["admin", "exports", "\u062e\u0631\u0648\u062c\u06cc\u200c\u0647\u0627", "Download", "EXPORT_DATA"],
            ["admin", "users", "\u06a9\u0627\u0631\u0628\u0631\u0627\u0646", "UserCog", "USER_READ"],
            ["admin", "settings", "\u062a\u0646\u0638\u06cc\u0645\u0627\u062a", "Settings", "SETTINGS_READ"],
            ["admin", "archive", "\u0628\u0627\u06cc\u06af\u0627\u0646\u06cc", "Archive", "CUSTOMER_READ"],
            ["admin", "audit-logs", "\u0644\u0627\u06af \u0641\u0639\u0627\u0644\u06cc\u062a", "ScrollText", "AUDIT_LOG_READ"],
          ],
          [70, 110, 100, 90, 120]
        ),

        h2("2.2 Group Labels"),
        makeTable(
          ["Group ID", "Persian Label", "Description"],
          [
            ["main", "\u0627\u0635\u0644\u06cc", "Primary dashboard entry point"],
            ["sales", "\u0641\u0631\u0648\u0634", "New Sales pipeline group for Lead/Deal/Task/Activity"],
            ["properties", "\u0627\u0645\u0644\u0627\u06a9", "Property listings (rental + sale)"],
            ["people", "\u0627\u0634\u062e\u0627\u0635", "Customer management"],
            ["requests", "\u062f\u0631\u062e\u0648\u0627\u0633\u062a\u200c\u0647\u0627", "Customer requirements and matching"],
            ["contracts", "\u0642\u0631\u0627\u0631\u062f\u0627\u062f\u0647\u0627", "Contracts and deadlines"],
            ["tracking", "\u067e\u06cc\u06af\u06cc\u0631\u06cc", "Follow-ups and contact logs"],
            ["admin", "\u0645\u062f\u06cc\u0631\u06cc\u062a", "Administrative functions"],
          ],
          [80, 100, 300]
        ),

        h2("2.3 Role Visibility Matrix"),
        body("Each menu item's visibility is determined by the user's role and the required permission. The backend PERMISSIONS object already defines which roles have each permission. On the client side, we check hasPermission(role, permission) before rendering the menu item. This ensures VIEWER users do not see admin items, and CONSULTANT users do not see management-only sections."),
        makeTable(
          ["Menu Item", "ADMIN", "MANAGER", "CONSULTANT", "VIEWER"],
          [
            ["Dashboard", "\u2713", "\u2713", "\u2713", "\u2713"],
            ["Leads", "\u2713", "\u2713", "\u2713", "\u2713 (read-only)"],
            ["Pipeline", "\u2713", "\u2713", "\u2713", "\u2713 (read-only)"],
            ["Deals", "\u2713", "\u2713", "\u2713", "\u2713 (read-only)"],
            ["Tasks", "\u2713", "\u2713", "\u2713", "\u2713 (read-only)"],
            ["Activities", "\u2713", "\u2713", "\u2713", "\u2713 (read-only)"],
            ["Users", "\u2713", "\u2717", "\u2717", "\u2717"],
            ["Settings", "\u2713", "\u2713", "\u2717", "\u2717"],
            ["Audit Logs", "\u2713", "\u2713", "\u2717", "\u2717"],
            ["Exports", "\u2713", "\u2713", "\u2713", "\u2717"],
          ],
          [120, 80, 80, 100, 100]
        ),

        h2("2.4 Mobile Navigation"),
        body("On mobile (< 768px), the sidebar collapses into an animated overlay (MobileSidebarOverlay) that slides in from the right (RTL) when the hamburger button is tapped. The new Sales group items are included in this overlay. The header's SmartSearch and QuickAdd dropdown remain accessible in the mobile header bar. The QuickAdd dropdown is especially important on mobile since it provides one-tap access to create Lead or Deal from any screen. Pipeline view on mobile switches from Kanban to a vertical stacked list (see Section 4 for responsive design details)."),

        // ═══════════════════════════════════════════════
        // SECTION 3: Lead Management Pages
        // ═══════════════════════════════════════════════
        h1("3. Lead Management Pages"),
        body("Lead management is the entry point of the sales pipeline. The design follows the existing CRM patterns: a list page with search/filter/sort/pagination (matching the Customers page pattern), a detail page with tabs (matching the CustomerProfile pattern), and a creation form in a Dialog (matching the CustomerForm pattern). The key additions are lead-specific features: score display, status badges with color coding, source attribution, and the convert-to-customer action."),

        h2("3.1 Lead List Page (/leads)"),
        h3("3.1.1 Page Features"),
        bullet("Table view with sortable columns: Code, Name, Phone, Source, Status, Score, Assigned User, Created At"),
        bullet("Search bar: Full-text search across name, phone, email, company, code"),
        bullet("Filter dropdowns: Status (multi-select), Source (multi-select), Assigned User, Region, Score Range"),
        bullet("Pagination: Server-side pagination matching existing pattern (page, pageSize query params)"),
        bullet("Status Badge: Color-coded per LEAD_STATUS_MAP (NEW=blue, CONTACTED=cyan, QUALIFIED=green, PROPOSAL_SENT=amber, NEGOTIATION=orange, WON=emerald, LOST=red, ARCHIVED=gray)"),
        bullet("Source Badge: Color-coded per LEAD_SOURCE_MAP (WEBSITE=blue, REFERRAL=green, DIVAR=purple, WALK_IN=amber, PHONE=cyan, SOCIAL=pink, OTHER=gray)"),
        bullet("Score Badge: Numeric 0-100 with color gradient (0-30=red, 31-60=amber, 61-80=green, 81-100=emerald)"),
        bullet("Quick Actions dropdown per row: View, Edit, Change Status, Convert to Customer, Delete"),
        bullet("Bulk Actions toolbar (GroupActions): Change Status, Assign to User, Add Tag, Delete"),
        bullet("Permission gating: Create button (LEAD_CREATE), Edit/Delete actions (LEAD_UPDATE/DELETE), Convert (LEAD_CONVERT)"),

        h3("3.1.2 Data Flow"),
        body("The lead list page uses a custom hook useLeads() that encapsulates the data fetching logic. The hook manages loading state, pagination, search, filters, and sort parameters. It calls GET /api/leads with query parameters and returns { leads, total, loading, error, refetch }. The component renders the table using the same SortableHeader + Table pattern from the existing customers page. When a filter or search parameter changes, the hook re-fetches with updated query params. Pagination is controlled by the page state and triggers a re-fetch."),

        h2("3.2 Lead Detail Page (/leads/[id])"),
        h3("3.2.1 Header Section"),
        bullet("Lead full name (large, bold) + Code badge (L-XXXXX)"),
        bullet("Score ring (circular progress indicator 0-100)"),
        bullet("Status badge (color-coded, editable dropdown for LEAD_UPDATE permission)"),
        bullet("Assigned consultant (avatar + name, editable for MANAGER+ )"),
        bullet("Quick actions: Edit, Convert to Customer, Change Status, Delete"),

        h3("3.2.2 Tab Structure"),
        makeTable(
          ["Tab", "Content", "API Endpoint"],
          [
            ["Overview", "Contact info, source, region, estimated value, tags, notes, creation date", "GET /api/leads/[id]"],
            ["Activities", "Activity timeline filtered to this lead", "GET /api/leads/[id]/activities"],
            ["Deals", "Associated deals list with stage and value", "GET /api/leads/[id]/deals"],
            ["Score History", "Chronological score change log with reason and factor", "GET /api/leads/[id]/score-history"],
            ["Tags", "Editable tag list (add/remove)", "GET/PUT /api/leads/[id]/tags"],
          ],
          [90, 250, 200]
        ),

        h2("3.3 Lead Creation Form (/leads/new)"),
        body("The lead form is rendered inside a Dialog component, following the existing pattern of form-in-dialog for quick creation. For detailed creation, it can also be a standalone page. The form uses react-hook-form + zod for validation (the libraries are already installed but unused in v1.0; v1.1 adopts them as the new standard)."),
        h3("3.3.1 Form Fields"),
        makeTable(
          ["Field", "Type", "Required", "Validation"],
          [
            ["First Name", "Input", "Yes", "Min 2 chars, Persian/English letters only"],
            ["Last Name", "Input", "Yes", "Min 2 chars, Persian/English letters only"],
            ["Primary Phone", "Input", "Yes", "Iranian phone format (09xxxxxxxxx), auto-normalize"],
            ["Secondary Phone", "Input", "No", "Same format as primary"],
            ["Email", "Input", "No", "Valid email format"],
            ["Company", "Input", "No", "Max 100 chars"],
            ["Source", "Select", "Yes", "Enum: LeadSource (7 options)"],
            ["Region", "Select (async)", "No", "Loaded from /api/regions"],
            ["Assigned User", "Select (async)", "No", "Loaded from /api/users?role=CONSULTANT"],
            ["Estimated Value", "Input (money)", "No", "Numeric, formatted with separators"],
            ["Notes", "Textarea", "No", "Max 2000 chars"],
          ],
          [120, 90, 60, 250]
        ),

        h3("3.3.2 Convert Lead to Customer"),
        body("The Convert action (LEAD_CONVERT permission) is a multi-step process that calls POST /api/leads/[id]/convert. The backend handles: creating a Customer from lead data (with phone hash and encryption), creating an initial Deal (WON stage), and updating the Lead status to WON. The frontend shows a confirmation dialog with a summary of what will be created, then on success, navigates to the new customer profile with a success toast. The lead detail page shows a 'Converted' badge after conversion, with a link to the associated customer."),

        // ═══════════════════════════════════════════════
        // SECTION 4: Pipeline Kanban
        // ═══════════════════════════════════════════════
        h1("4. Pipeline Kanban"),
        body("The pipeline page provides a Kanban board view of deals grouped by stage. This is the most interactive component in v1.1, featuring drag-and-drop for stage changes, optimistic UI updates, and real-time feedback. The design draws from common CRM pipeline patterns (Pipedrive, HubSpot) but is implemented with the project's existing component library and animation system."),

        h2("4.1 Pipeline Columns"),
        makeTable(
          ["Stage", "Persian Label", "Color", "Description"],
          [
            ["NEW", "\u062c\u062f\u06cc\u062f", "#3B82F6 (blue)", "Newly created deals, initial contact"],
            ["CONTACTED", "\u062a\u0645\u0627\u0633 \u06af\u0631\u0641\u062a\u0647 \u0634\u062f\u0647", "#06B6D4 (cyan)", "First contact established"],
            ["QUALIFIED", "\u0648\u0627\u0631\u062f\u0647", "#22C55E (green)", "Lead qualified, needs confirmed"],
            ["VISIT", "\u0628\u0627\u0632\u062f\u06cc\u062f", "#F59E0B (amber)", "Property visit scheduled/done"],
            ["NEGOTIATION", "\u0645\u0630\u0627\u06a9\u0631\u0647", "#F97316 (orange)", "Active negotiation"],
            ["OFFER", "\u067e\u06cc\u0634\u0646\u0647\u0627\u062f", "#8B5CF6 (purple)", "Offer/proposal sent"],
            ["CONTRACT", "\u0642\u0631\u0627\u0631\u062f\u0627\u062f", "#EC4899 (pink)", "Contract preparation"],
            ["WON", "\u0645\u0648\u0641\u0642", "#10B981 (emerald)", "Deal closed successfully"],
            ["LOST", "\u0627\u0632 \u062f\u0633\u062a \u0631\u0641\u062a\u0647", "#EF4444 (red)", "Deal lost"],
          ],
          [90, 80, 120, 250]
        ),

        h2("4.2 Component Architecture"),
        h3("4.2.1 PipelineBoard"),
        body("The top-level container component that fetches pipeline data from GET /api/deals/pipeline and renders columns. It manages the drag-and-drop context (using HTML5 DnD or a lightweight library like @hello-pangea/dnd). On drag end, it calls PATCH /api/deals/[id]/stage with the new stage, shows optimistic UI (the card moves immediately), and on error reverts the move with an error toast. The board is horizontally scrollable with each column having a fixed width (280px on desktop, full width on mobile)."),
        h3("4.2.2 PipelineColumn"),
        body("Each column represents a deal stage. It shows the stage name, a count of deals, the total value of deals in that stage, and a scrollable list of DealCards. The column header has a subtle color accent matching the stage color. New deals can be added to a column via a '+' button (DEAL_CREATE permission) that opens the DealForm with the stage pre-selected. Columns for WON and LOST stages are visually distinct (muted background) to separate active pipeline from closed deals."),
        h3("4.2.3 DealCard"),
        body("A compact card within each column showing: deal title, customer name, value (formatted money), probability percentage, assigned user avatar, and days in current stage. The card is draggable (DEAL_STAGE_CHANGE permission). Clicking the card opens the deal detail page. Hovering shows a tooltip with additional details. The card uses the existing crm-list-card CSS class for consistent styling."),

        h2("4.3 Drag & Drop Specification"),
        body("When a DealCard is dragged from one column to another: (1) Optimistic update: the card moves immediately in the UI; (2) API call: PATCH /api/deals/[id]/stage with { stage: newStage }; (3) The backend validates the transition using isValidDealTransition() from lead-scoring.ts; (4) On success: stage history is recorded automatically, a success toast shows 'Deal moved to [stage name]'; (5) On failure (invalid transition): the card reverts to its original column, an error toast shows the reason; (6) Permission check: DEAL_STAGE_CHANGE is required to initiate drag. VIEWER users see cards but cannot drag them."),

        h2("4.4 Responsive Design"),
        body("On desktop (>= 1024px): Full Kanban board with horizontal scroll. On tablet (768-1023px): Columns stack in a 2-column grid. On mobile (< 768px): Switch to a single-column list view with stage filter dropdown. The Kanban view is hidden on mobile and replaced with a sortable list of deals grouped by stage (similar to the existing customers page's card view on mobile). This avoids the poor UX of tiny draggable columns on small screens."),

        // ═══════════════════════════════════════════════
        // SECTION 5: Deal Management
        // ═══════════════════════════════════════════════
        h1("5. Deal Management"),
        body("Deal management provides a detailed view of individual deals, including their stage history, associated activities, and related entities (customer, lead, property). The deal list page follows the same pattern as the lead list, while the deal detail page provides a comprehensive view of all deal information."),

        h2("5.1 Deal List Page (/deals)"),
        bullet("Table with columns: Code, Title, Customer, Value, Probability, Stage, Assigned User, Expected Close, Created At"),
        bullet("Filters: Stage (multi-select), Assigned User, Date Range, Min/Max Value"),
        bullet("Stage badge: Color-coded matching pipeline column colors"),
        bullet("Value display: Formatted with formatMoney() utility, with probability-adjusted weighted value shown in tooltip"),
        bullet("Quick actions: View, Edit, Change Stage, Delete"),
        bullet("Sort by: value, probability, expectedCloseDate, createdAt, stage"),

        h2("5.2 Deal Detail Page (/deals/[id])"),
        h3("5.2.1 Header"),
        bullet("Deal title + Code badge (D-XXXXX)"),
        bullet("Stage badge (color-coded, editable dropdown for DEAL_STAGE_CHANGE permission)"),
        bullet("Value + Probability (with weighted value calculation)"),
        bullet("Assigned user (editable for MANAGER+)"),
        bullet("Related entities links: Customer, Lead, Property"),

        h3("5.2.2 Tabs"),
        makeTable(
          ["Tab", "Content", "Source"],
          [
            ["Overview", "Stage, value, probability, dates, notes, related entities", "GET /api/deals/[id]"],
            ["Stage History", "Chronological stage changes with timestamps and user", "GET /api/deals/[id]/history"],
            ["Activities", "Activities related to this deal", "Filter from /api/activities?dealId=[id]"],
            ["Tasks", "Tasks related to this deal", "Filter from /api/tasks?dealId=[id]"],
          ],
          [100, 280, 200]
        ),

        h2("5.3 Deal Form"),
        body("The DealForm follows the same Dialog pattern as LeadForm. Key fields: Title (required), Customer (async select from /api/customers), Lead (async select, optional), Property (async select, optional), Value (money input), Probability (slider 0-100), Stage (select from DealStage enum), Assigned User, Expected Close Date (JalaliDatePicker). When creating a deal from a lead, the Lead and Customer fields are pre-populated. When creating from a match, the Property is also pre-populated via the /api/matches/[id]/create-deal endpoint."),

        // ═══════════════════════════════════════════════
        // SECTION 6: Activity Timeline
        // ═══════════════════════════════════════════════
        h1("6. Activity Timeline"),
        body("The Activity component provides a chronological timeline of all sales activities across leads, deals, customers, and properties. It replaces the existing followups module as the primary activity tracking interface, though followups remain for backward compatibility."),

        h2("6.1 Activity Types"),
        makeTable(
          ["Type", "Persian Label", "Icon", "Color", "Description"],
          [
            ["CALL", "\u062a\u0645\u0627\u0633 \u062a\u0644\u0641\u0646\u06cc", "Phone", "#3B82F6", "Phone call (incoming/outgoing)"],
            ["MEETING", "\u062c\u0644\u0633\u0647", "Users", "#22C55E", "In-person or online meeting"],
            ["VISIT", "\u0628\u0627\u0632\u062f\u06cc\u062f \u0645\u0644\u06a9", "MapPin", "#F59E0B", "Property visit/showing"],
            ["NOTE", "\u06cc\u0627\u062f\u062f\u0627\u0634\u062a", "FileText", "#8B5CF6", "General note/observation"],
            ["SMS", "\u067e\u06cc\u0627\u0645\u06a9", "MessageSquare", "#06B6D4", "SMS message sent/received"],
          ],
          [70, 80, 70, 70, 220]
        ),

        h2("6.2 ActivityTimeline Component"),
        bullet("Groups activities by date (today, yesterday, this week, earlier) with date headers"),
        bullet("Each activity shows: type icon, subject, description preview, related entity link, duration (if applicable), user avatar"),
        bullet("Infinite scroll or 'Load More' pagination (server-side via /api/activities/timeline)"),
        bullet("Create Activity: Floating action button or inline form at top of timeline"),
        bullet("Edit/Delete: Only for own activities (CONSULTANT) or any activity (MANAGER+)"),
        bullet("Context filtering: When embedded in Lead/Deal/Customer detail, shows only activities for that entity"),

        h2("6.3 Activity Form"),
        body("The ActivityForm is simpler than Lead/Deal forms. Fields: Type (select from ActivityType), Subject (required, max 200 chars), Description (textarea, max 2000 chars), Start Date/Time (JalaliDatePicker + time input), End Date/Time (optional, auto-calculates duration), Location (for VISIT/MEETING), Related Entity (multi-select: Lead, Deal, Customer, Property with async search). The form is always rendered in a Dialog, never as a standalone page."),

        // ═══════════════════════════════════════════════
        // SECTION 7: Task Management
        // ═══════════════════════════════════════════════
        h1("7. Task Management"),
        body("Task management provides a focused interface for sales team task tracking, with smart views for today's tasks, upcoming tasks, and overdue tasks. Tasks are linked to leads, deals, customers, or properties via multi-FK, and can be assigned to any user with CONSULTANT role or above."),

        h2("7.1 Task List Page (/tasks)"),
        h3("7.1.1 View Tabs"),
        bullet("All Tasks: Complete list with filters (default view for MANAGER+)"),
        bullet("My Tasks: Filtered to assignedUserId = currentUser.id (default for CONSULTANT)"),
        bullet("Today: Shortcut to /api/tasks/today (tasks due today)"),
        bullet("Overdue: Shortcut to /api/tasks/overdue (tasks past due date, not completed)"),

        h3("7.1.2 Task List Features"),
        bullet("Each task shows: title, priority badge, status badge, due date, assigned user avatar, related entity link"),
        bullet("Priority colors: URGENT=red, HIGH=orange, MEDIUM=amber, LOW=blue"),
        bullet("Status badges: PENDING=gray, IN_PROGRESS=blue, COMPLETED=green, CANCELLED=red"),
        bullet("Inline complete toggle: Checkbox to mark task complete (calls POST /api/tasks/[id]/complete)"),
        bullet("Sort by: dueDate, priority, status, createdAt"),
        bullet("Filter by: status, priority, assignedUserId, dueDate range"),

        h2("7.2 Task Components"),
        h3("7.2.1 TaskCard"),
        body("A compact card component showing task summary: title (truncated), priority indicator (colored left border), due date (with overdue highlight), status badge, and assigned user avatar. The card has a checkbox in the top-left for inline completion. Clicking the card body opens the task detail/edit form. The card uses Framer Motion for hover/tap animations matching the existing card patterns."),
        h3("7.2.2 TaskForm"),
        body("Fields: Title (required), Description (textarea), Status (select: TaskStatus), Priority (select: TaskPriority), Due Date (JalaliDatePicker), Assigned User (async select, TASK_ASSIGN permission required to change assignee), Related Entity (optional: Lead, Deal, Customer, Property). The form adapts based on context: when created from a lead detail page, the Lead field is pre-populated and locked."),
        h3("7.2.3 TaskList"),
        body("A specialized list component that renders TaskCards in a vertical stack. It supports grouping by date (today, tomorrow, this week, later) or by priority. It shows a count summary at the top: 'X tasks total, Y overdue, Z completed today'. The list uses the existing crm-scroll-container CSS class for scroll behavior."),

        // ═══════════════════════════════════════════════
        // SECTION 8: Sales Dashboard
        // ═══════════════════════════════════════════════
        h1("8. Sales Dashboard"),
        body("The sales dashboard replaces the existing v1.0 dashboard when the user has any sales permission (LEAD_READ or DEAL_READ). It provides sales-specific KPIs and visualizations while preserving the existing dashboard's general CRM stats. The dashboard data comes from GET /api/deals/stats (pipeline stats) and a new sales-specific stats endpoint, combined with existing dashboard data."),

        h2("8.1 KPI Cards"),
        makeTable(
          ["KPI", "Metric", "Trend", "API Source"],
          [
            ["New Leads (This Month)", "Count of leads created this month", "vs last month %", "GET /api/leads?createdThisMonth=true&countOnly"],
            ["Conversion Rate", "Won Leads / Total Qualified Leads * 100", "vs last month %", "Calculated from lead stats"],
            ["Active Deals", "Count of deals not in WON/LOST stage", "vs last week", "GET /api/deals/stats"],
            ["Pipeline Value", "Sum of deal values in active stages", "vs last month", "GET /api/deals/stats"],
            ["Won Deals (This Month)", "Count + total value of WON deals", "vs last month", "GET /api/deals/stats"],
            ["Overdue Tasks", "Count of overdue tasks", "Trend not applicable", "GET /api/tasks/overdue"],
          ],
          [120, 180, 100, 200]
        ),

        h2("8.2 Charts"),
        h3("8.2.1 Lead Source Distribution (Pie Chart)"),
        body("Shows the distribution of leads by source (WEBSITE, REFERRAL, DIVAR, WALK_IN, PHONE, SOCIAL, OTHER). Uses Recharts PieChart with custom labels. Data from GET /api/leads aggregated by source. The chart uses the CRM color palette from design tokens."),

        h3("8.2.2 Deal Funnel (Bar Chart)"),
        body("Horizontal bar chart showing deal count at each pipeline stage, from NEW to WON. This visualizes the conversion funnel and identifies bottlenecks. Uses Recharts BarChart with horizontal layout. Data from GET /api/deals/pipeline aggregated counts per stage."),

        h3("8.2.3 Consultant Performance (Bar Chart)"),
        body("Grouped bar chart comparing consultants on: leads handled, deals created, deals won, total pipeline value. Only visible to MANAGER+ role (DEAL_REPORT permission). Uses Recharts BarChart with grouped bars."),

        h3("8.2.4 Stage Distribution Over Time (Area Chart)"),
        body("Stacked area chart showing how deal counts per stage have changed over the past 30 days. Identifies trends in pipeline velocity. Uses Recharts AreaChart with stacked areas. Data aggregated from deal stage history."),

        // ═══════════════════════════════════════════════
        // SECTION 9: Frontend Architecture
        // ═══════════════════════════════════════════════
        h1("9. Frontend Architecture"),
        body("The v1.1 frontend follows the same flat component architecture as v1.0 but introduces organizational conventions for the new modules. The key principle is consistency with existing patterns: new components use the same Dialog-in-quick-add pattern, the same Zustand store, the same API client, and the same CSS design tokens."),

        h2("9.1 Folder Structure"),
        body("New files are added to existing directories. No new top-level directories are created under src/components/ to maintain the flat structure convention. However, a new src/types/ directory is created for TypeScript interfaces, and src/hooks/ is extended with feature-specific data fetching hooks."),
        makeTable(
          ["Directory", "New Files", "Purpose"],
          [
            ["src/components/crm/", "leads.tsx, lead-detail.tsx, lead-form.tsx", "Lead list, detail, form components"],
            ["src/components/crm/", "pipeline.tsx, pipeline-column.tsx, deal-card.tsx", "Kanban pipeline components"],
            ["src/components/crm/", "deals.tsx, deal-detail.tsx, deal-form.tsx", "Deal list, detail, form components"],
            ["src/components/crm/", "activities.tsx, activity-timeline.tsx, activity-form.tsx", "Activity list, timeline, form"],
            ["src/components/crm/", "tasks.tsx, task-card.tsx, task-form.tsx, task-list.tsx", "Task management components"],
            ["src/components/crm/", "sales-dashboard.tsx", "Sales KPI dashboard"],
            ["src/types/", "crm-v11.ts", "TypeScript interfaces for Lead, Deal, Activity, Task"],
            ["src/hooks/", "use-leads.ts, use-deals.ts, use-activities.ts, use-tasks.ts", "Data fetching hooks per feature"],
            ["src/hooks/", "use-pipeline.ts, use-permissions.ts", "Pipeline and permission hooks"],
          ],
          [160, 200, 200]
        ),

        h2("9.2 Feature Breakdown"),
        h3("9.2.1 Lead Feature"),
        makeTable(
          ["Layer", "Files", "Exports"],
          [
            ["Components", "leads.tsx, lead-detail.tsx, lead-form.tsx", "Leads, LeadDetail, LeadForm"],
            ["Hook", "use-leads.ts", "useLeads(), useLead(id), useLeadScoreHistory(id), useLeadTags(id)"],
            ["Types", "crm-v11.ts", "Lead, LeadStatus, LeadSource, LeadScoreHistory, LeadTag"],
            ["API Calls", "(in use-leads.ts)", "apiGet/Post/Put/Delete /api/leads/*"],
          ],
          [80, 200, 300]
        ),

        h3("9.2.2 Deal Feature"),
        makeTable(
          ["Layer", "Files", "Exports"],
          [
            ["Components", "deals.tsx, deal-detail.tsx, deal-form.tsx, pipeline.tsx, pipeline-column.tsx, deal-card.tsx", "Deals, DealDetail, DealForm, PipelineBoard, PipelineColumn, DealCard"],
            ["Hook", "use-deals.ts, use-pipeline.ts", "useDeals(), useDeal(id), useDealHistory(id), usePipeline()"],
            ["Types", "crm-v11.ts", "Deal, DealStage, DealStageHistory, PipelineColumn, PipelineData"],
            ["API Calls", "(in use-deals.ts, use-pipeline.ts)", "apiGet/Post/Put/Patch/Delete /api/deals/*"],
          ],
          [80, 200, 300]
        ),

        h3("9.2.3 Activity Feature"),
        makeTable(
          ["Layer", "Files", "Exports"],
          [
            ["Components", "activities.tsx, activity-timeline.tsx, activity-form.tsx", "Activities, ActivityTimeline, ActivityForm"],
            ["Hook", "use-activities.ts", "useActivities(), useActivityTimeline(entityType?, entityId?)"],
            ["Types", "crm-v11.ts", "Activity, ActivityType, ActivityTimelineGroup"],
            ["API Calls", "(in use-activities.ts)", "apiGet/Post/Put/Delete /api/activities/*"],
          ],
          [80, 200, 300]
        ),

        h3("9.2.4 Task Feature"),
        makeTable(
          ["Layer", "Files", "Exports"],
          [
            ["Components", "tasks.tsx, task-card.tsx, task-form.tsx, task-list.tsx", "Tasks, TaskCard, TaskForm, TaskList"],
            ["Hook", "use-tasks.ts", "useTasks(), useTodayTasks(), useOverdueTasks()"],
            ["Types", "crm-v11.ts", "Task, TaskStatus, TaskPriority"],
            ["API Calls", "(in use-tasks.ts)", "apiGet/Post/Put/Delete /api/tasks/*"],
          ],
          [80, 200, 300]
        ),

        h2("9.3 TypeScript Types (src/types/crm-v11.ts)"),
        body("All v1.1 interfaces are defined in a single file to keep types centralized. Each interface mirrors the Prisma model but excludes server-only fields (hashes, encrypted values, internal timestamps). BigInt fields (id) are typed as string since the API serializes them as strings. Date fields are typed as string (ISO format from JSON). The types file also includes union types for enums and helper types for API responses."),
        bullet("Lead: { id: string; code: string; firstName: string; lastName: string; fullName: string; phonePrimary: string; phoneSecondary?: string; email?: string; company?: string; source: LeadSource; status: LeadStatus; score: number; estimatedValue?: number; regionId?: string; assignedUserId?: string; customerId?: string; tags: LeadTag[]; scoreHistory: LeadScoreHistory[]; deals: Deal[]; activities: Activity[]; tasks: Task[]; createdAt: string; updatedAt: string; }"),
        bullet("Deal: { id: string; code: string; title: string; stage: DealStage; value: number; probability: number; leadId?: string; customerId?: string; propertyId?: string; assignedUserId?: string; expectedCloseDate?: string; closedAt?: string; stageHistory: DealStageHistory[]; activities: Activity[]; tasks: Task[]; createdAt: string; updatedAt: string; }"),
        bullet("Activity: { id: string; type: ActivityType; subject: string; description?: string; startDate?: string; endDate?: string; duration?: number; location?: string; isCompleted: boolean; userId: string; leadId?: string; dealId?: string; customerId?: string; propertyId?: string; createdAt: string; updatedAt: string; }"),
        bullet("Task: { id: string; title: string; description?: string; status: TaskStatus; priority: TaskPriority; dueDate?: string; completedAt?: string; assignedUserId?: string; createdById: string; leadId?: string; dealId?: string; customerId?: string; propertyId?: string; createdAt: string; updatedAt: string; }"),

        // ═══════════════════════════════════════════════
        // SECTION 10: State Management
        // ═══════════════════════════════════════════════
        h1("10. State Management Strategy"),
        body("The state management decision is based on the existing architecture and the requirements of the new features. The current Zustand store handles global UI state (active tab, user session, theme, sidebar). Data fetching state is managed locally in each component with useState+useEffect. This section evaluates whether to introduce React Query (TanStack Query) or maintain the current approach with improvements."),

        h2("10.1 Evaluation"),
        makeTable(
          ["Option", "Pros", "Cons", "Verdict"],
          [
            ["React Query", "Automatic caching, background refetch, optimistic updates, pagination helpers, deduplication", "New dependency, paradigm shift, requires wrapping all existing data fetching, 2+ week migration for v1.0 components", "Rejected: too invasive for v1.1 scope"],
            ["Custom Hooks (useLeads, etc.)", "Encapsulates fetching logic, reusable across components, zero new deps, consistent with existing patterns", "No auto-cache, no background refetch, manual invalidation", "ACCEPTED: best fit for incremental growth"],
            ["Zustand only", "Already in use, single store pattern", "Store bloat, data fetching in actions is anti-pattern, no cache invalidation", "Rejected for data fetching"],
            ["Context API", "No new dependency, built into React", "Re-render cascades, no caching, boilerplate for each context", "Rejected: unnecessary complexity"],
          ],
          [100, 200, 200, 100]
        ),

        h2("10.2 Decision: Custom Hooks + Zustand"),
        body("The chosen strategy combines Zustand (for global UI state) with custom data-fetching hooks (for server data). This is the most pragmatic choice: it adds structure and reusability to data fetching without requiring a paradigm shift or new dependencies. The custom hooks follow a consistent pattern that encapsulates loading, error, data, and refetch states. Each hook is self-contained and can be used in any component that needs that data. Zustand continues to handle UI-only state like activeTab, theme, sidebarOpen, and dialog state."),

        h3("10.2.1 Hook Pattern"),
        body("Each data-fetching hook follows this interface: useXxx(params?) returns { data, loading, error, refetch }. The hook uses useState for data/loading/error and useEffect for fetching. The refetch function allows manual data refresh after mutations (create, update, delete). Pagination hooks also return { page, setPage, total, hasNext }. This pattern is simple, testable, and consistent with the existing apiGet + handleApiResponse approach."),

        h3("10.2.2 Zustand Store Extensions"),
        body("The Zustand store is extended with optional fields for UI state that spans multiple components: pipelineFilters (stage, assignedUser, dateRange for pipeline view), taskViewMode ('all' | 'my' | 'today' | 'overdue'), and leadQuickSearch (for global lead search from SmartSearch). These are UI-only state and do not duplicate server data. No server data is stored in Zustand."),

        // ═══════════════════════════════════════════════
        // SECTION 11: UX and UI Rules
        // ═══════════════════════════════════════════════
        h1("11. UX and UI Rules"),
        body("Consistent UX patterns are critical for a professional CRM. All v1.1 components must follow these rules, which extend the existing v1.0 patterns (LoadingSkeletons, crm-empty-state, crm-toast) to the new modules."),

        h2("11.1 Loading States"),
        bullet("Initial load: ModuleSkeleton (full-page skeleton matching the component layout)"),
        bullet("Table load: TableSkeleton (row placeholders with shimmer animation)"),
        bullet("Detail load: DetailSkeleton (header + content area skeleton)"),
        bullet("Form load: FormSkeleton (input field placeholders)"),
        bullet("Inline load: Loader2 spinner icon (for buttons, toggles, status changes)"),
        bullet("Pipeline load: Pipeline skeleton (column headers + card placeholders per column)"),

        h2("11.2 Empty States"),
        bullet("Lead list empty: Icon(UserPlus) + '\u0647\u06cc\u0686 \u0644\u06cc\u062f\u06cc \u06cc\u0627\u0641\u062a \u0646\u0634\u062f' + Create Lead button"),
        bullet("Pipeline empty: Icon(Kanban) + '\u067e\u0627\u06cc\u067e\u0644\u0627\u06cc\u0646 \u062e\u0627\u0644\u06cc \u0627\u0633\u062a' + Create Deal button"),
        bullet("Activity timeline empty: Icon(Activity) + '\u0641\u0639\u0627\u0644\u06cc\u062a\u06cc \u062b\u0628\u062a \u0646\u0634\u062f\u0647' + Log Activity button"),
        bullet("Task list empty: Icon(CheckSquare) + '\u0648\u0638\u06cc\u0641\u0647\u200c\u0627\u06cc \u0648\u062c\u0648\u062f \u0646\u062f\u0627\u0631\u062f' + Create Task button"),
        bullet("All empty states use .crm-empty-state CSS class with icon, title, description, and action button"),

        h2("11.3 Error States"),
        bullet("API error: Toast notification via crmToast.error() with Persian error message from server response"),
        bullet("Network error: Full-page error state with retry button (ErrorBoundary catches)"),
        bullet("Permission denied: Inline 'Access Denied' message with lock icon (not a redirect, stays on page)"),
        bullet("Validation error: Field-level error messages below each form field (red text, input red border)"),
        bullet("Optimistic update revert: Toast 'Change reverted' + data refresh"),

        h2("11.4 Permission Denied States"),
        body("When a user lacks permission for an action, the UI element is either hidden or disabled, depending on the context. Hidden: Menu items, create/edit/delete buttons, action dropdowns. Disabled (with tooltip): Features that the user can see but not interact with (e.g., VIEWER can see pipeline but cannot drag cards). The permission check uses the new usePermissions() hook which provides hasPermission(permission) boolean based on the current user's role and the server-side PERMISSIONS matrix."),

        h2("11.5 Mobile Responsive Rules"),
        makeTable(
          ["Component", "Desktop (>= 1024px)", "Tablet (768-1023px)", "Mobile (< 768px)"],
          [
            ["Lead List", "Full table with all columns", "Table with fewer columns", "Card view (crm-mobile-card)"],
            ["Pipeline", "Horizontal scroll Kanban", "2-column grid", "Single list + stage filter"],
            ["Deal Detail", "Full tabs layout", "Full tabs layout", "Accordion layout"],
            ["Activity Timeline", "Full timeline with details", "Compact timeline", "Minimal timeline (type + subject)"],
            ["Task List", "Full list with all fields", "Compact list", "Card view with essential fields"],
            ["Forms", "Multi-step wizard in Dialog", "Full-width Dialog", "Full-screen Dialog (sheet)"],
          ],
          [90, 130, 130, 150]
        ),

        // ═══════════════════════════════════════════════
        // SECTION 12: Testing Plan
        // ═══════════════════════════════════════════════
        h1("12. Testing Plan"),
        body("Frontend testing focuses on component behavior, user interactions, and integration with the backend API. The testing strategy uses Vitest (already configured in the project) for unit and component tests, and Playwright for E2E tests. Tests are organized by feature module."),

        h2("12.1 Component Tests (Vitest + React Testing Library)"),
        makeTable(
          ["Test Suite", "Tests", "Priority"],
          [
            ["LeadForm", "Validates required fields, phone format, source selection, submits correct data", "High"],
            ["DealForm", "Validates title/value required, async customer select, stage selection", "High"],
            ["ActivityForm", "Validates type/subject, date range, related entity selection", "Medium"],
            ["TaskForm", "Validates title required, priority selection, due date, assignee", "High"],
            ["TaskCard", "Renders title/priority/status, complete toggle fires callback, overdue highlight", "Medium"],
            ["PipelineColumn", "Renders stage header, deal count, total value, scrollable cards", "High"],
            ["DealCard", "Renders deal info, draggable attribute, click opens detail", "Medium"],
            ["ActivityTimeline", "Groups by date, renders activity items, load more pagination", "Medium"],
            ["useLeads hook", "Fetches data, handles loading/error, pagination, search/filters", "High"],
            ["usePermissions hook", "Returns correct booleans for each role/permission combo", "High"],
          ],
          [110, 300, 60]
        ),

        h2("12.2 Integration Tests"),
        bullet("Lead CRUD flow: Create lead via form -> verify in list -> edit -> verify changes -> delete -> verify removed"),
        bullet("Lead Convert flow: Create lead -> convert to customer -> verify customer created -> verify lead status changed"),
        bullet("Deal stage change: Create deal in NEW -> move to QUALIFIED via API -> verify stage history recorded"),
        bullet("Task assignment: Create task unassigned -> assign to user -> verify assignedUserId updated"),
        bullet("Activity timeline: Create activities for lead -> verify timeline shows them grouped by date"),
        bullet("Permission enforcement: Login as VIEWER -> verify create/edit buttons hidden, drag disabled"),

        h2("12.3 E2E Tests (Playwright)"),
        makeTable(
          ["Test", "Flow", "Assertions"],
          [
            ["Lead Flow", "Login -> navigate to Leads -> create lead -> view detail -> edit -> convert", "Lead appears in list, detail shows correct data, customer created after convert"],
            ["Pipeline Drag Drop", "Login -> navigate to Pipeline -> drag deal to next stage", "Deal moves to new column, toast confirms, stage history updated"],
            ["Create Deal from Match", "Login -> navigate to Matches -> click Create Deal -> fill form", "Deal created with correct customer/property, linked to lead"],
            ["Task Today View", "Login -> navigate to Tasks -> Today tab -> complete a task", "Task marked complete, removed from today view, toast confirms"],
            ["Permission Denied", "Login as VIEWER -> navigate to Leads -> attempt edit", "Edit button hidden, API returns 403 if direct call attempted"],
          ],
          [110, 250, 250]
        ),

        // ═══════════════════════════════════════════════
        // SECTION 13: Implementation Roadmap
        // ═══════════════════════════════════════════════
        h1("13. Implementation Roadmap"),
        body("The implementation is divided into 6 sub-phases, each building on the previous. The ordering ensures that infrastructure is in place before feature components, and that each sub-phase produces a testable increment. Each sub-phase includes its file list, dependencies, and test requirements."),

        h2("13.1 Phase 3.1: Navigation + Layout + Infrastructure"),
        h3("Files to Create/Modify"),
        bullet("src/types/crm-v11.ts (NEW) - All TypeScript interfaces and enum types"),
        bullet("src/hooks/use-permissions.ts (NEW) - Granular permission hook"),
        bullet("src/lib/utils-crm.ts (MODIFY) - Add label maps, badge helpers, permission helpers"),
        bullet("src/app/globals.css (MODIFY) - Add .crm-badge-* for lead/deal statuses"),
        bullet("src/components/crm/crm-app.tsx (MODIFY) - Add sales menu items, update renderContent, extend QuickAdd"),
        bullet("src/lib/store.ts (MODIFY) - Add pipelineFilters, taskViewMode optional fields"),

        h3("Dependencies"),
        bullet("None - this is the foundation phase"),

        h3("Tests"),
        bullet("Unit: usePermissions hook returns correct values for each role"),
        bullet("Unit: New label maps return correct Persian strings"),
        bullet("Integration: New menu items appear for authorized users, hidden for VIEWER"),

        h3("Estimated Effort"),
        body("4-6 hours. This phase is primarily additive (new arrays, new types, new CSS classes) with minimal risk of breaking v1.0 functionality."),

        h2("13.2 Phase 3.2: Lead Pages"),
        h3("Files to Create"),
        bullet("src/components/crm/leads.tsx - Lead list page"),
        bullet("src/components/crm/lead-detail.tsx - Lead detail page with tabs"),
        bullet("src/components/crm/lead-form.tsx - Lead create/edit form"),
        bullet("src/hooks/use-leads.ts - Lead data fetching hooks"),

        h3("Dependencies"),
        bullet("Phase 3.1 (types, permission hook, label maps, CSS classes)"),

        h3("Tests"),
        bullet("Component: LeadForm validation and submission"),
        bullet("Hook: useLeads fetch, pagination, search, error handling"),
        bullet("Integration: Create lead -> appears in list -> view detail -> edit"),

        h3("Estimated Effort"),
        body("8-12 hours. The lead module has 3 components + 1 hook, covering CRUD + list + detail + convert. The lead-detail page with 5 tabs is the most complex component."),

        h2("13.3 Phase 3.3: Pipeline (Kanban)"),
        h3("Files to Create"),
        bullet("src/components/crm/pipeline.tsx - Pipeline board (Kanban container)"),
        bullet("src/components/crm/pipeline-column.tsx - Pipeline column component"),
        bullet("src/components/crm/deal-card.tsx - Deal card for pipeline"),
        bullet("src/hooks/use-pipeline.ts - Pipeline data hook"),

        h3("Dependencies"),
        bullet("Phase 3.1 (types, permissions, CSS)"),
        bullet("Phase 3.2 (lead integration for lead-to-deal flow)"),

        h3("Tests"),
        bullet("Component: PipelineColumn renders correct stage header and deal count"),
        bullet("Component: DealCard is draggable, renders correct data"),
        bullet("Integration: Drag deal to new stage -> API called -> toast shown"),
        bullet("E2E: Full pipeline drag-and-drop flow"),

        h3("Estimated Effort"),
        body("10-14 hours. The Kanban board is the most technically challenging component, requiring drag-and-drop implementation, optimistic UI, and responsive design (desktop Kanban + mobile list view)."),

        h2("13.4 Phase 3.4: Deal Pages"),
        h3("Files to Create"),
        bullet("src/components/crm/deals.tsx - Deal list page"),
        bullet("src/components/crm/deal-detail.tsx - Deal detail page with tabs"),
        bullet("src/components/crm/deal-form.tsx - Deal create/edit form"),
        bullet("src/hooks/use-deals.ts - Deal data fetching hooks"),

        h3("Dependencies"),
        bullet("Phase 3.3 (pipeline, deal-card component reused)"),

        h3("Tests"),
        bullet("Component: DealForm validation and async selects"),
        bullet("Integration: Create deal -> appears in pipeline -> edit stage -> verify history"),
        bullet("Integration: Create deal from match (PropertyMatches integration)"),

        h3("Estimated Effort"),
        body("6-8 hours. The deal module reuses the DealCard from pipeline and follows the same pattern as leads."),

        h2("13.5 Phase 3.5: Tasks + Activities"),
        h3("Files to Create"),
        bullet("src/components/crm/tasks.tsx - Task list page with view tabs"),
        bullet("src/components/crm/task-card.tsx - Task card component"),
        bullet("src/components/crm/task-form.tsx - Task create/edit form"),
        bullet("src/components/crm/task-list.tsx - Task list with grouping"),
        bullet("src/components/crm/activities.tsx - Activity list page"),
        bullet("src/components/crm/activity-timeline.tsx - Timeline component"),
        bullet("src/components/crm/activity-form.tsx - Activity create/edit form"),
        bullet("src/hooks/use-tasks.ts - Task data hooks (including today/overdue)"),
        bullet("src/hooks/use-activities.ts - Activity data hooks (including timeline)"),

        h3("Dependencies"),
        bullet("Phase 3.1 (types, permissions)"),

        h3("Tests"),
        bullet("Component: TaskCard complete toggle, priority/status rendering"),
        bullet("Component: ActivityTimeline date grouping, load more"),
        bullet("Integration: Create task -> complete -> verify status change"),
        bullet("Integration: Create activity for lead -> verify in timeline"),

        h3("Estimated Effort"),
        body("8-10 hours. Tasks and Activities are simpler than Leads/Deals. The ActivityTimeline grouping logic adds moderate complexity."),

        h2("13.6 Phase 3.6: Sales Dashboard"),
        h3("Files to Create"),
        bullet("src/components/crm/sales-dashboard.tsx - Sales KPI dashboard with charts"),

        h3("Dependencies"),
        bullet("Phase 3.2 (lead data for KPIs)"),
        bullet("Phase 3.4 (deal data for pipeline stats)"),
        bullet("Phase 3.5 (task data for overdue count)"),

        h3("Tests"),
        bullet("Component: KPI cards render correct values"),
        bullet("Component: Charts render with correct data shapes"),
        bullet("Integration: Dashboard data aggregation from multiple APIs"),

        h3("Estimated Effort"),
        body("4-6 hours. The dashboard is primarily a layout + chart composition component. Recharts is already in use, so the pattern is established."),

        h2("13.7 Roadmap Summary"),
        makeTable(
          ["Phase", "Description", "Files", "Dependencies", "Effort", "Risk"],
          [
            ["3.1", "Infrastructure", "6 files", "None", "4-6h", "Low"],
            ["3.2", "Lead Pages", "4 files", "3.1", "8-12h", "Medium"],
            ["3.3", "Pipeline Kanban", "4 files", "3.1, 3.2", "10-14h", "High"],
            ["3.4", "Deal Pages", "4 files", "3.3", "6-8h", "Medium"],
            ["3.5", "Tasks + Activities", "9 files", "3.1", "8-10h", "Medium"],
            ["3.6", "Sales Dashboard", "1 file", "3.2, 3.4, 3.5", "4-6h", "Low"],
          ],
          [40, 100, 60, 80, 60, 50]
        ),
        body("Total estimated effort: 40-56 hours. The highest-risk phase is 3.3 (Pipeline Kanban) due to drag-and-drop complexity and responsive design. The recommended approach is to implement a functional Kanban first (cards render, columns scroll) and add drag-and-drop as an enhancement within the same phase, with a fallback to click-to-change-stage if DnD proves unstable."),

        // ═══════════════════════════════════════════════
        // SECTION 14: Decision
        // ═══════════════════════════════════════════════
        h1("14. Architecture Readiness Assessment"),
        body("This section evaluates whether the frontend architecture is ready for implementation to begin, based on the completeness of this plan, the availability of all prerequisites, and the absence of blocking unknowns."),

        h2("14.1 Prerequisites Checklist"),
        bullet("Phase 1 (Database): Complete - 11 models, 8 enums, migration applied, seed data present"),
        bullet("Phase 2 (Backend API): Complete - 26 endpoints, 44 tests passing, all permissions enforced"),
        bullet("TypeScript types defined: Yes - src/types/crm-v11.ts specified in Section 9.3"),
        bullet("API endpoints documented: Yes - all endpoints listed with request/response shapes"),
        bullet("Permission matrix defined: Yes - 21 v1.1 permissions mapped in auth.ts"),
        bullet("UI component library: Yes - shadcn/ui (20 components) + needed additions identified"),
        bullet("Design tokens: Yes - CRM color system and badge classes specified"),
        bullet("Form patterns: Yes - react-hook-form + zod pattern adopted for v1.1"),

        h2("14.2 Risk Assessment"),
        makeTable(
          ["Risk", "Severity", "Mitigation"],
          [
            ["Drag-and-drop library choice", "Medium", "Evaluate @hello-pangea/dnd (maintained fork of react-beautiful-dnd); fallback to click-to-change-stage"],
            ["Optimistic UI consistency", "Medium", "Limit optimistic updates to stage changes only; full refetch after other mutations"],
            ["Large bundle size from new components", "Low", "All new components use dynamic() with ssr:false, matching existing pattern"],
            ["Zustand store bloat", "Low", "Only UI state in store; server data in custom hooks with local state"],
            ["Permission check mismatch (client vs server)", "Medium", "Client checks are for UI only; server enforces all permissions; double-checked on critical actions"],
            ["Mobile Kanban UX", "Medium", "Fallback to list view on mobile; Kanban only on desktop/tablet"],
          ],
          [160, 60, 320]
        ),

        h2("14.3 Decision"),
        body("The frontend architecture is fully designed with all prerequisites met, all components specified, all data flows documented, and all risks identified with mitigations. The plan is comprehensive and actionable: each phase has a clear file list, dependency chain, test requirements, and estimated effort. There are no blocking unknowns that would prevent implementation from starting."),

        new Paragraph({
          spacing: { before: 400, after: 200 },
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: "DECISION: A) Ready", bold: true, size: 32, color: "22C55E", font: { ascii: "Calibri", eastAsia: "SimHei" } }),
          ],
        }),

        body("The frontend architecture is ready for implementation to begin with Phase 3.1 (Infrastructure). The recommended starting point is the creation of src/types/crm-v11.ts and src/hooks/use-permissions.ts, as all subsequent phases depend on these foundations."),
      ],
    },
  ],
});

// ─── Generate ───
const OUTPUT = "/home/z/my-project/download/CRM_v11_Frontend_Implementation_Plan.docx";
Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(OUTPUT, buffer);
  console.log("Document generated:", OUTPUT);
});
