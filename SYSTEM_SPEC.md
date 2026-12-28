# GreenSync — Central System Specification (`SYSTEM_SPEC.md`)

> **สถานะ:** Active (Single Source of Truth) | **อัปเดตล่าสุด:** 2026-12-25 | **Workspace:** `c:\Users\Vteca\ALL-ROLES`
> **กฎเหล็ก:** AI และนักพัฒนาทุกคนต้องยึดไฟล์นี้เป็นหลัก หากข้อมูลในเอกสารเก่า (`docs/` หรือ `.project_rules/`) ขัดแย้งกับไฟล์นี้ ให้ยึดไฟล์นี้เสมอ

---

## 1. Tech Stack & Tools ปัจจุบัน (Active Only)

| ส่วนระบบ | เทคโนโลยี / เครื่องมือที่ใช้จริง | รายละเอียดสำคัญ |
| :--- | :--- | :--- |
| **Frontend** | Angular 21 (SSR + Express 5), TypeScript 5.9 | Tailwind CSS v4, ApexCharts, jsPDF, html2canvas, QRCode, Cobe |
| **Frontend Test** | Vitest (Unit) + Playwright (E2E) | `npm test`, `npm run test:e2e`, `npm run typecheck` |
| **Backend** | Java 21 + Quarkus 3.40.1 (Maven `./mvnw.cmd`) | REST Jackson, Hibernate ORM Panache, Validator, Lombok, SmallRye OpenAPI |
| **Database** | PostgreSQL (`127.0.0.1:5433/greenoffice`) | Flyway Migration (`V1`–`V10`), Hibernate `schema-management.strategy: validate` |
| **Auth & Security** | JWT (`jjwt 0.13.0`) + Quarkus Security | Role-based Access Control (`SYSTEM_ADMIN`, `ASSESSOR`, `ORG_ADMIN`, `EXECUTIVE`, `EMPLOYEE`) |
| **File Storage** | **Local Disk Storage** | เก็บไฟล์ที่ `backend/uploads/{avatars,certificates,evidence,general,reports}` เสิร์ฟผ่าน `/uploads/local/...` |
| **PDF / Reports** | JasperReports 7.0.8 | เทมเพลต `.jrxml`/`.jasper` ใน `backend/src/main/resources/reports/` (ฟอนต์ Sarabun) |
| **AI / LLM** | Google Gemini API (`GeminiClient`, `GeminiService`) | GreenBot Chat (`/ai-assistant`, floating `ai-chat`) + AI Bill Scan (`/ai-scan`) |
| **Email** | SMTP ผ่าน `quarkus-mailer` (`MailService`) | รีเซ็ตรหัสผ่านและแจ้งเตือนระบบ |
| **Local Dev Run** | `start-dev.ps1` | Backend `:8080`, Frontend `:4200`, `JAVA_HOME="C:\Program Files\Java\jdk-25.0.2"` |

---

## 2. รายการที่เลิกใช้แล้ว — ห้าม AI นำกลับมาใช้ (Deprecated / Blacklist)

| ของเดิมที่เลิกใช้ | สถานะ | สิ่งที่ใช้แทนในปัจจุบัน | กฎห้ามสำหรับ AI |
| :--- | :--- | :--- | :--- |
| **Stripe** | เลิกใช้แล้ว (Removed) | ระบบจัดการแพ็กเกจ/ใบแจ้งหนี้ภายในฐานข้อมูล (ไม่มี Stripe SDK ใน `pom.xml`) | **ห้าม** เพิ่ม Stripe SDK, Checkout, Webhook, หรือแนะนำให้ตั้งค่า Stripe (แม้จะมีคอลัมน์ `stripe_*` หรือ `@stripe/stripe-js` ค้างเป็น legacy) |
| **Supabase** | เลิกใช้แล้ว (Removed) | Local Disk Storage (`backend/uploads/`) + Local/Docker PostgreSQL | **ห้าม** ใช้ Supabase Storage, Supabase Auth, หรือให้ใส่ค่า `SUPABASE_*` (แม้จะมีคลาส legacy `SupabaseStorageService.java` ค้างอยู่) |
| **ตาราง `organization_units`** | ลบแล้วใน `V10` | ผูกข้อมูลกับ `organizations` โดยตรง | **ห้าม** อ้างอิงหรือสร้าง query ที่เรียกตาราง `organization_units` |
| **Role `USER`** | รวมเข้ากับ `EMPLOYEE` แล้วใน `V2` | ใช้ `EMPLOYEE` แทน | **ห้าม** สร้างเงื่อนไขแยกสิทธิ์ `USER` ใหม่ ให้ใช้ `EMPLOYEE` |
| **โฟลเดอร์ `docs/archive/`** | เก็บประวัติเก่า (Archived) | `SYSTEM_SPEC.md` + `.agents/rules/project-rules.md` | **ห้าม** อ่านหรือยึด Tech Stack จากไฟล์ใน `docs/archive/` (รวม `.project_rules/` เดิม) |

