import { ToastService } from '../../core/services/toast.service';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription, finalize, timeout } from 'rxjs';
import { GeminiService, BillScanResult } from '../../core/services/gemini.service';
import { CarbonService, CarbonLog } from '../../core/services/carbon.service';
import {
  EmissionFactorsService,
  EmissionFactor,
} from '../../core/services/emission-factors.service';
import { OrgBranchesService, OrgBranch } from '../../core/services/org-branches.service';
import { AuthService } from '../../core/services/auth.service';
@Component({
  selector: 'app-ai-scan',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-scan.html',
  styleUrl: './ai-scan.css',
})
export class AiScanComponent implements OnInit, OnDestroy {
  @ViewChild('cameraVideo') cameraVideoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('cameraInput') cameraInputRef?: ElementRef<HTMLInputElement>;
  private geminiService = inject(GeminiService);
  private carbonService = inject(CarbonService);

  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private factorsService = inject(EmissionFactorsService);
  private branchService = inject(OrgBranchesService);
  private authService = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  factors: EmissionFactor[] = [];
  branches: OrgBranch[] = [];
  selectedUnitId: number | null = null;
  lockedUnitId: number | null = null;

  get isBranchLocked(): boolean {
    return this.lockedUnitId !== null;
  }
  selectedFile: File | null = null;
  previewUrl: string | null = null;
  isDragging = false;
  isCameraOpen = false;
  cameraError: string | null = null;
  private cameraStream: MediaStream | null = null;
  private scanSub: Subscription | null = null;
  private scanTimer: ReturnType<typeof setInterval> | null = null;
  scanElapsedSec = 0;
  readonly scanTimeoutSec = 25;
  isProcessing = false;
  scanResult: BillScanResult | null = null;
  errorMessage: string | null = null;

  get isPdfFile(): boolean {
    return (
      this.selectedFile?.type === 'application/pdf' ||
      (this.selectedFile?.name || '').toLowerCase().endsWith('.pdf')
    );
  }

  // Form Model
  formData = {
    type: 'Electricity', // Default
    amount: null as number | null,
    unit: 'kWh', // Default
    date: '',
  };

