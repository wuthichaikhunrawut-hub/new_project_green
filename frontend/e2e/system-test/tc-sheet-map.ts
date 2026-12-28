// Auto-generated exact 1-to-1 mapping between Test Case IDs (179 cases) and Google Sheet v2 rows.
// Spreadsheet v2: https://docs.google.com/spreadsheets/d/1JQRW90igNer6oa83_TruJ99JSmFiFcksQkz9KJU5ckU/edit

export const SPREADSHEET_ID = '1JQRW90igNer6oa83_TruJ99JSmFiFcksQkz9KJU5ckU';

export interface SheetCellTarget {
  sheet: 'System Admin' | 'Org Admin' | 'Assessor' | 'Employee' | 'Executive' | 'Public';
  row: number;
  title: string;
}

export const TC_SHEET_MAP: Record<string, SheetCellTarget> = {
  "TC-SA-001": {
    "sheet": "System Admin",
    "row": 3,
    "title": "เข้าสู่ระบบด้วยบัญชี System Admin และตรวจสอบเมนูตามบทบาท"
  },
  "TC-SA-002": {
    "sheet": "System Admin",
    "row": 4,
    "title": "ป้องกันการเข้าสู่ระบบเมื่อรหัสผ่านผิดหรือข้อมูลว่าง (Validation & 401)"
  },
  "TC-SA-003": {
    "sheet": "System Admin",
    "row": 5,
    "title": "ทดสอบปุ่มแสดง/ซ่อนรหัสผ่าน ลืมรหัสผ่าน และหน้าตั้งรหัสผ่านใหม่ (/auth/reset-password)"
  },
  "TC-SA-004": {
    "sheet": "System Admin",
    "row": 6,
    "title": "ตรวจสอบความถูกต้องตัวเลข KPI และสัดส่วนแพ็กเกจบนแดชบอร์ด (/admin/dashboard)"
  },
  "TC-SA-005": {
    "sheet": "System Admin",
    "row": 7,
    "title": "ตรวจสอบการป้องกันสิทธิ์ Backend API ข้ามบทบาท (API Authorization)"
  },
  "TC-SA-006": {
    "sheet": "System Admin",
    "row": 9,
    "title": "ค้นหาและกรองสถานะรายชื่อผู้ตรวจประเมิน"
  },
  "TC-SA-007": {
    "sheet": "System Admin",
    "row": 10,
    "title": "อนุมัติ/ยืนยันบัญชีผู้ตรวจประเมินใหม่ (เชื่อมโยงสิทธิ์ Assessor)"
  },
  "TC-SA-008": {
    "sheet": "System Admin",
    "row": 11,
    "title": "ยกเลิกการยืนยัน ระงับ และเปิดใช้งานบัญชีผู้ตรวจประเมินกลับคืน"
  },
  "TC-SA-009": {
    "sheet": "System Admin",
    "row": 12,
    "title": "มอบหมายงานตรวจประเมินให้ผู้ตรวจ (เชื่อมโยง Org Admin & Assessor)"
  },
  "TC-SA-010": {
    "sheet": "System Admin",
    "row": 13,
    "title": "เปลี่ยนผู้ตรวจประเมินที่ได้รับมอบหมาย (Reassign Assessor)"
  },
  "TC-SA-011": {
    "sheet": "System Admin",
    "row": 14,
    "title": "ตรวจสอบการจ่ายค่าตอบแทนผู้ตรวจ (Payout) กรณีตรวจเสร็จแล้ว vs ยังไม่เสร็จ"
  },
  "TC-SA-012": {
    "sheet": "System Admin",
    "row": 15,
    "title": "ค้นหา กรอง และเปลี่ยนหน้า Pagination ในแท็บมอบหมายงาน"
  },
  "TC-SA-013": {
    "sheet": "System Admin",
    "row": 17,
    "title": "กรองตามแท็บประเภทอุตสาหกรรมและค้นหาองค์กร"
  },
  "TC-SA-014": {
    "sheet": "System Admin",
    "row": 18,
    "title": "สร้างองค์กรใหม่ด้วยข้อมูลที่ถูกต้อง"
  },
  "TC-SA-015": {
    "sheet": "System Admin",
    "row": 19,
    "title": "ตรวจสอบ Validation สร้างองค์กร (ชื่อว่าง, Tax ID ผิด/ซ้ำ, เป้าหมายนอกช่วง 0–100%)"
  },
  "TC-SA-016": {
    "sheet": "System Admin",
    "row": 20,
    "title": "แก้ไขข้อมูลองค์กรและตรวจสอบ Confirm Discard เมื่อปิด Modal"
  },
  "TC-SA-017": {
    "sheet": "System Admin",
    "row": 21,
    "title": "ระงับและเปิดใช้งานองค์กร (เชื่อมโยงสิทธิ์ Org Admin & Employee)"
  },
  "TC-SA-018": {
    "sheet": "System Admin",
    "row": 22,
    "title": "ส่งออกรายชื่อองค์กรเป็นไฟล์ CSV"
  },
  "TC-SA-019": {
    "sheet": "System Admin",
    "row": 24,
    "title": "ค้นหา กรองตามสิทธิ์ (Role) และกรองตามองค์กร"
  },
  "TC-SA-020": {
    "sheet": "System Admin",
    "row": 25,
    "title": "สร้างผู้ใช้งานใหม่พร้อมกำหนดสิทธิ์และสังกัดองค์กร"
  },
  "TC-SA-021": {
    "sheet": "System Admin",
    "row": 26,
    "title": "ตรวจสอบ Validation สร้างผู้ใช้ (อีเมลซ้ำ รูปแบบอีเมลผิด รหัสผ่านสั้น)"
  },
  "TC-SA-022": {
    "sheet": "System Admin",
    "row": 27,
    "title": "แก้ไขสิทธิ์/ข้อมูลผู้ใช้งาน และระงับ/เปิดใช้งานบัญชีผู้ใช้"
  },
  "TC-SA-023": {
    "sheet": "System Admin",
    "row": 28,
    "title": "ลบผู้ใช้งานและป้องกันการลบบัญชีตนเอง"
  },
  "TC-SA-024": {
    "sheet": "System Admin",
    "row": 30,
    "title": "ตรวจสอบการแสดงผลเกณฑ์ประเมินครบ 7 หมวด และฟังก์ชันค้นหา/กรองหมวด"
  },
  "TC-SA-025": {
    "sheet": "System Admin",
    "row": 31,
    "title": "เพิ่มเกณฑ์ประเมินใหม่และตรวจสอบ Validation (ค่าว่าง, คะแนนติดลบ, รหัสซ้ำ)"
  },
  "TC-SA-026": {
    "sheet": "System Admin",
    "row": 32,
    "title": "แก้ไขเกณฑ์ประเมินและลบเกณฑ์ทดสอบ"
  },
  "TC-SA-027": {
    "sheet": "System Admin",
    "row": 34,
    "title": "กรองค่าสัมประสิทธิ์ตาม Scope 1–3, กรองปี, ค้นหา และ Export CSV"
  },
  "TC-SA-028": {
    "sheet": "System Admin",
    "row": 35,
    "title": "เพิ่มค่าสัมประสิทธิ์ใหม่และตรวจการนำไปใช้คำนวณจริงในหน้า /carbon/logs"
  },
  "TC-SA-029": {
    "sheet": "System Admin",
    "row": 36,
    "title": "ตรวจสอบ Validation ค่าสัมประสิทธิ์ (ค่าว่าง, ค่าติดลบ/0, ชื่อซ้ำ)"
  },
  "TC-SA-030": {
    "sheet": "System Admin",
    "row": 37,
    "title": "แก้ไขและลบค่าสัมประสิทธิ์ทดสอบ"
  },
  "TC-SA-031": {
    "sheet": "System Admin",
    "row": 39,
    "title": "ตรวจสอบรายการใบแจ้งหนี้ กรองสถานะ และดูรายละเอียดสลิปการโอนเงิน"
  },
  "TC-SA-032": {
    "sheet": "System Admin",
    "row": 40,
    "title": "อนุมัติการชำระเงินใบแจ้งหนี้ (เชื่อมโยง Org Admin Subscription)"
  },
  "TC-SA-033": {
    "sheet": "System Admin",
    "row": 41,
    "title": "ปฏิเสธใบแจ้งหนี้พร้อมระบุเหตุผล"
  },
  "TC-SA-034": {
    "sheet": "System Admin",
    "row": 42,
    "title": "สร้างแพ็กเกจใหม่พร้อมกำหนดฟีเจอร์และโควต้าต่อเดือน"
  },
  "TC-SA-035": {
    "sheet": "System Admin",
    "row": 43,
    "title": "แก้ไขราคา/โควต้าแพ็กเกจ และปิด/เปิดใช้งานแพ็กเกจ"
  },
  "TC-SA-036": {
    "sheet": "System Admin",
    "row": 44,
    "title": "ตรวจสอบ Validation แพ็กเกจ (ราคาติดลบ, ชื่อว่าง, โควต้าติดลบ)"
  },
  "TC-SA-037": {
    "sheet": "System Admin",
    "row": 46,
    "title": "ส่งการแจ้งเตือนประกาศ (Broadcast) ถึงกลุ่มเป้าหมายและตรวจประวัติการส่ง"
  },
  "TC-SA-038": {
    "sheet": "System Admin",
    "row": 47,
    "title": "ตรวจสอบการกรองและการแสดงผล Audit Logs (/admin/audit-logs)"
  },
  "TC-SA-039": {
    "sheet": "System Admin",
    "row": 48,
    "title": "ส่งออก Audit Logs เป็นไฟล์ CSV"
  },
  "TC-SA-040": {
    "sheet": "System Admin",
    "row": 49,
    "title": "แก้ไขและบันทึกการตั้งค่าทั่วไปและกฎการประมวลผลคาร์บอน (/admin/settings)"
  },
  "TC-SA-041": {
    "sheet": "System Admin",
    "row": 50,
    "title": "ทดสอบเปิด/ปิดโหมดปิดปรับปรุงระบบ (Maintenance Mode) ในหน้า /admin/settings"
  },
  "TC-SA-042": {
    "sheet": "System Admin",
    "row": 51,
    "title": "ทดสอบผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท System Admin"
  },
  "TC-SA-043": {
    "sheet": "System Admin",
    "row": 52,
    "title": "ตรวจสอบการแจ้งเตือนส่วนตัว (/notifications) สลับแท็บ อ่านรายตัว และอ่านทั้งหมด"
  },
  "TC-SA-044": {
    "sheet": "System Admin",
    "row": 53,
    "title": "ตรวจสอบปุ่มย่อ/ขยาย Sidebar และการแสดงผล Responsive"
  },
  "TC-SA-045": {
    "sheet": "System Admin",
    "row": 54,
    "title": "ออกจากระบบ (Logout) และตรวจการล้าง Session Token"
  },
  "TC-OA-001": {
    "sheet": "Org Admin",
    "row": 3,
    "title": "ลงทะเบียนองค์กรใหม่พร้อมบัญชี Org Admin (/register)"
  },
  "TC-OA-002": {
    "sheet": "Org Admin",
    "row": 4,
    "title": "ตรวจสอบ Validation หน้าลงทะเบียนองค์กร (อีเมลซ้ำ, Tax ID ผิด, รหัสไม่ตรงกัน)"
  },
  "TC-OA-003": {
    "sheet": "Org Admin",
    "row": 5,
    "title": "เข้าสู่ระบบด้วยบัญชี Org Admin และตรวจสอบเมนูตามบทบาทจริง"
  },
  "TC-OA-004": {
    "sheet": "Org Admin",
    "row": 6,
    "title": "ตรวจสอบตัวเลข KPI แดชบอร์ดองค์กร การสลับกราฟ และ Export สรุปผล"
  },
  "TC-OA-005": {
    "sheet": "Org Admin",
    "row": 8,
    "title": "Org Admin บันทึกข้อมูลคาร์บอนด้วยตนเองและตรวจสูตรคำนวณ (usage × factor)"
  },
  "TC-OA-006": {
    "sheet": "Org Admin",
    "row": 9,
    "title": "แก้ไขรายการคาร์บอน (เปลี่ยนปริมาณ/Factor) และตรวจการคำนวณใหม่"
  },
  "TC-OA-007": {
    "sheet": "Org Admin",
    "row": 10,
    "title": "Org Admin สแกนบิลด้วย AI OCR (/ai-scan) และยืนยันบันทึกลง Carbon Logs"
  },
  "TC-OA-008": {
    "sheet": "Org Admin",
    "row": 12,
    "title": "เลือกหมวด 1–6 ให้คะแนนตนเองตามระดับ 0–4 และตรวจการอัปเดต Radar Chart"
  },
  "TC-OA-009": {
    "sheet": "Org Admin",
    "row": 13,
    "title": "ตรวจสอบ Backend Validation ป้องกันการส่งคะแนนผิดระดับ (ScoreTiers HTTP 400)"
  },
  "TC-OA-010": {
    "sheet": "Org Admin",
    "row": 14,
    "title": "บันทึกฉบับร่างแบบประเมินตนเอง (Save Progress) และเปิดกลับมาตรวจสอบ"
  },
  "TC-OA-011": {
    "sheet": "Org Admin",
    "row": 15,
    "title": "ตรวจสอบการแจ้งเตือนป้องกันข้อมูลหายเมื่อเปลี่ยนหน้า (unsavedChangesGuard)"
  },
  "TC-OA-012": {
    "sheet": "Org Admin",
    "row": 16,
    "title": "ทดสอบแบบประเมินหมวด 7 กรณีขอต่ออายุ (RENEWAL) — ข้อ 7.1 และ 7.2"
  },
  "TC-OA-013": {
    "sheet": "Org Admin",
    "row": 17,
    "title": "ทดสอบแบบประเมินหมวด 7 กรณีขอยกระดับ (UPGRADE) — แสดงเฉพาะข้อ 7.1"
  },
  "TC-OA-014": {
    "sheet": "Org Admin",
    "row": 18,
    "title": "ส่งออกรายงานผลการประเมินตนเองเป็นไฟล์ PDF"
  },
  "TC-OA-015": {
    "sheet": "Org Admin",
    "row": 20,
    "title": "อัปโหลดไฟล์หลักฐานผูกกับหมวด/ข้อเกณฑ์ และตรวจ AI ตรวจสอบเอกสาร"
  },
  "TC-OA-016": {
    "sheet": "Org Admin",
    "row": 21,
    "title": "ตรวจสอบ Validation อัปโหลดหลักฐาน (ไฟล์เกินขนาด / นามสกุลไม่รองรับ)"
  },
  "TC-OA-017": {
    "sheet": "Org Admin",
    "row": 22,
    "title": "ค้นหา กรองตามหมวด แก้ไขชื่อไฟล์ และลบไฟล์หลักฐาน"
  },
  "TC-OA-018": {
    "sheet": "Org Admin",
    "row": 24,
    "title": "สร้างและส่งคำขอรับรอง Green Office (ประเภทขอใหม่ NEW)"
  },
  "TC-OA-019": {
    "sheet": "Org Admin",
    "row": 25,
    "title": "สร้างคำขอรับรองประเภทต่ออายุ (RENEWAL) และตรวจสอบการ Snapshot ประเภทคำขอ"
  },
  "TC-OA-020": {
    "sheet": "Org Admin",
    "row": 26,
    "title": "ตรวจสอบเงื่อนไขล็อกแบบประเมินหลังส่งคำขอ (AssessmentUpdatePolicy)"
  },
  "TC-OA-021": {
    "sheet": "Org Admin",
    "row": 27,
    "title": "ติดตามสถานะคำขอรับรองในหน้า /requests กรองสถานะ และเปิดดูรายละเอียด"
  },
  "TC-OA-022": {
    "sheet": "Org Admin",
    "row": 28,
    "title": "เปิดศูนย์แก้ไขข้อมูล (/org-admin/revision-center) ดูรายการที่ Assessor ส่งกลับ"
  },
  "TC-OA-023": {
    "sheet": "Org Admin",
    "row": 29,
    "title": "แก้ไขตัวเลขคาร์บอนในศูนย์แก้ไขข้อมูล (ตรวจ Validation ค่าติดลบ + คำนวณใหม่)"
  },
  "TC-OA-024": {
    "sheet": "Org Admin",
    "row": 30,
    "title": "อัปโหลดหลักฐานฉบับแก้ไขและกดส่งกลับให้ผู้ตรวจประเมินตรวจสอบใหม่"
  },
  "TC-OA-025": {
    "sheet": "Org Admin",
    "row": 32,
    "title": "Org Admin เปิดดูแดชบอร์ดผู้บริหาร (/executive/dashboard) และตรวจยอด tCO2e"
  },
  "TC-OA-026": {
    "sheet": "Org Admin",
    "row": 33,
    "title": "Org Admin ตั้งเป้าหมายลดคาร์บอน Net Zero (/executive/goal-setting)"
  },
  "TC-OA-027": {
    "sheet": "Org Admin",
    "row": 34,
    "title": "Org Admin ดูสรุปผลประเมินรายหมวด 1–7 (/executive/audit-summary)"
  },
  "TC-OA-028": {
    "sheet": "Org Admin",
    "row": 36,
    "title": "แก้ไขข้อมูลโปรไฟล์องค์กรและโปรไฟล์ส่วนตัว (/org/profile)"
  },
  "TC-OA-029": {
    "sheet": "Org Admin",
    "row": 37,
    "title": "สร้างผู้ใช้งานใหม่ภายในองค์กร (สิทธิ์ Employee / Executive)"
  },
  "TC-OA-030": {
    "sheet": "Org Admin",
    "row": 38,
    "title": "แก้ไข ระงับ และลบผู้ใช้งานภายในองค์กร"
  },
  "TC-OA-031": {
    "sheet": "Org Admin",
    "row": 39,
    "title": "ตรวจสอบหน้าการใช้งานโควต้า (/org-admin/quota-usage) และการนับเพิ่มเมื่อใช้งานจริง"
  },
  "TC-OA-032": {
    "sheet": "Org Admin",
    "row": 40,
    "title": "ดูรายการแพ็กเกจ เปรียบเทียบฟีเจอร์ และเปลี่ยนเป็นแพ็กเกจฟรี (/subscription)"
  },
  "TC-OA-033": {
    "sheet": "Org Admin",
    "row": 41,
    "title": "อัปเกรดแพ็กเกจและออกใบแจ้งหนี้ในหน้าจัดการการชำระเงิน (/subscription/billing)"
  },
  "TC-OA-034": {
    "sheet": "Org Admin",
    "row": 42,
    "title": "ตรวจสอบการอัปเดตสถานะใบแจ้งหนี้และแพ็กเกจหลัง System Admin อนุมัติ"
  },
  "TC-OA-035": {
    "sheet": "Org Admin",
    "row": 44,
    "title": "สอบถามผู้ช่วย AI GreenBot (/ai-assistant) เรื่องเกณฑ์ Green Office ขององค์กร"
  },
  "TC-OA-036": {
    "sheet": "Org Admin",
    "row": 45,
    "title": "ตรวจสอบการแจ้งเตือน (/notifications) เมื่อผู้ตรวจมอบหมายงานหรือส่งกลับแก้ไข"
  },
  "TC-OA-037": {
    "sheet": "Org Admin",
    "row": 46,
    "title": "ส่งตั๋วความช่วยเหลือในหน้าศูนย์ช่วยเหลือ (/support)"
  },
  "TC-OA-038": {
    "sheet": "Org Admin",
    "row": 47,
    "title": "ตรวจสอบปุ่มนำทางลัดและลิงก์นโยบายความเป็นส่วนตัว/ข้อตกลง (/privacy-policy, /terms)"
  },
  "TC-OA-039": {
    "sheet": "Org Admin",
    "row": 48,
    "title": "ตรวจสอบการดาวน์โหลดและเปิดดูรายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id)"
  },
  "TC-OA-040": {
    "sheet": "Org Admin",
    "row": 49,
    "title": "ตรวจสอบการส่งออกข้อมูลคาร์บอนเป็น CSV และ PDF จากหน้า /carbon/logs"
  },
  "TC-OA-041": {
    "sheet": "Org Admin",
    "row": 50,
    "title": "ตรวจสอบการป้องกันการเข้าถึงข้อมูลองค์กรอื่น (Cross-Org Isolation)"
  },
  "TC-OA-042": {
    "sheet": "Org Admin",
    "row": 51,
    "title": "ออกจากระบบ (Logout) ของ Org Admin และตรวจการป้องกันการกลับเข้าหน้าเดิม"
  },
  "TC-AS-001": {
    "sheet": "Assessor",
    "row": 3,
    "title": "ลงทะเบียนผู้ตรวจประเมินใหม่พร้อมแนบเอกสารคุณวุฒิ (/register/assessor)"
  },
  "TC-AS-002": {
    "sheet": "Assessor",
    "row": 4,
    "title": "ป้องกันการเข้าสู่ระบบก่อนได้รับการอนุมัติจาก System Admin"
  },
  "TC-AS-003": {
    "sheet": "Assessor",
    "row": 5,
    "title": "เข้าสู่ระบบด้วยบัญชี Assessor ที่ยืนยันแล้ว และตรวจสอบเมนูตามบทบาท"
  },
  "TC-AS-004": {
    "sheet": "Assessor",
    "row": 6,
    "title": "ตรวจสอบการ์ดสถิติ (Stat Cards 4 ใบ) ปี พ.ศ. หน่วย tCO2e และเกณฑ์ระดับรับรองบนคอนโซล"
  },
  "TC-AS-005": {
    "sheet": "Assessor",
    "row": 8,
    "title": "ค้นหา กรองสถานะ/ปี พ.ศ. และตรวจยอดคาร์บอนในรายการคำขอ (/assessor/assignments)"
  },
  "TC-AS-006": {
    "sheet": "Assessor",
    "row": 9,
    "title": "เปิดหน้าตรวจประเมินคำขอ (/requests/evaluate/:id) จากรายการคำขอ"
  },
  "TC-AS-007": {
    "sheet": "Assessor",
    "row": 10,
    "title": "ตรวจไฟล์หลักฐานรายเกณฑ์ (/assessor/evidence/:id) และเปิดดูเอกสารแนบ"
  },
  "TC-AS-008": {
    "sheet": "Assessor",
    "row": 11,
    "title": "บันทึกผลการตรวจหลักฐานรายข้อ (ผ่าน / ต้องแก้ไข) พร้อมความเห็นผู้ตรวจ"
  },
  "TC-AS-009": {
    "sheet": "Assessor",
    "row": 12,
    "title": "ส่งคำขอกลับให้องค์กรแก้ไข (NEEDS_REVISION) — เชื่อมโยง Org Admin Revision Center"
  },
  "TC-AS-010": {
    "sheet": "Assessor",
    "row": 13,
    "title": "ตรวจสอบคำขอที่องค์กรส่งแก้ไขกลับมาใหม่ (Resubmitted)"
  },
  "TC-AS-011": {
    "sheet": "Assessor",
    "row": 15,
    "title": "ให้คะแนนผู้ตรวจรายข้อ (assessor_score) และตรวจสอบการคำนวณคะแนนถ่วงน้ำหนัก (Weighted Score)"
  },
  "TC-AS-012": {
    "sheet": "Assessor",
    "row": 16,
    "title": "ตรวจสอบ Logic บล็อกการอนุมัติเมื่อยังกรอกคะแนนผู้ตรวจไม่ครบทุกข้อ (ApprovalEngine HTTP 400)"
  },
  "TC-AS-013": {
    "sheet": "Assessor",
    "row": 17,
    "title": "ตรวจสอบเกณฑ์ตัดสินระดับเหรียญ (ทอง / เงิน / ทองแดง / ไม่ผ่านเกณฑ์)"
  },
  "TC-AS-014": {
    "sheet": "Assessor",
    "row": 18,
    "title": "ตรวจสอบการให้คะแนนและตัดสินผลหมวด 7 (RENEWAL: 7.1 + 7.2 ขั้นต่ำ 3/4 กิจกรรม)"
  },
  "TC-AS-015": {
    "sheet": "Assessor",
    "row": 19,
    "title": "ตรวจสอบการยืนยันรหัสผ่านผิดเมื่อกดอนุมัติผลการประเมิน"
  },
  "TC-AS-016": {
    "sheet": "Assessor",
    "row": 20,
    "title": "อนุมัติผ่านเกณฑ์สำเร็จด้วยรหัสผ่านที่ถูกต้อง (เชื่อมโยง Org Admin & Executive)"
  },
  "TC-AS-017": {
    "sheet": "Assessor",
    "row": 21,
    "title": "ตัดสินไม่ผ่านเกณฑ์ (REJECTED) พร้อมระบุเหตุผลประกอบ"
  },
  "TC-AS-018": {
    "sheet": "Assessor",
    "row": 23,
    "title": "ตรวจสอบประวัติการประเมิน กรอง ค้นหา และเรียงลำดับ (/assessor/history)"
  },
  "TC-AS-019": {
    "sheet": "Assessor",
    "row": 24,
    "title": "ส่งออกประวัติการประเมินเป็นไฟล์ CSV และ PDF (assessor_history.jasper)"
  },
  "TC-AS-020": {
    "sheet": "Assessor",
    "row": 25,
    "title": "เปิดรายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id) และดาวน์โหลดใบรับรอง PDF"
  },
  "TC-AS-021": {
    "sheet": "Assessor",
    "row": 26,
    "title": "ตรวจสอบปฏิทินงานตรวจประเมิน (/assessor/calendar) และการสลับเดือน"
  },
  "TC-AS-022": {
    "sheet": "Assessor",
    "row": 28,
    "title": "แก้ไขโปรไฟล์ผู้ตรวจ ความเชี่ยวชาญ และข้อมูลบัญชีธนาคารรับค่าตอบแทน (/assessor/profile)"
  },
  "TC-AS-023": {
    "sheet": "Assessor",
    "row": 29,
    "title": "ทดสอบผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท Assessor"
  },
  "TC-AS-024": {
    "sheet": "Assessor",
    "row": 30,
    "title": "ตรวจสอบการแจ้งเตือนผู้ตรวจ (/assessor/notifications และ /notifications)"
  },
  "TC-AS-025": {
    "sheet": "Assessor",
    "row": 31,
    "title": "ส่งตั๋วความช่วยเหลือในหน้า /support ของสิทธิ์ Assessor"
  },
  "TC-AS-026": {
    "sheet": "Assessor",
    "row": 32,
    "title": "ออกจากระบบ (Logout) ของสิทธิ์ Assessor"
  },
  "TC-EM-001": {
    "sheet": "Employee",
    "row": 3,
    "title": "เข้าสู่ระบบด้วยบัญชี Employee และตรวจสอบเมนูตามบทบาทจริง"
  },
  "TC-EM-002": {
    "sheet": "Employee",
    "row": 4,
    "title": "ตรวจสอบการป้องกันสิทธิ์ Backend API ของ Employee (ไม่สามารถสร้างคำขอ/จัดการผู้ใช้ได้)"
  },
  "TC-EM-003": {
    "sheet": "Employee",
    "row": 5,
    "title": "ตรวจสอบแดชบอร์ดองค์กร (/dashboard) สลับกราฟ รีเฟรช และส่งออก CSV"
  },
  "TC-EM-004": {
    "sheet": "Employee",
    "row": 7,
    "title": "ตรวจสอบสถิติประจำเดือน แนวโน้มเปรียบเทียบ และ AI Insight บนหน้า /carbon/logs"
  },
  "TC-EM-005": {
    "sheet": "Employee",
    "row": 8,
    "title": "ตรวจสอบ Validation การบันทึกคาร์บอน (เว้นว่างข้อมูล / ปริมาณติดลบหรือ 0)"
  },
  "TC-EM-006": {
    "sheet": "Employee",
    "row": 9,
    "title": "บันทึกคาร์บอนประเภทไฟฟ้า (Scope 2) และตรวจสอบสูตรคำนวณแม่นยำ 4 ตำแหน่ง"
  },
  "TC-EM-007": {
    "sheet": "Employee",
    "row": 10,
    "title": "บันทึกคาร์บอนประเภทน้ำมันเชื้อเพลิง (Scope 1) และน้ำ/ขยะ (Scope 3)"
  },
  "TC-EM-008": {
    "sheet": "Employee",
    "row": 11,
    "title": "แก้ไขรายการคาร์บอน (เปลี่ยนปริมาณหรือเปลี่ยน Factor) แล้วตรวจการคำนวณใหม่"
  },
  "TC-EM-009": {
    "sheet": "Employee",
    "row": 12,
    "title": "ค้นหา กรองประเภทกิจกรรม กรองแหล่งข้อมูล (AI_OCR / MANUAL) และแบ่งหน้า Pagination"
  },
  "TC-EM-010": {
    "sheet": "Employee",
    "row": 13,
    "title": "เปิด Modal ดูรายละเอียดรายการคาร์บอน และส่งออก CSV / PDF (carbon_logs.jasper)"
  },
  "TC-EM-011": {
    "sheet": "Employee",
    "row": 14,
    "title": "ลบรายการคาร์บอนผ่าน Confirm Dialog และตรวจยอดรวมลดลงตรงจำนวนจริง"
  },
  "TC-EM-012": {
    "sheet": "Employee",
    "row": 16,
    "title": "อัปโหลดบิล สแกนด้วย AI OCR แปลงวันที่ พ.ศ. เป็น ค.ศ. และบันทึกสำเร็จ"
  },
  "TC-EM-013": {
    "sheet": "Employee",
    "row": 17,
    "title": "ตรวจสอบ Validation หน้า AI Scan กรณีไฟล์เกิน 10 MB และภาพไม่ใช่บิล (confidence < 25%)"
  },
  "TC-EM-014": {
    "sheet": "Employee",
    "row": 18,
    "title": "ทดสอบปุ่มยกเลิกการสแกน (cancelScan) และปุ่มเปิดกล้อง/Fallback (openCamera)"
  },
  "TC-EM-015": {
    "sheet": "Employee",
    "row": 20,
    "title": "Employee อัปโหลดไฟล์หลักฐานผูกข้อเกณฑ์และตรวจสอบการเชื่อมโยงไปยัง Org Admin & Assessor"
  },
  "TC-EM-016": {
    "sheet": "Employee",
    "row": 21,
    "title": "ตรวจสอบ Validation ขนาดไฟล์เกิน 10 MB และปุ่มค้นหา/กรอง/แก้ไข/ลบไฟล์หลักฐาน"
  },
  "TC-EM-017": {
    "sheet": "Employee",
    "row": 23,
    "title": "ติดตามสถานะคำขอรับรองในหน้า /requests แบบอ่านอย่างเดียว (Read-only)"
  },
  "TC-EM-018": {
    "sheet": "Employee",
    "row": 24,
    "title": "ทดสอบผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท Employee"
  },
  "TC-EM-019": {
    "sheet": "Employee",
    "row": 25,
    "title": "ตรวจสอบขอบเขตหน้าโปรไฟล์ (/org/profile) — แก้ไขได้เฉพาะข้อมูลส่วนตัว"
  },
  "TC-EM-020": {
    "sheet": "Employee",
    "row": 26,
    "title": "ตรวจสอบการแจ้งเตือน (/notifications) สลับแท็บยังไม่อ่าน และกดอ่านทั้งหมด"
  },
  "TC-EM-021": {
    "sheet": "Employee",
    "row": 27,
    "title": "ส่งตั๋วความช่วยเหลือในหน้า /support"
  },
  "TC-EM-022": {
    "sheet": "Employee",
    "row": 28,
    "title": "ออกจากระบบ (Logout) ของสิทธิ์ Employee"
  },
  "TC-EX-001": {
    "sheet": "Executive",
    "row": 3,
    "title": "เข้าสู่ระบบด้วยบัญชี Executive และตรวจสอบเมนูตามบทบาทจริง"
  },
  "TC-EX-002": {
    "sheet": "Executive",
    "row": 4,
    "title": "ตรวจสอบการป้องกันสิทธิ์ Backend API ของ Executive (ไม่สามารถแก้ไขข้อมูลปฏิบัติการได้)"
  },
  "TC-EX-003": {
    "sheet": "Executive",
    "row": 5,
    "title": "ตรวจสอบตัวเลข KPI ระดับผู้บริหารและการแปลงหน่วยคาร์บอน (kgCO2e → tCO2e)"
  },
  "TC-EX-004": {
    "sheet": "Executive",
    "row": 6,
    "title": "ตรวจสอบกราฟโดนัทสัดส่วนคาร์บอน Scope 1–3 และแนวโน้มรายเดือน"
  },
  "TC-EX-005": {
    "sheet": "Executive",
    "row": 8,
    "title": "ตรวจสอบสรุปคะแนนรวมและระดับเหรียญ Green Office ขององค์กร"
  },
  "TC-EX-006": {
    "sheet": "Executive",
    "row": 9,
    "title": "ตรวจสอบรายละเอียดความคืบหน้าและป้ายสถานะครบทั้ง 7 หมวด"
  },
  "TC-EX-007": {
    "sheet": "Executive",
    "row": 11,
    "title": "ตรวจสอบ Validation หน้าตั้งเป้าหมาย (เว้นว่างข้อมูล และค่านอกช่วง 1–100%)"
  },
  "TC-EX-008": {
    "sheet": "Executive",
    "row": 12,
    "title": "บันทึกเป้าหมายลดคาร์บอนหลักสำเร็จและตรวจการอัปเดตข้ามสิทธิ์"
  },
  "TC-EX-009": {
    "sheet": "Executive",
    "row": 14,
    "title": "เปิดดูและพิมพ์รายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id)"
  },
  "TC-EX-010": {
    "sheet": "Executive",
    "row": 15,
    "title": "ตรวจสอบหน้าการใช้งานโควต้า (/org-admin/quota-usage) ในมุมมองผู้บริหาร"
  },
  "TC-EX-011": {
    "sheet": "Executive",
    "row": 16,
    "title": "ทดสอบผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท Executive"
  },
  "TC-EX-012": {
    "sheet": "Executive",
    "row": 17,
    "title": "ตรวจสอบขอบเขตหน้าโปรไฟล์ (/org/profile) — แก้ไขได้เฉพาะชื่อ-นามสกุลส่วนตัว"
  },
  "TC-EX-013": {
    "sheet": "Executive",
    "row": 18,
    "title": "ตรวจสอบการแจ้งเตือน (/notifications) เมื่อมีผลประเมินหรือประกาศสำคัญ"
  },
  "TC-EX-014": {
    "sheet": "Executive",
    "row": 19,
    "title": "ส่งตั๋วความช่วยเหลือในหน้า /support"
  },
  "TC-EX-015": {
    "sheet": "Executive",
    "row": 20,
    "title": "ออกจากระบบ (Logout) ของสิทธิ์ Executive"
  },
  "TC-SA-046": {
    "sheet": "System Admin",
    "row": 56,
    "title": "ลบบัญชีผู้ตรวจประเมินผ่าน Confirm Dialog (/admin/assessors)"
  },
  "TC-SA-047": {
    "sheet": "System Admin",
    "row": 57,
    "title": "เปิดดูรายงานประจำปีขององค์กร (Annual Report Modal) (/admin/organizations)"
  },
  "TC-SA-048": {
    "sheet": "System Admin",
    "row": 58,
    "title": "นำเข้าผู้ใช้งานจำนวนมากด้วยไฟล์ CSV (Bulk Import) และดาวน์โหลดไฟล์ตัวอย่าง (/admin/users)"
  },
  "TC-SA-049": {
    "sheet": "System Admin",
    "row": 59,
    "title": "รีเซ็ตรหัสผ่านให้ผู้ใช้งานโดย System Admin (/admin/users)"
  },
  "TC-SA-050": {
    "sheet": "System Admin",
    "row": 60,
    "title": "ส่งออกข้อมูลเป็นไฟล์ CSV ในหน้าผู้ใช้งาน เกณฑ์ประเมิน และใบแจ้งหนี้ (/admin/users, /admin/criteria, /admin/invoices)"
  },
  "TC-SA-051": {
    "sheet": "System Admin",
    "row": 61,
    "title": "จัดการรายการฟีเจอร์ (Features CRUD) ในแท็บฟีเจอร์ (/admin/subscriptions)"
  },
  "TC-SA-052": {
    "sheet": "System Admin",
    "row": 62,
    "title": "กำหนดและบันทึกตารางสิทธิ์รายบทบาท (Role Permissions Matrix) (/admin/subscriptions)"
  },
  "TC-SA-053": {
    "sheet": "System Admin",
    "row": 63,
    "title": "อนุมัติ/ปฏิเสธคำขอ Academic Proposal ในแท็บ Approvals และลบประวัติแจ้งเตือน (/admin/notifications)"
  },
  "TC-SA-054": {
    "sheet": "System Admin",
    "row": 64,
    "title": "แก้ไขและบันทึกแม่แบบอีเมลแจ้งเตือนระบบ (Email Template) (/admin/settings)"
  },
  "TC-OA-043": {
    "sheet": "Org Admin",
    "row": 53,
    "title": "ใช้ AI วิเคราะห์แบบประเมินตนเอง คัดลอกผล และดาวน์โหลด AI Analysis PDF (/assessment)"
  },
  "TC-OA-044": {
    "sheet": "Org Admin",
    "row": 54,
    "title": "ส่งต่องานแก้ไขจากศูนย์แก้ไขข้อมูลให้พนักงาน (Send to User) (/org-admin/revision-center)"
  },
  "TC-OA-045": {
    "sheet": "Org Admin",
    "row": 55,
    "title": "ตรวจสอบการแจ้งเตือนอัปโหลดไฟล์ชื่อซ้ำและการสลับมุมมอง List / Grid (/green-office/evidence)"
  },
  "TC-OA-046": {
    "sheet": "Org Admin",
    "row": 56,
    "title": "ผูกและลบบัตรชำระเงินผ่าน Stripe และคัดลอกเลขบัญชีธนาคาร (/subscription/billing)"
  },
  "TC-OA-047": {
    "sheet": "Org Admin",
    "row": 57,
    "title": "สลับรอบบิลรายเดือน/รายปี และคัดลอกข้อมูลโอนเงินในหน้าแพ็กเกจ (/subscription)"
  },
  "TC-OA-048": {
    "sheet": "Org Admin",
    "row": 58,
    "title": "Org Admin นำเข้าพนักงานด้วย CSV (Bulk Import), รีเซ็ตรหัสผ่าน และส่งออก CSV (/admin/users)"
  },
  "TC-OA-049": {
    "sheet": "Org Admin",
    "row": 59,
    "title": "เปิด/ปิดคำถามที่พบบ่อย (FAQ Accordion) ในหน้าศูนย์ช่วยเหลือ (/support)"
  },
  "TC-AS-027": {
    "sheet": "Assessor",
    "row": 34,
    "title": "เปิด Modal ออก/อัปโหลดไฟล์ใบรับรองและบันทึกในหน้าประวัติการประเมิน (/assessor/history)"
  },
  "TC-AS-028": {
    "sheet": "Assessor",
    "row": 35,
    "title": "อัปโหลดเอกสารคุณวุฒิ/ใบอนุญาตใหม่และลบเอกสารคุณวุฒิในหน้าโปรไฟล์ (/assessor/profile)"
  },
  "TC-AS-029": {
    "sheet": "Assessor",
    "row": 36,
    "title": "ให้ผลผ่าน/ไม่ผ่านรายข้อ, กรอกคะแนน/ความเห็น, บันทึกฉบับร่าง และ Export PDF บน /requests/evaluate/:id"
  },
  "TC-AS-030": {
    "sheet": "Assessor",
    "row": 37,
    "title": "สลับมุมมอง List/Grid และปุ่มล้างตัวกรองทั้งหมดในรายการคำขอ (/assessor/assignments)"
  },
  "TC-EM-023": {
    "sheet": "Employee",
    "row": 30,
    "title": "ส่งออกรายงานสรุปแดชบอร์ดองค์กรเป็น PDF (exportPDF) (/dashboard)"
  },
  "TC-EM-024": {
    "sheet": "Employee",
    "row": 31,
    "title": "ลากวางไฟล์บิล (Drag & Drop), เปลี่ยนประเภทกิจกรรม และล้างค่าสแกนใหม่ (/ai-scan)"
  },
  "TC-EM-025": {
    "sheet": "Employee",
    "row": 32,
    "title": "ตรวจสอบแจ้งเตือนอัปโหลดไฟล์ชื่อซ้ำ, สลับมุมมอง List/Grid และเปิด Preview/ดาวน์โหลดหลักฐาน (/green-office/evidence)"
  },
  "TC-EX-016": {
    "sheet": "Executive",
    "row": 22,
    "title": "ตรวจสอบกล่อง AI Executive Summary และมาตรการแนะนำอัจฉริยะจาก AI (/executive/dashboard)"
  },
  "TC-EX-017": {
    "sheet": "Executive",
    "row": 23,
    "title": "ดาวน์โหลดรายงานผู้บริหาร/ใบรับรองเป็น PDF และปุ่มรีเฟรชข้อมูลบน /executive/dashboard"
  },
  "TC-EX-018": {
    "sheet": "Executive",
    "row": 24,
    "title": "ตรวจสอบรายการเป้าหมายที่ตั้งไว้ (Active Goals List), แถบความคืบหน้า % และป้ายสถานะ (/executive/goal-setting)"
  },
  "TC-PB-001": {
    "sheet": "Public",
    "row": 3,
    "title": "ตรวจสอบหน้าแรก Landing Page (/), สไลด์ Hero, เมนูนำทาง และปุ่ม CTA"
  },
  "TC-PB-002": {
    "sheet": "Public",
    "row": 4,
    "title": "ตรวจสอบการดึงข้อมูลแพ็กเกจจริงจากฐานข้อมูล (GET /subscriptions/plans) บนส่วนราคา (#Pricing)"
  },
  "TC-PB-003": {
    "sheet": "Public",
    "row": 5,
    "title": "ตรวจสอบหน้าเอกสารกฎหมายสาธารณะ (/privacy-policy และ /terms) โดยไม่ต้องล็อกอิน"
  }
};