---

## 3. โครงสร้างโปรเจกต์ (Repository Map)

```text
ALL-ROLES/
├── SYSTEM_SPEC.md                 # ไฟล์รายละเอียดกลาง (ไฟล์นี้ — Source of Truth)
├── .agents/rules/project-rules.md # กฎบังคับการทำงานของ AI (โหลดอัตโนมัติ)
├── start-dev.ps1                  # สคริปต์รัน Backend (:8080) + Frontend (:4200)
├── run-system-test.ps1            # สคริปต์รัน System E2E Test
├── docker-compose.prod.yml        # Docker Compose สำหรับ Production Frontend
├── frontend/                      # Angular 21 App (src/app/core, features, layout, shared)
├── backend/                       # Quarkus 3.40 API (src/main/java/th/ac/rmutt/greensync/)
│   ├── uploads/                   # Local file storage
│   └── src/main/resources/
│       ├── application.yml        # คอนฟิกหลัก (%dev ต่อ Postgres 127.0.0.1:5433)
│       ├── db/migration/          # Flyway V1–V10
│       └── reports/               # JasperReports (.jrxml / .jasper)
├── database/                      # ไฟล์ SQL Seed ล่าสุด (greensync-production-seed-v10.sql)
└── docs/                          # เอกสารประกอบ (ดูหัวข้อ 8 เพื่อแยก Active vs Legacy)
```

---

## 4. โครงสร้างฐานข้อมูล (PostgreSQL — 27 ตารางปัจจุบัน)

อ้างอิงจาก Flyway `V1`–`V10` และ `database/greensync-production-seed-v10.sql` (ประกอบด้วย **25 ตารางข้อมูล** [22 JPA Entity + 2 Join Table + 1 ตารางตั้งค่า] และ **2 ตารางระบบ Migration**):

1. **ผู้ใช้ & องค์กร (7):** `organizations`, `users`, `user_profiles`, `roles`, `user_roles` *(Join)*, `assessor_profiles`, `bank_accounts`
2. **การประเมิน & ใบรับรอง (6):** `green_criteria_master`, `assessments`, `assessment_details`, `evidence_files`, `certificates`, `assessment_audit_logs`
3. **คาร์บอนฟุตพริ้นท์ (2):** `emission_factors`, `carbon_activity_logs`
4. **AI & การแจ้งเตือน (2):** `chat_logs`, `notifications`
5. **แพ็กเกจ & การเงิน (7):** `features`, `subscription_plans`, `plan_features` *(Join)*, `organization_subscriptions`, `invoices`, `payments`, `feature_usage_logs`
6. **ระบบ & Migration (3):** `system_settings`, `flyway_schema_history`, `migrations`

---

## 5. บทบาทผู้ใช้ & ฟังก์ชันทั้งหมด (Roles & Routes Matrix)

| Role | หน้า / ฟังก์ชันหลัก (Frontend Routes) |
| :--- | :--- |
| **Public / Auth** | `/` (Home), `/login`, `/register`, `/register/assessor`, `/auth/reset-password`, `/privacy-policy`, `/terms` |
| **Shared (ทุก Role ที่ล็อกอิน)** | `/ai-assistant` (GreenBot), `/notifications`, `/requests` (ติดตามผลประเมิน), `/support` *(ยกเว้น System Admin)* |
| **EMPLOYEE** | `/dashboard`, `/carbon/logs`, `/ai-scan`, `/assessment`, `/green-office/evidence` |
| **ORG_ADMIN** | สิทธิ์ของ Employee + `/assessment/category/:id`, `/org/profile`, `/org-admin/revision-center`, `/org-admin/quota-usage`, `/requests/create`, `/admin/users`, `/subscription`, `/subscription/billing`, `/assessor/report/:id` |
| **EXECUTIVE** | `/dashboard`, `/executive/dashboard`, `/executive/goal-setting`, `/executive/audit-summary`, `/assessment/category/:id`, `/org/profile`, `/org-admin/quota-usage`, `/subscription`, `/subscription/billing`, `/assessor/report/:id` |
| **ASSESSOR** | `/assessor/dashboard`, `/assessor/assignments`, `/assessor/calendar`, `/assessor/evidence/:id`, `/assessor/decide/:id`, `/assessor/report/:id`, `/assessor/history`, `/assessor/notifications`, `/assessor/profile`, `/requests/evaluate/:id`, `/assessor-admin/dashboard` |
| **SYSTEM_ADMIN** | `/admin/dashboard`, `/admin/users`, `/admin/organizations`, `/admin/assessors`, `/admin/criteria`, `/admin/emission-factors`, `/admin/subscriptions`, `/admin/invoices`, `/admin/notifications`, `/admin/audit-logs`, `/admin/settings` (+ เข้าดูหน้าประเมิน/รายงานได้ทั้งหมด) |