  ngOnInit() {
    this.factorsService
      .getFactors()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.factors = data || [];
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Failed to load emission factors:', err);
        },
      });

    const orgId = this.authService.getOrganizationId();
    if (orgId) {
      const currentUser: any = this.authService.getUser();
      const roleKey = String(currentUser?.role || '').trim().toUpperCase().replace(/\s+/g, '_');
      const myUnitId = currentUser?.org_unit_id ?? currentUser?.orgUnitId ?? null;
      if ((roleKey === 'USER' || roleKey === 'EMPLOYEE') && myUnitId) {
        this.lockedUnitId = Number(myUnitId);
        this.selectedUnitId = this.lockedUnitId;
      }

      this.branchService
        .getBranches(orgId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (list) => {
            this.branches = list || [];
            this.cdr.markForCheck();
          },
          error: () => {
            /* optional */
          },
        });
    }
  }

  ngOnDestroy() {
    this.stopCamera();
    this.cancelScan(false);
  }

  async openCamera() {
    this.cameraError = null;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      // Fallback to native file input capture on unsupported browsers
      this.cameraInputRef?.nativeElement?.click();
      return;
    }

    this.isCameraOpen = true;
    this.cdr.markForCheck();

    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      setTimeout(() => {
        const video = this.cameraVideoRef?.nativeElement;
        if (video && this.cameraStream) {
          video.srcObject = this.cameraStream;
          video.play().catch(() => {});
        }
      }, 50);
    } catch (err: any) {
      this.stopCamera();
      this.toast.warning('ไม่สามารถเปิดกล้องโดยตรงได้ กำลังเปิดตัวเลือกไฟล์/กล้องแทน');
      this.cameraInputRef?.nativeElement?.click();
    }
  }

  capturePhoto() {
    const video = this.cameraVideoRef?.nativeElement;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `bill-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
        this.stopCamera();
        this.handleFile(file);
      },
      'image/jpeg',
      0.92,
    );
  }

  stopCamera() {
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach((t) => t.stop());
      this.cameraStream = null;
    }
    this.isCameraOpen = false;
    this.cdr.markForCheck();
  }

  onFileChange(event: any) {
    const file = event.target?.files?.[0];
    if (file) {
      this.handleFile(file);
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.handleFile(file);
    }
  }

  private handleFile(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      this.errorMessage = 'ขนาดไฟล์เกิน 10 MB กรุณาเลือกไฟล์ใหม่';
      this.cdr.markForCheck();
      return;
    }
    this.selectedFile = file;
    this.scanResult = null;
    this.errorMessage = null;
    const reader = new FileReader();
    reader.onload = () => {
      this.previewUrl = reader.result as string;
      this.cdr.markForCheck();
    };
    reader.readAsDataURL(file);
  }

  onTypeChange() {
    if (this.formData.type === 'Electricity') {
      this.formData.unit = 'kWh';
    } else if (this.formData.type === 'Water') {
      this.formData.unit = 'm³';
    } else if (this.formData.type === 'Diesel' || this.formData.type === 'Gasoline') {
      this.formData.unit = 'Litre';
    }
  }

  private mapActivityType(aiType: string): string {
    if (!aiType) return 'Electricity';
    const typeLower = aiType.toLowerCase();

    if (typeLower.includes('ไฟ')) {
      return 'Electricity';
    }
    if (
      typeLower.includes('น้ำประปา') ||
      typeLower.includes('ประปา') ||
      (typeLower.includes('น้ำ') && !typeLower.includes('น้ำมัน'))
    ) {
      return 'Water';
    }
    if (typeLower.includes('ดีเซล') || typeLower.includes('diesel')) {
      return 'Diesel';
    }
    if (
      typeLower.includes('เบนซิน') ||
      typeLower.includes('แก๊สโซฮอล์') ||
      typeLower.includes('gasoline') ||
      typeLower.includes('น้ำมัน') ||
      typeLower.includes('เชื้อเพลิง') ||
      typeLower.includes('fuel')
    ) {
      return 'Gasoline';
    }

    return 'Electricity';
  }

  private mapUnit(aiUnit: string, type: string): string {
    if (!aiUnit) {
      return type === 'Electricity' ? 'kWh' : type === 'Water' ? 'm³' : 'Litre';
    }
    const unitLower = aiUnit.toLowerCase();
    if (unitLower.includes('kwh') || unitLower.includes('กิโลวัตต์')) {
      return 'kWh';
    }
    if (unitLower.includes('ลิตร') || unitLower.includes('litre') || unitLower.includes('liter')) {
      return 'Litre';
    }
    if (
      unitLower.includes('หน่วย') ||
      unitLower.includes('ลบ.ม') ||
      unitLower.includes('ม3') ||
      unitLower.includes('m3') ||
      unitLower.includes('m³')
    ) {
      return 'm³';
    }
    return type === 'Electricity' ? 'kWh' : type === 'Water' ? 'm³' : 'Litre';
  }

  processAi() {
    if (!this.selectedFile || this.isProcessing) return;
    this.cancelScan(false);
    this.isProcessing = true;
    this.scanElapsedSec = 0;
    this.errorMessage = null;
    this.cdr.markForCheck();

    this.scanTimer = setInterval(() => {
      this.scanElapsedSec += 1;
      this.cdr.markForCheck();
    }, 1000);

    this.scanSub = this.geminiService
      .uploadBill(this.selectedFile)
      .pipe(
        timeout(this.scanTimeoutSec * 1000),
        finalize(() => {
          this.stopScanTimer();
          this.isProcessing = false;
          this.scanSub = null;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (result: BillScanResult) => {
          this.stopScanTimer();
          this.isProcessing = false;
          this.scanResult = result;

          if (result) {
            const isUnreadable =
              (result.confidence ?? 0) < 25 ||
              (!result.amount && (!result.type || result.type === 'ไม่ทราบ'));
            if (isUnreadable) {
              this.errorMessage =
                'ไม่พบข้อมูลบิลในภาพนี้ กรุณาถ่ายภาพบิลให้ชัดเจนขึ้น หรือกรอกข้อมูลด้วยตนเองด้านล่าง';
            }
            const mappedType = this.mapActivityType(result.type);
            this.formData.type = mappedType;
            this.formData.amount = result.amount || this.formData.amount;
            this.formData.unit = this.mapUnit(result.unit, mappedType);
            this.formData.date =
              result.date && result.date !== 'ไม่ทราบ' ? result.date : this.formData.date;
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('AI scan failed:', err);
          this.stopScanTimer();
          this.isProcessing = false;
          if (err?.name === 'TimeoutError') {
            this.errorMessage = `AI ใช้เวลานานเกินกำหนด (เกิน ${this.scanTimeoutSec} วินาที) กรุณาลองถ่ายภาพบิลให้ชัดเจนขึ้น หรือกรอกข้อมูลเองด้านล่าง`;
          } else {
            this.errorMessage = err?.error?.message || 'เกิดข้อผิดพลาดในการสแกน กรุณาลองใหม่อีกครั้ง';
          }
          this.cdr.detectChanges();
        },
      });
  }

  cancelScan(showMessage = true) {
    if (this.scanSub) {
      this.scanSub.unsubscribe();
      this.scanSub = null;
    }
    this.stopScanTimer();
    if (this.isProcessing) {
      this.isProcessing = false;
      if (showMessage) {
        this.errorMessage = 'ยกเลิกการสแกนแล้ว คุณสามารถลองสแกนใหม่หรือกรอกข้อมูลเองด้านล่างได้';
      }
      this.cdr.markForCheck();
    }
  }

  private stopScanTimer() {
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
  }

  parseThaiDate(dateStr: string): string {
    if (!dateStr) return new Date().toISOString().substring(0, 10);

    const cleanStr = dateStr.trim().toLowerCase();

    // 1. Try to check if it's already in YYYY-MM-DD format
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleanStr)) {
      return cleanStr;
    }

    // 2. Try to match slash formats like "MM/YY" or "MM/YYYY" or "MM-YYYY" or "MM/BE"
    const slashMatch = cleanStr.match(/^(\d{1,2})[\/\-](\d{2,4})$/);
    if (slashMatch) {
      let month = parseInt(slashMatch[1], 10);
      let year = parseInt(slashMatch[2], 10);

      if (year < 100) {
        if (year >= 50) {
          year = 2500 + year - 543;
        } else {
          year = 2000 + year;
        }
      } else if (year > 2400) {
        year = year - 543;
      }

      if (month >= 1 && month <= 12) {
        const mm = String(month).padStart(2, '0');
        return `${year}-${mm}-01`;
      }
    }

    // 3. Thai month mapping
    const thaiMonths = [
      { name: 'มกราคม', abbr: 'ม.ค.', value: 1 },
      { name: 'กุมภาพันธ์', abbr: 'ก.พ.', value: 2 },
      { name: 'มีนาคม', abbr: 'มี.ค.', value: 3 },
      { name: 'เมษายน', abbr: 'เม.ย.', value: 4 },
      { name: 'พฤษภาคม', abbr: 'พ.ค.', value: 5 },
      { name: 'มิถุนายน', abbr: 'มิ.ย.', value: 6 },
      { name: 'กรกฎาคม', abbr: 'ก.ค.', value: 7 },
      { name: 'สิงหาคม', abbr: 'ส.ค.', value: 8 },
      { name: 'กันยายน', abbr: 'ก.ย.', value: 9 },
      { name: 'ตุลาคม', abbr: 'ต.ค.', value: 10 },
      { name: 'พฤศจิกายน', abbr: 'พ.ย.', value: 11 },
      { name: 'ธันวาคม', abbr: 'ธ.ค.', value: 12 },
    ];

    let foundMonth = 0;
    for (const m of thaiMonths) {
      if (cleanStr.includes(m.name) || cleanStr.includes(m.abbr)) {
        foundMonth = m.value;
        break;
      }
    }

    if (foundMonth === 0) {
      const engMonths = [
        'january',
        'february',
        'march',
        'april',
        'may',
        'june',
        'july',
        'august',
        'september',
        'october',
        'november',
        'december',
      ];
      const engAbbrs = [
        'jan',
        'feb',
        'mar',
        'apr',
        'may',
        'jun',
        'jul',
        'aug',
        'sep',
        'oct',
        'nov',
        'dec',
      ];
      for (let i = 0; i < 12; i++) {
        if (cleanStr.includes(engMonths[i]) || cleanStr.includes(engAbbrs[i])) {
          foundMonth = i + 1;
          break;
        }
      }
    }

    if (foundMonth === 0) {
      foundMonth = new Date().getMonth() + 1;
    }

    let foundYear = new Date().getFullYear();
    const fourDigitMatch = cleanStr.match(/\b(25\d{2}|20\d{2})\b/);
    if (fourDigitMatch) {
      const yr = parseInt(fourDigitMatch[1], 10);
      if (yr >= 2500) {
        foundYear = yr - 543;
      } else {
        foundYear = yr;
      }
    } else {
      const twoDigitMatch = cleanStr.match(/\b(\d{2})\b$/);
      if (twoDigitMatch) {
        let yr = parseInt(twoDigitMatch[1], 10);
        if (yr >= 50) {
          foundYear = 2500 + yr - 543;
        } else {
          foundYear = 2000 + yr;
        }
      }
    }

    const mm = String(foundMonth).padStart(2, '0');
    return `${foundYear}-${mm}-01`;
  }

  isSaving = false;

  confirmSave() {
    this.isSaving = true;
    this.cdr.markForCheck();

    if (this.selectedFile) {
      this.carbonService.uploadFile(this.selectedFile, 'evidence', 'หมวดที่ 3').subscribe({
        next: (res) => this.saveToBackend(res.file_url),
        error: (err) => {
          console.warn('Evidence upload failed, continuing to save carbon log without file URL:', err);
          this.toast.warning('อัปโหลดไฟล์แนบไม่สำเร็จ (Storage ไม่พร้อมใช้งาน) — กำลังบันทึกข้อมูลคาร์บอนให้ต่อ...');
          this.saveToBackend(undefined);
        },
      });
    } else {
      this.saveToBackend();
    }
  }

  private saveToBackend(evidenceUrl?: string) {
    const formattedDate = this.parseThaiDate(this.formData.date);

    let factor = 0;
    let matchedFactor: EmissionFactor | undefined;
    const type = this.formData.type;
    if (type === 'Electricity') {
      matchedFactor = this.factors.find(
        (f) => f.name.includes('Electricity') || f.name.includes('ไฟฟ้า'),
      );
      factor = matchedFactor ? Number(matchedFactor.factor_value) : 0.4999;
    } else if (type === 'Water') {
      matchedFactor = this.factors.find(
        (f) => f.name.includes('Water') || f.name.includes('น้ำประปา'),
      );
      factor = matchedFactor ? Number(matchedFactor.factor_value) : 0.2642;
    } else if (type === 'Diesel') {
      matchedFactor = this.factors.find(
        (f) => f.name.includes('Diesel') || f.name.includes('ดีเซล'),
      );
      factor = matchedFactor ? Number(matchedFactor.factor_value) : 2.7446;
    } else if (type === 'Gasoline') {
      matchedFactor = this.factors.find(
        (f) => f.name.includes('Gasoline') || f.name.includes('เบนซิน'),
      );
      factor = matchedFactor ? Number(matchedFactor.factor_value) : 2.1887;
    }
    const calculatedEmission = Math.round((this.formData.amount || 0) * factor * 10000) / 10000;

    const log: CarbonLog = {
      date: formattedDate,
      type: this.formData.type,
      amount: this.formData.amount || 0,
      unit: this.formData.unit,
      emission: calculatedEmission,
      source: 'AI_OCR',
      evidence_url: evidenceUrl,
      org_unit_id: this.selectedUnitId ?? undefined,
      emission_factor_id: matchedFactor?.id ? Number(matchedFactor.id) : undefined,
    };

    this.carbonService.addLog(log).subscribe({
      next: () => {
        this.isSaving = false;
        this.toast.success('บันทึกข้อมูลเข้าสู่ระบบเรียบร้อย!');
        this.reset();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isSaving = false;
        this.toast.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        console.error(err);
        this.cdr.markForCheck();
      },
    });
  }

  reset() {
    this.cancelScan(false);
    this.selectedFile = null;
    this.previewUrl = null;
    this.scanResult = null;
    this.errorMessage = null;
    // Reset Form Data
    this.formData = {
      type: 'Electricity',
      amount: null,
      unit: 'kWh',
      date: '',
    };
    this.cdr.markForCheck();
  }
}
