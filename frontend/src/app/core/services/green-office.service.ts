import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Observable, catchError, map, throwError } from 'rxjs';
import { AssessmentCriteria as GreenCriteria } from '../models/assessment.model';
import { environment } from '../../../environments/environment';
import { UploadService } from './upload.service';

@Injectable({ providedIn: 'root' })
export class GreenOfficeService {
  private http = inject(HttpClient);
  private uploadService = inject(UploadService);

  private apiUrl = `${environment.apiUrl}/green-office`;
  private platformId = inject(PLATFORM_ID);

  private getHeaders(): { [header: string]: string } {
    const headers: { [header: string]: string } = {};
    if (isPlatformBrowser(this.platformId)) {
      try {
        const raw = localStorage.getItem('currentOrg');
        if (raw && raw !== 'undefined' && raw !== 'null') {
          const org = JSON.parse(raw);
          if (org?.id) {
            headers['x-org-id'] = String(org.id);
          }
        }
      } catch {
        // Safe fallback when currentOrg in localStorage is malformed
      }
    }
    return headers;
  }

  // ดึงเกณฑ์ทั้งหมด
  getCriteriaList(): Observable<GreenCriteria[]> {
    return this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() }).pipe(
      // Transform backend data to frontend format
      map((criteria: any[]) =>
        (Array.isArray(criteria) ? criteria : []).map((item: any) => ({
          id: item.id,
          category_number: item.category_number ?? item.category,
          criteria_code: item.criteria_code ?? item.code,
          criteria_name: item.criteria_name ?? item.name,
          max_score: item.max_score ?? item.maxScore,
          current_score: item.current_score ?? item.currentScore ?? 0,
          status: (item.current_score ?? item.currentScore ?? 0) > 0 ? ('Completed' as const) : ('Pending' as const),
        })),
      ),
      // If backend is not available, we throw error so caller can handle
      catchError((err) => throwError(() => err)),
    );
  }

  // อัปเดตคะแนนประเมินตนเอง
  updateScore(criteriaId: number, score: number): Observable<boolean> {
    return this.http
      .put<any>(`${this.apiUrl}/${criteriaId}/score`, { score }, { headers: this.getHeaders() })
      .pipe(
        map((res) => res?.success === true),
        catchError((err) => throwError(() => err)),
      );
  }

  // อัปโหลดไฟล์หลักฐาน
  uploadEvidence(file: File): Observable<string> {
    return this.uploadService.uploadFile(file, 'evidence').pipe(
      map((res) => {
        const url = res?.file_url || res?.url;
        if (!url) {
          throw new Error('อัปโหลดไฟล์ไม่สำเร็จ: ไม่ได้รับ URL ไฟล์จากเซิร์ฟเวอร์');
        }
        return url;
      }),
      catchError((err) => throwError(() => err)),
    );
  }
}