---

## 6. แผนที่ Backend REST API (`backend/src/main/java/.../api/`)

| หมวดงาน | API Base Path | Resource Class |
| :--- | :--- | :--- |
| **Auth & Users** | `/auth`, `/users` | `AuthResource`, `UsersResource` |
| **Organizations & Org Admin** | `/organizations`, `/org-admin` | `OrganizationsResource`, `OrgAdminResource` |
| **Green Office & Assessment** | `/assessments`, `/green-office`, `/green-office-data` | `AssessmentsResource`, `GreenOfficeResource`, `GreenOfficeDataResource` |
| **Assessor & Evaluation** | `/assessor`, `/assessor-admin` | `AssessorResource`, `AssessorAdminResource` |
| **Carbon & Executive** | `/carbon-logs`, `/executive` | `CarbonLogsResource`, `ExecutiveResource` |
| **Admin Master Data** | `/admin-stats`, `/admin/green-criteria`, `/admin/emission-factors`, `/audit-logs`, `/settings` | `AnalyticsResource`, `GreenCriteriaResource`, `EmissionFactorsResource`, `AuditLogsResource`, `SettingsResource` |
| **Subscriptions & Payments** | `/subscriptions`, `/payments` | `SubscriptionsResource`, `UserSubscriptionsResource`, `PaymentResource` |
| **Files, Reports, AI, Notify** | `/uploads`, `/reports`, `/gemini`, `/notifications`, `/health` | `UploadsResource`, `ReportsResource`, `GeminiResource`, `NotificationsResource`, `HealthResource` |

---

## 7. Environment Variables ที่ใช้งานจริง (`backend/.env`)

- **Server:** `PORT`, `FRONTEND_URL`, `PUBLIC_API_URL`, `ALLOWED_ORIGINS`, `ENABLE_SWAGGER`
- **Database:** `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`
- **Auth:** `JWT_SECRET` *(บังคับต้องตั้งค่า ไม่งั้น Backend ไม่สตาร์ท)*
- **AI:** `GEMINI_API_KEY`, `GEMINI_BACKUP_API_KEY`
- **Mail (SMTP):** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
- *(ไม่ใช้ `STRIPE_*` และไม่ใช้ `SUPABASE_*`)*

---

## 8. ดัชนีเอกสารใน `docs/` (Active vs Legacy)

- **Active Docs (ใช้อ้างอิงมาตรฐานได้):**
  - `docs/SYSTEM_ADMIN_UI_STANDARD.md` — มาตรฐาน UI Components & Layout
  - `docs/UI_UX_WORKING_STANDARD.md` — มาตรฐานการทำงาน UI/UX
  - `docs/เกณฑ์การประเมินสำนักงานสีเขียว-ปี-2569-131268.pdf` — เกณฑ์ Green Office ปี 2569
- **Archived / Legacy Docs (ย้ายเก็บแล้วที่ `docs/archive/` — ห้าม AI นำไปอ้างอิง Tech Stack):**
  - `docs/archive/legacy-project-rules/` (`SKILL.MD`, `SUPPORT_THE_PROJECT.MD`, `README.md`)
  - `docs/archive/legacy-docs/` (`AUDIT_REPORT_TH.md`, `GO_LIVE_CHECKLIST.md`, `UI_DATA_CONNECTION_AUDIT.md`, `GIT_HANDOFF_REVIEW_TH.md`, `SECURITY_ROTATION_CHECKLIST.md`, `DATA_DICTIONARY_TH.md`)

---

## 9. กติกาการอัปเดตไฟล์กลางนี้
ทุกครั้งที่มีการ **เพิ่ม/ลบตารางฐานข้อมูล**, **เปลี่ยนเครื่องมือ/บริการภายนอก**, หรือ **เพิ่มโมดูล/Role ใหม่** ให้เข้ามาอัปเดต `SYSTEM_SPEC.md` ควบคู่กันทันที เพื่อให้ AI และทีมทำงานบนข้อมูลชุดเดียวกันเสมอ
