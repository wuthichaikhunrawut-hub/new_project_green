import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError } from 'rxjs';
import { environment } from '../../../environments/environment';

/** โฟลเดอร์ที่ backend ยอมรับ (`UploadsService.ALLOWED_FOLDERS`) */
export type UploadFolder = 'evidence' | 'certificates' | 'avatars' | 'reports' | 'general';

export interface UploadMetadata {
  assessmentDetailId?: number;
  userId?: number;
  carbonLogId?: number;
  category?: string;
}

/**
 * สร้าง multipart body สำหรับ `POST /uploads` — backend อ่านทุกค่าด้วย `@RestForm`
 * (`UploadsResource.uploadFile`) ซึ่งอ่านเฉพาะ form field ไม่อ่าน query string
 * เดิมส่งเป็น query parameter ทำให้ไฟล์หลักฐานไม่ผูกกับเกณฑ์ (docs/ch3/todo.md T-13)
 */
export function buildUploadFormData(
  file: File,
  folder: UploadFolder,
  metadata?: UploadMetadata,
): FormData {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);
  if (metadata?.assessmentDetailId != null)
    formData.append('assessmentDetailId', String(metadata.assessmentDetailId));
  if (metadata?.userId != null) formData.append('userId', String(metadata.userId));
  if (metadata?.carbonLogId != null) formData.append('carbonLogId', String(metadata.carbonLogId));
  if (metadata?.category) formData.append('category', metadata.category);
  return formData;
}

@Injectable({
  providedIn: 'root',
})
export class UploadService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/uploads`;

  uploadFile(
    file: File,
    folder: UploadFolder = 'evidence',
    metadata?: UploadMetadata,
  ): Observable<any> {
    return this.http.post<any>(this.apiUrl, buildUploadFormData(file, folder, metadata)).pipe(
      catchError((err) => {
        console.error('❌ Upload service error:', err);
        throw err;
      }),
    );
  }

  getFiles(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl).pipe(
      catchError((err) => {
        console.error('❌ Get files service error:', err);
        throw err;
      }),
    );
  }

  updateFile(id: number, payload: { category?: string; file_name?: string }): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}`, payload).pipe(
      catchError((err) => {
        console.error('❌ Update file service error:', err);
        throw err;
      }),
    );
  }

  updateFileCategory(id: number, category: string): Observable<any> {
    return this.updateFile(id, { category });
  }

  deleteFile(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`).pipe(
      catchError((err) => {
        console.error('❌ Delete service error:', err);
        throw err;
      }),
    );
  }
}
