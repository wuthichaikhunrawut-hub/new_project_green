# System Test Failure Log (Local v3 — 173/179 Passed)

| Role | TC ID | Title | Failure Reason |
| :--- | :--- | :--- | :--- |
| Assessor | `TC-AS-020` | เปิดรายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id) และดาวน์โหลดใบรับรอง PDF | Error: expect(received).toBeGreaterThan(expected) / Expected: > 20 / Received:   12 |
| Executive | `TC-EX-009` | เปิดดูและพิมพ์รายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id) | Error: expect(received).toBeGreaterThan(expected) / Expected: > 20 / Received:   12 |
| Org Admin | `TC-OA-013` | ทดสอบแบบประเมินหมวด 7 กรณีขอยกระดับ (UPGRADE) — แสดงเฉพาะข้อ 7.1 | Error: expect(received).toBeGreaterThan(expected) / Expected: > 0 / Received:   0 |
| Org Admin | `TC-OA-039` | ตรวจสอบการดาวน์โหลดและเปิดดูรายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id) | Error: expect(received).toBeGreaterThan(expected) / Expected: > 20 / Received:   12 |
| System Admin | `TC-SA-007` | อนุมัติ/ยืนยันบัญชีผู้ตรวจประเมินใหม่ (เชื่อมโยงสิทธิ์ Assessor) | Error: expect(received).toBeTruthy() / Received: undefined / /                     ^ |
| System Admin | `TC-SA-037` | ส่งการแจ้งเตือนประกาศ (Broadcast) ถึงกลุ่มเป้าหมายและตรวจประวัติการส่ง | Error: expect(received).toContain(expected) // indexOf / Expected value: 400 / Received array: [200, 201] |
