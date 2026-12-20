import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';
import { UploadFolder, buildUploadFormData } from './upload.service';

export interface CarbonLog {
  id?: string;
  date: string;
  type: string;
  amount: number;
  unit: string;
  emission: number;
  source: string;
  evidence_url?: string;
  org_unit_id?: number | null;
  emission_factor_id?: number | null;
}

@Injectable({ providedIn: 'root' })
export class CarbonService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private apiUrl = `${environment.apiUrl}/carbon-logs`;
  private geminiUrl = `${environment.apiUrl}/gemini/ocr`;
  private platformId = inject(PLATFORM_ID);

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders();
    if (isPlatformBrowser(this.platformId)) {
      try {
        const org = JSON.parse(localStorage.getItem('currentOrg') || '{}') as {
          id?: number | string;
        };
        if (org.id) {
          headers = headers.set('x-org-id', String(org.id));
        }
      } catch {
        // Safe fallback
      }
    }
    return headers;
  }

  // ดึงข้อมูลทั้งหมด
  getLogs(limit = 500): Observable<CarbonLog[]> {
    return this.http
      .get<any[]>(`${this.apiUrl}?limit=${limit}`, { headers: this.getHeaders() })
      .pipe(
      map((data) =>
        (Array.isArray(data) ? data : []).map((item) => ({
          id: String(item.id),
          date: `${item.year}-${String(item.month).padStart(2, '0')}-01`,
          type: item.activity_type,
          amount: item.usage_amount,
          unit:
            item.emission_factor?.unit ||
            (item.activity_type === 'Electricity'
              ? 'kWh'
              : item.activity_type === 'Water'
                ? 'm³'
                : ['Waste', 'Paper', 'LPG'].includes(item.activity_type)
                  ? 'kg'
                  : 'Litre'),
          emission: item.total_emission,
          source: item.data_source,
          evidence_url: item.evidence_url,
          org_unit_id: item.org_unit_id,
          emission_factor_id: item.emission_factor_id,
        })),
      ),
    );
  }

  // ยิง API จริง
  addLog(log: CarbonLog): Observable<CarbonLog> {
    const dDate = new Date(log.date);
    const payload = {
      activity_type: log.type,
      month: dDate.getMonth() + 1,
      year: dDate.getFullYear(),
      usage_amount: log.amount,
      total_emission: log.emission,
      data_source: log.source,
      evidence_url: log.evidence_url,
      org_unit_id: log.org_unit_id,
      emission_factor_id: log.emission_factor_id,
    };
    return this.http.post<CarbonLog>(this.apiUrl, payload, { headers: this.getHeaders() });
  }

  deleteLog(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, { headers: this.getHeaders() });
  }

  updateLog(
    id: string,
    payload: Partial<{
      activity_type: string;
      month: number;
      year: number;
      usage_amount: number;
      total_emission: number;
      emission_factor_id: number;
      evidence_url: string;
      data_source: string;
    }>,
  ): Observable<unknown> {
    return this.http.patch(`${this.apiUrl}/${id}`, payload, {
      headers: this.getHeaders(),
    });
  }

  // ยิงไปหา Gemini API ใน Backend
  scanBill(image: File): Observable<Partial<CarbonLog>> {
    const formData = new FormData();
    formData.append('file', image);
    return this.http.post<Partial<CarbonLog>>(this.geminiUrl, formData, {
      headers: this.getHeaders(),
    });
  }

  // อัปโหลดไฟล์ผ่าน backend (POST /uploads) — ส่ง folder/category เป็น form field และ
  // backend ตอบเป็นข้อมูล evidence_files ที่มี file_url (ไม่มี url) ดู docs/ch3/todo.md T-13
  uploadFile(
    file: File,
    folder: UploadFolder = 'evidence',
    category?: string,
  ): Observable<{ id: number; file_url: string }> {
    return this.http.post<{ id: number; file_url: string }>(
      `${environment.apiUrl}/uploads`,
      buildUploadFormData(file, folder, { category }),
      { headers: this.getHeaders() },
    );
  }
}
