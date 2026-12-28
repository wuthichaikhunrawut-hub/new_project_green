# System Test Failure Log (Localhost — v2 Full Run)
- **Timestamp:** 2026-12-21T08:43:02.955Z
- **Total:** 179 | **Passed:** 146 | **Failed:** 33

## Summary by Role
| Role | Total | Passed | Failed |
| :--- | :---: | :---: | :---: |
| System Admin | 54 | 41 | 13 |
| Org Admin | 49 | 42 | 7 |
| Assessor | 30 | 24 | 6 |
| Employee | 25 | 22 | 3 |
| Executive | 18 | 14 | 4 |
| Public | 3 | 3 | 0 |

## Failed Cases Detail (33 cases)
| Role | TC ID | Title | Failure Reason |
| :--- | :--- | :--- | :--- |
| Assessor | `TC-AS-002` | ป้องกันการเข้าสู่ระบบก่อนได้รับการอนุมัติจาก System Admin | Error: expect(received).toContain(expected) // indexOf / Expected value: 400 / Received array: [200, 201] / /                        ^ |
| Assessor | `TC-AS-009` | ส่งคำขอกลับให้องค์กรแก้ไข (NEEDS_REVISION) — เชื่อมโยง Org Admin Revision Center | Error: expect(locator).toBeVisible() failed / Locator: locator('button:has-text("ส่งกลับ"), button:has-text("แก้ไข")').first() / Expected: visible / Timeout: 10000ms |
| Assessor | `TC-AS-012` | ตรวจสอบ Logic บล็อกการอนุมัติเมื่อยังกรอกคะแนนผู้ตรวจไม่ครบทุกข้อ (ApprovalEngine HTTP 400) | Error: expect(received).toContain(expected) // indexOf / Expected value: 405 / Received array: [400, 409] / /                        ^ |
| Assessor | `TC-AS-015` | ตรวจสอบการยืนยันรหัสผ่านผิดเมื่อกดอนุมัติผลการประเมิน | Error: expect(received).toContain(expected) // indexOf / Expected value: 405 / Received array: [400, 401, 403] / /                             ^ |
| Assessor | `TC-AS-017` | ตัดสินไม่ผ่านเกณฑ์ (REJECTED) พร้อมระบุเหตุผลประกอบ | Error: expect(locator).toBeVisible() failed / Locator: locator('button:has-text("ไม่ผ่าน"), button:has-text("ปฏิเสธ")').first() / Expected: visible / Timeout: 10000ms |
| Assessor | `TC-AS-026` | ออกจากระบบ (Logout) ของสิทธิ์ Assessor | TimeoutError: page.waitForURL: Timeout 10000ms exceeded. / =========================== logs =========================== / waiting for navigation until "load" / ============================================================ |
| Employee | `TC-EM-004` | ตรวจสอบสถิติประจำเดือน แนวโน้มเปรียบเทียบ และ AI Insight บนหน้า /carbon/logs | Error: expect(received).toBe(expected) // Object.is equality / Expected: 200 / Received: 403 / /                            ^ |
| Employee | `TC-EM-005` | ตรวจสอบ Validation การบันทึกคาร์บอน (เว้นว่างข้อมูล / ปริมาณติดลบหรือ 0) | Error: expect(received).toBe(expected) // Object.is equality / Expected: 400 / Received: 200 / /                             ^ |
| Employee | `TC-EM-022` | ออกจากระบบ (Logout) ของสิทธิ์ Employee | TimeoutError: page.waitForURL: Timeout 10000ms exceeded. / =========================== logs =========================== / waiting for navigation until "load" / ============================================================ |
| Executive | `TC-EX-008` | บันทึกเป้าหมายลดคาร์บอนหลักสำเร็จและตรวจการอัปเดตข้ามสิทธิ์ | Error: expect(received).toBe(expected) // Object.is equality / Expected: 200 / Received: 405 / /                          ^ |
| Executive | `TC-EX-009` | เปิดดูและพิมพ์รายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id) | Error: expect(received).toBeGreaterThan(expected) / Expected: > 20 / Received:   12 / /                                  ^ |
| Executive | `TC-EX-015` | ออกจากระบบ (Logout) ของสิทธิ์ Executive | TimeoutError: page.waitForURL: Timeout 10000ms exceeded. / =========================== logs =========================== / waiting for navigation until "load" / ============================================================ |
| Executive | `TC-EX-017` | ดาวน์โหลดรายงานผู้บริหาร/ใบรับรองเป็น PDF และปุ่มรีเฟรชข้อมูลบน /executive/dashboard | Error: expect(received).toBe(expected) // Object.is equality / Expected: 200 / Received: 503 / /                             ^ |
| Org Admin | `TC-OA-011` | ตรวจสอบการแจ้งเตือนป้องกันข้อมูลหายเมื่อเปลี่ยนหน้า (unsavedChangesGuard) | Error: expect(locator).toBeVisible() failed / Locator: locator('input[type="radio"], select, input[type="number"]').first() / Expected: visible / Timeout: 10000ms |
| Org Admin | `TC-OA-013` | ทดสอบแบบประเมินหมวด 7 กรณีขอยกระดับ (UPGRADE) — แสดงเฉพาะข้อ 7.1 | Error: expect(received).toBeGreaterThan(expected) / Expected: > 0 / Received:   0 / /                         ^ |
| Org Admin | `TC-OA-023` | แก้ไขตัวเลขคาร์บอนในศูนย์แก้ไขข้อมูล (ตรวจ Validation ค่าติดลบ + คำนวณใหม่) | Error: expect(received).toBe(expected) // Object.is equality / Expected: 400 / Received: 200 / /                          ^ |
| Org Admin | `TC-OA-039` | ตรวจสอบการดาวน์โหลดและเปิดดูรายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id) | Error: expect(received).toBeGreaterThan(expected) / Expected: > 20 / Received:   12 / /                                  ^ |
| Org Admin | `TC-OA-042` | ออกจากระบบ (Logout) ของ Org Admin และตรวจการป้องกันการกลับเข้าหน้าเดิม | TimeoutError: page.waitForURL: Timeout 10000ms exceeded. / =========================== logs =========================== / waiting for navigation until "load" / ============================================================ |
| Org Admin | `TC-OA-048` | Org Admin นำเข้าพนักงานด้วย CSV (Bulk Import), รีเซ็ตรหัสผ่าน และส่งออก CSV (/admin/users) | Error: expect(locator).toBeVisible() failed / Locator: locator('button:has-text("นำเข้า"), button:has-text("Import")').first() / Expected: visible / Timeout: 10000ms |
| Org Admin | `TC-OA-049` | เปิด/ปิดคำถามที่พบบ่อย (FAQ Accordion) ในหน้าศูนย์ช่วยเหลือ (/support) | Error: expect(locator).toBeVisible() failed / Locator: locator('.faq-item, .faq-question, button:has-text("?")').first() / Expected: visible / Timeout: 10000ms |
| System Admin | `TC-SA-007` | อนุมัติ/ยืนยันบัญชีผู้ตรวจประเมินใหม่ (เชื่อมโยงสิทธิ์ Assessor) | Error: expect(received).toContain(expected) // indexOf / Expected value: 400 / Received array: [200, 201] / /                        ^ |
| System Admin | `TC-SA-008` | ยกเลิกการยืนยัน ระงับ และเปิดใช้งานบัญชีผู้ตรวจประเมินกลับคืน | Error: expect(received).toContain(expected) // indexOf / Expected value: 400 / Received array: [200, 204] / /                        ^ |
| System Admin | `TC-SA-009` | มอบหมายงานตรวจประเมินให้ผู้ตรวจ (เชื่อมโยง Org Admin & Assessor) | Error: expect(received).toBe(expected) // Object.is equality / Expected: 200 / Received: 405 / /                          ^ |
| System Admin | `TC-SA-011` | ตรวจสอบการจ่ายค่าตอบแทนผู้ตรวจ (Payout) กรณีตรวจเสร็จแล้ว vs ยังไม่เสร็จ | Error: expect(received).toBe(expected) // Object.is equality / Expected: 200 / Received: 405 / /                          ^ |
| System Admin | `TC-SA-017` | ระงับและเปิดใช้งานองค์กร (เชื่อมโยงสิทธิ์ Org Admin & Employee) | Error: expect(received).toContain(expected) // indexOf / Expected value: 200 / Received array: [401, 403] / /                        ^ |
| System Admin | `TC-SA-022` | แก้ไขสิทธิ์/ข้อมูลผู้ใช้งาน และระงับ/เปิดใช้งานบัญชีผู้ใช้ | Error: expect(received).toBe(expected) // Object.is equality / Expected: 200 / Received: 405 / /                        ^ |
| System Admin | `TC-SA-030` | แก้ไขและลบค่าสัมประสิทธิ์ทดสอบ | Error: expect(received).toBe(expected) // Object.is equality / Expected: 200 / Received: 405 / /                          ^ |
| System Admin | `TC-SA-035` | แก้ไขราคา/โควต้าแพ็กเกจ และปิด/เปิดใช้งานแพ็กเกจ | Error: expect(received).toContain(expected) // indexOf / Expected value: 400 / Received array: [200, 201] / /                        ^ |
| System Admin | `TC-SA-037` | ส่งการแจ้งเตือนประกาศ (Broadcast) ถึงกลุ่มเป้าหมายและตรวจประวัติการส่ง | Error: expect(received).toContain(expected) // indexOf / Expected value: 500 / Received array: [200, 201] / /                        ^ |
| System Admin | `TC-SA-044` | ตรวจสอบปุ่มย่อ/ขยาย Sidebar และการแสดงผล Responsive | Error: expect(locator).toBeVisible() failed / Locator: locator('button[title*="ย่อ"], button[aria-label*="menu"], .sidebar-toggle').first() / Expected: visible / Timeout: 5000ms |
| System Admin | `TC-SA-045` | ออกจากระบบ (Logout) และตรวจการล้าง Session Token | TimeoutError: page.waitForURL: Timeout 10000ms exceeded. / =========================== logs =========================== / waiting for navigation until "load" / ============================================================ |
| System Admin | `TC-SA-049` | รีเซ็ตรหัสผ่านให้ผู้ใช้งานโดย System Admin (/admin/users) | Error: expect(locator).toBeVisible() failed / Locator:  locator('button[title*="รีเซ็ต"], button[aria-label*="รีเซ็ต"], button:has-text("รีเซ็ต")').first() / Expected: visible / Received: hidden |
| System Admin | `TC-SA-054` | แก้ไขและบันทึกแม่แบบอีเมลแจ้งเตือนระบบ (Email Template) (/admin/settings) | Error: expect(received).toMatch(expected) / Expected pattern: /อีเมล/Email/แม่แบบ/Template/i / Received string:  "GreenSync / ESG PLATFORM |
