import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { UploadService, buildUploadFormData } from './upload.service';
import { CarbonService } from './carbon.service';
import { environment } from '../../../environments/environment';

/** docs/ch3/todo.md T-13: backend อ่าน folder/assessmentDetailId/userId/carbonLogId/category ด้วย
 * @RestForm (form field เท่านั้น) — ทุกค่าต้องอยู่ใน multipart body และห้ามอยู่ใน query string */
describe('upload request shape (T-13)', () => {
  const file = new File(['%PDF-1.4'], 'evidence.pdf', { type: 'application/pdf' });

  describe('buildUploadFormData', () => {
    it('puts every metadata field in the multipart body', () => {
      const fd = buildUploadFormData(file, 'evidence', {
        assessmentDetailId: 42,
        userId: 7,
        carbonLogId: 9,
        category: 'หมวดที่ 3',
      });
      expect(fd.get('file')).toBeInstanceOf(File);
      expect(fd.get('folder')).toBe('evidence');
      expect(fd.get('assessmentDetailId')).toBe('42');
      expect(fd.get('userId')).toBe('7');
      expect(fd.get('carbonLogId')).toBe('9');
      expect(fd.get('category')).toBe('หมวดที่ 3');
    });

    it('omits metadata that was not given', () => {
      const fd = buildUploadFormData(file, 'certificates');
      expect(fd.get('folder')).toBe('certificates');
      expect(fd.has('assessmentDetailId')).toBe(false);
      expect(fd.has('userId')).toBe(false);
      expect(fd.has('carbonLogId')).toBe(false);
      expect(fd.has('category')).toBe(false);
    });
  });

  describe('services', () => {
    let http: HttpTestingController;

    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting()],
      });
      http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('UploadService sends assessmentDetailId as a form field, not a query param', () => {
      TestBed.inject(UploadService)
        .uploadFile(file, 'evidence', { assessmentDetailId: 42, userId: 7 })
        .subscribe();

      const req = http.expectOne(`${environment.apiUrl}/uploads`);
      expect(req.request.method).toBe('POST');
      expect(req.request.params.keys()).toEqual([]);
      const body = req.request.body as FormData;
      expect(body.get('folder')).toBe('evidence');
      expect(body.get('assessmentDetailId')).toBe('42');
      req.flush({ id: 1, file_url: 'evidence/1-evidence.pdf' });
    });

    it('CarbonService sends folder/category as form fields and exposes file_url', () => {
      let received: { id: number; file_url: string } | undefined;
      TestBed.inject(CarbonService)
        .uploadFile(file, 'evidence', 'หมวดที่ 3')
        .subscribe((res) => (received = res));

      const req = http.expectOne(`${environment.apiUrl}/uploads`);
      expect(req.request.urlWithParams).toBe(`${environment.apiUrl}/uploads`);
      const body = req.request.body as FormData;
      expect(body.get('folder')).toBe('evidence');
      expect(body.get('category')).toBe('หมวดที่ 3');
      req.flush({ id: 5, file_url: 'https://example.test/f.pdf' });
      expect(received?.file_url).toBe('https://example.test/f.pdf');
    });
  });
});
