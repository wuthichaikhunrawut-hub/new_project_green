import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { UserSubscriptionsService } from '../../core/services/user-subscriptions.service';
import { SettingsService } from '../../core/services/settings.service';
import { OrgService } from '../../core/services/org.service';
import { UsersService } from '../../core/services/users.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { UploadService } from '../../core/services/upload.service';
import { ConfirmDialogComponent } from '../../shared/components/ui/confirm-dialog';
import { escapeHtml } from '../../shared/security/html-escape';
import QRCode from 'qrcode';

@Component({
  selector: 'app-subscription',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule, ConfirmDialogComponent],
  templateUrl: './subscription.html',
  styleUrl: './subscription.css',
})
export class SubscriptionComponent implements OnInit {
  private userSubService = inject(UserSubscriptionsService);
  private settingsService = inject(SettingsService);
  private orgService = inject(OrgService);
  private usersService = inject(UsersService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private uploadService = inject(UploadService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  activeTab: 'plans' | 'quotas' | 'billing' = 'plans';
  billingCycle: 'monthly' | 'yearly' = 'monthly';

  currentPlan: any = null;
  currentSubscription: any = null;
  selectedPlanForInvoice: any = null;
  selectedPlanId: number | null = null;
  plans: any[] = [];
  paidPlans: any[] = [];
  quotas: any[] = [];
  orgUsersCount = 0;
  permissionSettings: Record<string, string> = {};
  payments: any[] = [];
  isLoading = true;

  // Invoice & Bank Transfer / QR PromptPay state
  invoiceOrgName = '';
  invoiceTaxId = '';
  invoiceNotes = '';
  isGeneratingInvoice = false;
  createdInvoiceNo = '';
  copiedBank = false;
  pendingFreePlan: any = null;
  isSubscribingFree = false;
  showCancelSubConfirm = false;
  isCancellingSub = false;
  uploadingSlipInvoiceId: number | null = null;
  cancellingInvoiceId: number | null = null;
  private lastQrPayload = '';
  private cachedQrDataUrl = '';

  private getBillingSetting(dotKey: string, underscoreKey: string): string {
    return String(
      this.permissionSettings?.[dotKey] || this.permissionSettings?.[underscoreKey] || '',
    ).trim();
  }

  get bankAccountName(): string {
    return (
      this.getBillingSetting('billing.bank_account_name', 'billing_bank_account_name') ||
      'ยังไม่ได้ตั้งค่าชื่อบัญชี'
    );
  }
  get bankName(): string {
    return (
      this.getBillingSetting('billing.bank_name', 'billing_bank_name') ||
      'ยังไม่ได้ตั้งค่าธนาคารในระบบ'
    );
  }
  get bankAccountNo(): string {
    return this.getBillingSetting('billing.bank_account_no', 'billing_bank_account_no');
  }
  get promptPayId(): string {
    return this.getBillingSetting('billing.promptpay_id', 'billing_promptpay_id');
  }

  ngOnInit() {
    this.loadData();
    this.userSubService.quotaUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshQuotas();
      });
  }

  refreshQuotas() {
    this.userSubService
      .getMyQuotas()
      .pipe(catchError(() => of(null)))
      .subscribe((quotas) => {
        if (Array.isArray(quotas)) {
          this.quotas = quotas;
          this.cdr.markForCheck();
        }
      });
  }

  loadData() {
    this.isLoading = true;
    this.cdr.detectChanges();

    const orgId = this.authService.getOrganizationId();

    forkJoin({
      plans: this.userSubService.getPlans().pipe(catchError(() => of([]))),
      settings: this.settingsService.getSettings().pipe(catchError(() => of({}))),
      subscription: this.userSubService.getMySubscription().pipe(catchError(() => of(null))),
      quotas: this.userSubService.getMyQuotas().pipe(catchError(() => of([]))),
      payments: this.userSubService.getMyPayments().pipe(catchError(() => of([]))),
      invoices: this.userSubService.getMyInvoices().pipe(catchError(() => of([]))),
      org: orgId ? this.orgService.getOrganization(orgId).pipe(catchError(() => of(null))) : of(null),
      users: this.usersService.getUsers().pipe(catchError(() => of([]))),
    }).subscribe({
      next: (data) => {
        this.plans = (Array.isArray(data.plans) ? data.plans : []).sort(
          (a: any, b: any) => Number(a.price_per_month || 0) - Number(b.price_per_month || 0),
        );
        this.paidPlans = this.plans.filter((p) => Number(p?.price_per_month || 0) > 0);
        this.permissionSettings = (data.settings as Record<string, string>) || {};
        this.quotas = Array.isArray(data.quotas) ? data.quotas : [];
        const mappedInvoices = (Array.isArray(data.invoices) ? data.invoices : []).map(
          (inv: any) => ({
            id: inv.id ?? inv.invoice_id,
            created_at: inv.created_at ?? inv.createdAt,
            invoice_no: inv.reference_number ?? inv.referenceNumber ?? `INV-${inv.id}`,
            amount: Number(inv.amount || 0),
            payment_status: inv.status || 'PENDING',
            slip_url: inv.slip_url ?? null,
          }),
        );
        this.payments =
          mappedInvoices.length > 0
            ? mappedInvoices
            : Array.isArray(data.payments)
              ? data.payments
              : [];
        this.orgUsersCount = Array.isArray(data.users) ? data.users.length : 0;

        this.currentSubscription = data.subscription || null;
        if (data.subscription && (data.subscription as any).plan) {
          this.currentPlan = (data.subscription as any).plan;
        }
        const preferredPlan =
          (this.selectedPlanId ? this.paidPlans.find((p) => p.id === this.selectedPlanId) : null) ||
          this.paidPlans.find((p) => p.id !== this.currentPlan?.id) ||
          this.paidPlans[0] ||
          this.currentPlan ||
          this.plans[0] ||
          null;
        this.selectedPlanForInvoice = preferredPlan;
        this.selectedPlanId = preferredPlan?.id ?? null;
        if (data.org) {
          this.invoiceOrgName = this.invoiceOrgName || (data.org as any).name || '';
          this.invoiceTaxId = this.invoiceTaxId || (data.org as any).tax_id || '';
        }

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Subscription load error:', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  setTab(tab: 'plans' | 'quotas' | 'billing') {
    this.activeTab = tab;
    this.cdr.detectChanges();
  }

  setBillingCycle(cycle: 'monthly' | 'yearly') {
    this.billingCycle = cycle;
    this.cdr.detectChanges();
  }

  onSelectedPlanChange(planId: number | null) {
    this.selectedPlanId = planId;
    this.selectedPlanForInvoice =
      this.paidPlans.find((p) => Number(p.id) === Number(planId)) || this.paidPlans[0] || null;
    this.createdInvoiceNo = '';
    this.cdr.markForCheck();
  }

  selectPlan(plan: any) {
    if (this.currentPlan?.id === plan.id) return;
    if (Number(plan?.price_per_month || 0) <= 0) {
      this.pendingFreePlan = plan;
      this.cdr.markForCheck();
      return;
    }
    this.selectedPlanForInvoice = plan;
    this.selectedPlanId = plan?.id ?? null;
    this.createdInvoiceNo = '';
    this.activeTab = 'billing';
    this.cdr.markForCheck();
  }

  get freePlanConfirmMessage(): string {
    if (!this.pendingFreePlan) return '';
    return `ยืนยันการเปลี่ยนเป็นแพ็กเกจ ${this.pendingFreePlan.plan_name} (ฟรีไม่มีค่าใช้จ่าย) สิทธิ์การใช้งานสูงสุด ${this.pendingFreePlan.max_users || 5} ผู้ใช้งาน หรือไม่?`;
  }

  confirmSubscribeFreePlan() {
    if (!this.pendingFreePlan?.id || this.isSubscribingFree) return;
    const plan = this.pendingFreePlan;
    this.isSubscribingFree = true;
    this.pendingFreePlan = null;
    this.cdr.detectChanges();

    this.userSubService.subscribeToPlan(plan.id).subscribe({
      next: () => {
        this.isSubscribingFree = false;
        this.toast.success(`เปลี่ยนเป็นแพ็กเกจ ${plan.plan_name} เรียบร้อยแล้ว`);
        this.loadData();
      },
      error: (err) => {
        this.isSubscribingFree = false;
        this.toast.error(err?.error?.message || 'ไม่สามารถเปลี่ยนแพ็กเกจได้ กรุณาลองใหม่อีกครั้ง');
        this.cdr.detectChanges();
      },
    });
  }

  cancelSubscribeFreePlan() {
    this.pendingFreePlan = null;
    this.cdr.markForCheck();
  }

  get canCancelPaidPlan(): boolean {
    return (
      Number(this.currentPlan?.price_per_month || 0) > 0 &&
      this.currentSubscription?.auto_renew !== false
    );
  }

  get isAutoRenewCancelled(): boolean {
    return (
      Number(this.currentPlan?.price_per_month || 0) > 0 &&
      this.currentSubscription?.auto_renew === false
    );
  }

  get cancelSubConfirmMessage(): string {
    const endLabel = this.currentSubscription?.end_date
      ? this.formatThaiDate(this.currentSubscription.end_date)
      : 'สิ้นสุดรอบบิลปัจจุบัน';
    return `คุณต้องการยกเลิกการต่ออายุแพ็กเกจ ${this.currentPlan?.plan_name || ''} ใช่หรือไม่? องค์กรจะยังสามารถใช้งานสิทธิ์ทั้งหมดได้จนถึงวันที่ ${endLabel} และระบบจะไม่ต่ออายุในรอบถัดไป`;
  }

  confirmCancelSubscription() {
    if (this.isCancellingSub) return;
    this.isCancellingSub = true;
    this.showCancelSubConfirm = false;
    this.cdr.markForCheck();

    this.userSubService
      .cancelSubscription()
      .pipe(
        finalize(() => {
          this.isCancellingSub = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {
          this.toast.success(
            res?.message || 'ยกเลิกการต่ออายุแพ็กเกจเรียบร้อยแล้ว ยังสามารถใช้งานได้จนครบกำหนด',
          );
          this.loadData();
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'ไม่สามารถยกเลิกแพ็กเกจได้ กรุณาลองใหม่อีกครั้ง');
        },
      });
  }

  isResumingSub = false;

  resumeSubscription() {
    if (this.isResumingSub) return;
    this.isResumingSub = true;
    this.cdr.markForCheck();

    this.userSubService
      .resumeSubscription()
      .pipe(
        finalize(() => {
          this.isResumingSub = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {
          this.toast.success(res?.message || 'เปิดการต่ออายุอัตโนมัติเรียบร้อยแล้ว');
          this.loadData();
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'ไม่สามารถเปิดการต่ออายุได้ กรุณาลองใหม่อีกครั้ง');
        },
      });
  }

  get invoiceSubtotal(): number {
    const monthly = Number(this.selectedPlanForInvoice?.price_per_month || 0);
    if (monthly <= 0) return 0;
    const raw = this.billingCycle === 'yearly' ? monthly * 12 * 0.8 : monthly;
    return Math.round(raw * 100) / 100;
  }

  get invoiceVat(): number {
    return Math.round(this.invoiceSubtotal * 0.07 * 100) / 100;
  }

  get invoiceGrandTotal(): number {
    return Math.round((this.invoiceSubtotal + this.invoiceVat) * 100) / 100;
  }

  get invoiceWht3(): number {
    return Math.round(this.invoiceSubtotal * 0.03 * 100) / 100;
  }

  get invoiceNetAfterWht(): number {
    return Math.round((this.invoiceGrandTotal - this.invoiceWht3) * 100) / 100;
  }

  get activePendingInvoice(): any | null {
    return (
      this.payments.find((p) => String(p?.payment_status || '').toUpperCase() === 'PENDING') || null
    );
  }

  get promptPayQrUrl(): string {
    const id = this.promptPayId;
    if (!id) return '';
    const amount = this.activePendingInvoice
      ? Number(this.activePendingInvoice.amount || 0)
      : this.invoiceGrandTotal;
    const payload = this.buildPromptPayPayload(id, amount);
    if (payload !== this.lastQrPayload && typeof window !== 'undefined') {
      this.lastQrPayload = payload;
      QRCode.toDataURL(payload, { width: 180, margin: 1 })
        .then((url) => {
          if (this.lastQrPayload === payload) {
            this.cachedQrDataUrl = url;
            this.cdr.markForCheck();
          }
        })
        .catch(() => {
          this.cachedQrDataUrl = '';
        });
    }
    return this.cachedQrDataUrl;
  }

  /** Standard EMVCo Thai PromptPay QR payload with CRC16-CCITT (BOT specification) */
  private buildPromptPayPayload(target: string, amount?: number): string {
    const clean = String(target ?? '').replace(/[^0-9]/g, '');
    const tlv = (id: string, val: string) =>
      `${id}${String(val.length).padStart(2, '0')}${val}`;

    let formattedTarget = clean;
    let targetTag = '02'; // 02 = Tax ID / National ID (13 digits)
    if (clean.length === 10 && clean.startsWith('0')) {
      targetTag = '01'; // 01 = Mobile number
      formattedTarget = '0066' + clean.slice(1);
    }

    const merchantAccount =
      tlv('00', 'A000000677010111') + tlv(targetTag, formattedTarget);

    const parts = [
      tlv('00', '01'),
      tlv('01', amount && amount > 0 ? '12' : '11'),
      tlv('29', merchantAccount),
      tlv('53', '764'), // THB
      tlv('58', 'TH'),
    ];
    if (amount && amount > 0) {
      parts.push(tlv('54', amount.toFixed(2)));
    }
    const body = parts.join('') + '6304';
    return body + this.crc16Ccitt(body);
  }

  private crc16Ccitt(data: string): string {
    let crc = 0xffff;
    for (let i = 0; i < data.length; i++) {
      crc ^= data.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  getQuotaPercent(q: any): number {
    const limit = Number(q?.limit || 0);
    const used = Number(q?.used || 0);
    if (limit <= 0) return 0;
    return Math.min(100, Math.round((used / limit) * 100));
  }

  get remainingUsers(): number {
    return Math.max(0, Number(this.currentPlan?.max_users || 0) - this.orgUsersCount);
  }

  getResourcePercent(used: number, max?: number): number {
    if (!max || max <= 0) return 0;
    return Math.min(100, Math.round((used / max) * 100));
  }

  getFeatureIcon(code?: string): string {
    switch ((code || '').toUpperCase()) {
      case 'AI_ASSISTANCE':
        return 'fa-robot';
      case 'AI_SCAN':
        return 'fa-wand-magic-sparkles';
      case 'CARBON_TRACKING':
        return 'fa-bolt';
      case 'GREEN_ASSESSMENT':
        return 'fa-clipboard-check';
      case 'EXEC_REPORT':
        return 'fa-chart-line';
      case 'PRIORITY_SUPPORT':
        return 'fa-headset';
      default:
        return 'fa-circle-check';
    }
  }

  getPlanFeatureQuota(planId: number, featCode: string): string {
    if (!featCode) return '';
    const key = `quota.plan:${planId}.feat:${featCode.toLowerCase()}`;
    const val = this.permissionSettings[key];
    if (val && val !== '0') {
      return `(${val} ครั้ง/เดือน)`;
    }
    return '';
  }

  formatThaiDate(dateStr?: string): string {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  generateInvoice() {
    if (!this.invoiceOrgName.trim()) {
      this.toast.warning('กรุณาระบุชื่อองค์กรสำหรับออกใบแจ้งหนี้');
      return;
    }
    if (!this.selectedPlanForInvoice?.id || this.invoiceGrandTotal <= 0) {
      this.toast.warning('กรุณาเลือกแพ็กเกจที่มีค่าใช้จ่ายก่อนออกใบแจ้งหนี้');
      return;
    }
    this.isGeneratingInvoice = true;
    this.cdr.markForCheck();

    const cycleLabel = this.billingCycle === 'yearly' ? 'รายปี (ส่วนลด 20%)' : 'รายเดือน';
    const notes = `ออกใบแจ้งหนี้สำหรับ ${this.invoiceOrgName.trim()}${this.invoiceTaxId ? ' (เลขผู้เสียภาษี: ' + this.invoiceTaxId.trim() + ')' : ''} | รอบบิล: ${cycleLabel} | รวม VAT 7%`;

    this.userSubService
      .createMyInvoice({
        planId: this.selectedPlanForInvoice.id,
        billingCycle: this.billingCycle,
        notes,
      })
      .pipe(
        finalize(() => {
          this.isGeneratingInvoice = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (inv) => {
          this.createdInvoiceNo =
            inv?.reference_number || inv?.referenceNumber || `INV-${inv?.id || ''}`;
          this.payments = [
            {
              id: inv?.id ?? inv?.invoice_id ?? Date.now(),
              created_at: inv?.created_at ?? inv?.createdAt ?? new Date().toISOString(),
              invoice_no: this.createdInvoiceNo,
              amount: Number(inv?.amount ?? this.invoiceGrandTotal),
              payment_status: inv?.status || 'PENDING',
            },
            ...this.payments,
          ];
          this.toast.success(
            `ออกใบแจ้งหนี้เลขที่ ${this.createdInvoiceNo} และส่งเข้าระบบตรวจสอบเรียบร้อยแล้ว`,
          );
          this.loadData();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'ไม่สามารถออกใบแจ้งหนี้ได้ กรุณาลองใหม่อีกครั้ง');
          this.cdr.markForCheck();
        },
      });
  }

  onSlipFileSelected(event: Event, invoiceId: number) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !invoiceId) return;
    if (file.size > 5 * 1024 * 1024) {
      this.toast.warning('ขนาดไฟล์สลิปต้องไม่เกิน 5 MB');
      return;
    }

    this.uploadingSlipInvoiceId = invoiceId;
    this.cdr.markForCheck();

    this.uploadService.uploadFile(file, 'general').subscribe({
      next: (res) => {
        const slipUrl = res?.file_url || res?.url;
        if (!slipUrl) {
          this.uploadingSlipInvoiceId = null;
          this.toast.error('อัปโหลดสลิปไม่สำเร็จ');
          this.cdr.markForCheck();
          return;
        }
        this.userSubService
          .attachInvoiceSlip(invoiceId, slipUrl)
          .pipe(
            finalize(() => {
              this.uploadingSlipInvoiceId = null;
              this.cdr.markForCheck();
            }),
          )
          .subscribe({
            next: () => {
              this.toast.success('แนบสลิปการโอนเงินเรียบร้อยแล้ว รอผู้ดูแลระบบตรวจสอบ');
              this.loadData();
            },
            error: (err) => {
              this.toast.error(err?.error?.message || 'ไม่สามารถบันทึกสลิปได้');
            },
          });
      },
      error: (err) => {
        this.uploadingSlipInvoiceId = null;
        this.toast.error(err?.error?.message || 'อัปโหลดไฟล์สลิปไม่สำเร็จ');
        this.cdr.markForCheck();
      },
    });
  }

  cancelPendingInvoice(invoiceId: number) {
    if (!invoiceId || this.cancellingInvoiceId) return;
    this.cancellingInvoiceId = invoiceId;
    this.cdr.markForCheck();

    this.userSubService
      .cancelMyInvoice(invoiceId)
      .pipe(
        finalize(() => {
          this.cancellingInvoiceId = null;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.toast.success('ยกเลิกใบแจ้งหนี้เรียบร้อยแล้ว');
          this.loadData();
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'ไม่สามารถยกเลิกใบแจ้งหนี้ได้');
        },
      });
  }

  copyText(value: string, label: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value);
    }
    this.copiedBank = true;
    this.toast.success(`คัดลอก${label}เรียบร้อยแล้ว`);
    this.cdr.detectChanges();
    setTimeout(() => {
      this.copiedBank = false;
      this.cdr.detectChanges();
    }, 1800);
  }

  private toThaiBahtText(amount: number): string {
    const digits = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
    const positions = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];
    const readInt = (numStr: string): string => {
      if (numStr === '0' || /^0+$/.test(numStr)) return 'ศูนย์';
      let result = '';
      const len = numStr.length;
      for (let i = 0; i < len; i++) {
        const d = Number(numStr[i]);
        const pos = (len - i - 1) % 6;
        if (d !== 0) {
          if (pos === 0 && d === 1 && len > 1 && numStr[i - 1] !== '0') {
            result += 'เอ็ด';
          } else if (pos === 1 && d === 2) {
            result += 'ยี่';
          } else if (pos === 1 && d === 1) {
            result += '';
          } else {
            result += digits[d];
          }
          result += positions[pos];
        }
        if (pos === 0 && len - i - 1 > 0) {
          result += 'ล้าน';
        }
      }
      return result;
    };

    const fixed = (Math.round(amount * 100) / 100).toFixed(2);
    const [bahtPart, satangPart] = fixed.split('.');
    const bahtText = `${readInt(bahtPart)}บาท`;
    if (satangPart === '00') return `${bahtText}ถ้วน`;
    return `${bahtText}${readInt(String(Number(satangPart)))}สตางค์`;
  }

  printInvoice() {
    if (typeof window === 'undefined') return;

    const invoiceNo = escapeHtml(
      this.createdInvoiceNo || `INV-${new Date().getFullYear() + 543}-DRAFT`,
    );
    const today = new Date();
    const dueDate = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const fmt = (d: Date) =>
      d.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
    const planName = escapeHtml(this.selectedPlanForInvoice?.plan_name || 'แพ็กเกจ GreenSync');
    const unitLabel = this.billingCycle === 'yearly' ? 'ปี' : 'เดือน';
    const cycleLabel = this.billingCycle === 'yearly' ? 'รายปี (ส่วนลด 20%)' : 'รายเดือน';
    const orgName = escapeHtml(this.invoiceOrgName || '-');
    const taxId = escapeHtml(this.invoiceTaxId || '-');
    const num = (v: number) =>
      v.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const bahtText = this.toThaiBahtText(this.invoiceGrandTotal);
    const qrUrl = this.promptPayQrUrl;

    const safeBankAccountName = escapeHtml(this.bankAccountName);
    const safeBankName = escapeHtml(this.bankName);
    const safeBankAccountNo = escapeHtml(this.bankAccountNo);
    const safePromptPayId = escapeHtml(this.promptPayId);
    const safeQrUrl =
      typeof qrUrl === 'string' && qrUrl.startsWith('data:image/png;base64,') ? qrUrl : '';

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>ใบแจ้งหนี้ ${invoiceNo} - GreenSync</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 10mm 13mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'IBM Plex Sans Thai', sans-serif;
      color: #111827;
      margin: 0;
      padding: 12px;
      background: #fff;
      font-size: 12px;
      line-height: 1.45;
    }
    .sheet { max-width: 780px; margin: 0 auto; }
    .top-bar { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111827; padding-bottom: 10px; margin-bottom: 12px; }
    .issuer-name { font-size: 16px; font-weight: 700; color: #065f46; margin: 0 0 1px; }
    .issuer-en { font-size: 10.5px; font-weight: 600; color: #4b5563; margin-bottom: 3px; }
    .issuer-addr { font-size: 11px; color: #374151; line-height: 1.45; }
    .doc-box { text-align: right; }
    .orig-tag { display: inline-block; border: 1.5px solid #065f46; color: #065f46; font-size: 10px; font-weight: 700; padding: 1px 9px; border-radius: 3px; margin-bottom: 4px; letter-spacing: 0.5px; }
    .doc-th { font-size: 18px; font-weight: 700; margin: 0; color: #111827; }
    .doc-en { font-size: 10.5px; font-weight: 600; color: #4b5563; letter-spacing: 1px; }
    .info-grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 12px; margin-bottom: 12px; }
    .info-card { border: 1px solid #9ca3af; border-radius: 4px; padding: 8px 12px; }
    .info-title { font-size: 10.5px; font-weight: 700; color: #065f46; border-bottom: 1px solid #e5e7eb; padding-bottom: 3px; margin-bottom: 5px; }
    .kv { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 2px; font-size: 11.5px; }
    .kv .k { color: #4b5563; white-space: nowrap; }
    .kv .v { font-weight: 600; text-align: right; color: #111827; }
    table.items { width: 100%; border-collapse: collapse; margin-bottom: 0; border: 1px solid #9ca3af; }
    table.items thead th { background: #f3f4f6; color: #111827; font-weight: 700; padding: 6px 8px; border: 1px solid #9ca3af; font-size: 11.5px; text-align: center; }
    table.items tbody td { padding: 8px; border-left: 1px solid #9ca3af; border-right: 1px solid #9ca3af; vertical-align: top; }
    table.items tbody tr.spacer td { height: 22px; }
    .c { text-align: center; }
    .r { text-align: right; }
    table.summary-tbl { width: 100%; border-collapse: collapse; border: 1px solid #9ca3af; border-top: none; margin-bottom: 10px; }
    table.summary-tbl td { padding: 5px 10px; border: 1px solid #9ca3af; border-top: none; font-size: 12px; }
    .baht-text-cell { background: #f9fafb; vertical-align: middle; text-align: center; font-weight: 700; color: #111827; width: 52%; }
    .grand-row td { background: #ecfdf5; font-weight: 700; font-size: 13.5px; color: #065f46; border-top: 1.5px solid #065f46 !important; }
    .wht-note { font-size: 11px; color: #374151; background: #fffbeb; border: 1px solid #fcd34d; border-radius: 4px; padding: 6px 10px; margin-bottom: 10px; }
    .pay-box { border: 1px solid #9ca3af; border-radius: 4px; padding: 10px 12px; margin-bottom: 10px; page-break-inside: avoid; }
    .pay-title { font-size: 11.5px; font-weight: 700; color: #065f46; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; margin-bottom: 8px; }
    .pay-grid { display: grid; grid-template-columns: 1.15fr 1fr auto; gap: 14px; align-items: center; font-size: 11.5px; }
    .qr-wrap { text-align: center; border: 1px solid #d1fae5; background: #f0fdf4; border-radius: 6px; padding: 6px 8px; }
    .qr-wrap img { width: 96px; height: 96px; display: block; margin: 0 auto 3px; background: #fff; border-radius: 4px; }
    .qr-wrap .qr-cap { font-size: 9.5px; font-weight: 700; color: #065f46; }
    .terms { font-size: 10.5px; color: #4b5563; margin-bottom: 12px; }
    .terms ul { margin: 2px 0 0; padding-left: 16px; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 8px; page-break-inside: avoid; }
    .sign-box { border: 1px solid #d1d5db; border-radius: 4px; padding: 8px 14px; text-align: center; font-size: 11.5px; }
    .sign-space { height: 34px; border-bottom: 1px dotted #6b7280; margin: 6px 14px 4px; }
    .sign-date { font-size: 10.5px; color: #6b7280; margin-top: 2px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="sheet">
    <!-- Formal Thai Header -->
    <div class="top-bar">
      <div>
        <div class="issuer-name">${safeBankAccountName} (สำนักงานใหญ่)</div>
        <div class="issuer-en">GREENSYNC PLATFORM CO., LTD. (HEAD OFFICE)</div>
        <div class="issuer-addr">
          39 หมู่ 1 ต.คลองหก อ.คลองหลวง จ.ปทุมธานี 12110<br/>
          เลขประจำตัวผู้เสียภาษีอากร: <strong>${safePromptPayId}</strong> | โทร: 02-549-4000 | อีเมล: billing&#64;greensync.th
        </div>
      </div>
      <div class="doc-box">
        <div class="orig-tag">ต้นฉบับ / ORIGINAL</div>
        <div class="doc-th">ใบแจ้งหนี้ / ใบวางบิล</div>
        <div class="doc-en">INVOICE / BILLING NOTE</div>
      </div>
    </div>

    <!-- Customer & Document Metadata -->
    <div class="info-grid">
      <div class="info-card">
        <div class="info-title">ข้อมูลผู้รับบริการ</div>
        <div style="font-weight:700; font-size:13px; margin-bottom:2px;">${orgName}</div>
        <div style="font-size:11.5px; color:#374151;">เลขประจำตัวผู้เสียภาษีอากร: <strong>${taxId}</strong></div>
        <div style="font-size:11px; color:#6b7280; margin-top:2px;">สำนักงานใหญ่ · ผู้ขอรับบริการ GreenSync</div>
      </div>
      <div class="info-card">
        <div class="info-title">รายละเอียดเอกสาร</div>
        <div class="kv"><span class="k">เลขที่เอกสาร</span><span class="v">${invoiceNo}</span></div>
        <div class="kv"><span class="k">วันที่ออกเอกสาร</span><span class="v">${fmt(today)}</span></div>
        <div class="kv"><span class="k">ครบกำหนดชำระ</span><span class="v">${fmt(dueDate)}</span></div>
        <div class="kv"><span class="k">เงื่อนไขชำระเงิน</span><span class="v">เครดิต 7 วัน</span></div>
      </div>
    </div>

    <!-- Standard 6-Column Thai Accounting Table -->
    <table class="items">
      <thead>
        <tr>
          <th style="width:44px;">ลำดับ<br/><span style="font-weight:400; font-size:9.5px;">No.</span></th>
          <th>รายการสินค้า / บริการ<br/><span style="font-weight:400; font-size:9.5px;">Description</span></th>
          <th style="width:58px;">จำนวน<br/><span style="font-weight:400; font-size:9.5px;">Qty</span></th>
          <th style="width:62px;">หน่วย<br/><span style="font-weight:400; font-size:9.5px;">Unit</span></th>
          <th style="width:104px;">ราคาต่อหน่วย<br/><span style="font-weight:400; font-size:9.5px;">Unit Price</span></th>
          <th style="width:112px;">จำนวนเงิน (บาท)<br/><span style="font-weight:400; font-size:9.5px;">Amount (THB)</span></th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="c">1</td>
          <td>
            <strong>ค่าบริการระบบ GreenSync ESG Platform — แพ็กเกจ ${planName}</strong><br/>
            <span style="color:#4b5563; font-size:11px;">รอบการเรียกเก็บเงิน: ${cycleLabel}</span>
          </td>
          <td class="c">1</td>
          <td class="c">${unitLabel}</td>
          <td class="r">${num(this.invoiceSubtotal)}</td>
          <td class="r"><strong>${num(this.invoiceSubtotal)}</strong></td>
        </tr>
        <tr class="spacer">
          <td></td><td></td><td></td><td></td><td></td><td></td>
        </tr>
      </tbody>
    </table>

    <!-- Summary with Thai Baht Text -->
    <table class="summary-tbl">
      <tr>
        <td rowspan="3" class="baht-text-cell">
          <div style="font-size:10px; color:#6b7280; font-weight:500; margin-bottom:2px;">จำนวนเงินตัวอักษร</div>
          ${bahtText}
        </td>
        <td style="width:28%;">รวมเป็นเงิน</td>
        <td class="r" style="width:20%; font-weight:600;">${num(this.invoiceSubtotal)}</td>
      </tr>
      <tr>
        <td>ภาษีมูลค่าเพิ่ม 7%</td>
        <td class="r" style="font-weight:600;">${num(this.invoiceVat)}</td>
      </tr>
      <tr class="grand-row">
        <td>จำนวนเงินรวมทั้งสิ้น</td>
        <td class="r">${num(this.invoiceGrandTotal)}</td>
      </tr>
    </table>

    <!-- Thai Corporate Withholding Tax (3%) Note -->
    <div class="wht-note">
      <strong>หมายเหตุภาษีหัก ณ ที่จ่าย 3%:</strong>
      หากนิติบุคคลหัก ณ ที่จ่าย 3% ของค่าบริการก่อน VAT (<strong>${num(this.invoiceWht3)} บาท</strong>)
      ยอดโอนสุทธิหลังหักคือ <strong>${num(this.invoiceNetAfterWht)} บาท</strong> และกรุณาส่งหนังสือรับรอง 50 ทวิ มายังบริษัทฯ
    </div>

    <!-- Payment Channels + Real Scannable PromptPay QR -->
    <div class="pay-box">
      <div class="pay-title">ช่องทางการชำระเงินและ PromptPay QR</div>
      <div class="pay-grid">
        <div>
          <strong>โอนเงินเข้าบัญชีธนาคาร</strong><br/>
          ธนาคาร: ${safeBankName}<br/>
          เลขที่บัญชี: <strong>${safeBankAccountNo}</strong><br/>
          ชื่อบัญชี: ${safeBankAccountName}
        </div>
        <div>
          <strong>พร้อมเพย์นิติบุคคล</strong><br/>
          รหัสพร้อมเพย์: <strong>${safePromptPayId}</strong><br/>
          อ้างอิงเอกสาร: <strong>${invoiceNo}</strong><br/>
          ยอดชำระสุทธิ: <strong>${num(this.invoiceGrandTotal)} บาท</strong>
        </div>
        <div class="qr-wrap">
          <img src="${safeQrUrl}" alt="PromptPay QR" />
          <div class="qr-cap">สแกนจ่าย PromptPay</div>
        </div>
      </div>
    </div>

    <!-- Formal Terms -->
    <div class="terms">
      <strong>เงื่อนไข:</strong>
      <ul>
        <li>เอกสารฉบับนี้เป็น <strong>ใบแจ้งหนี้ / ใบวางบิล</strong> ยังไม่ใช่ใบเสร็จรับเงินหรือใบกำกับภาษี (บริษัทฯ จะออกใบกำกับภาษีเมื่อได้รับชำระเงินเรียบร้อยแล้ว)</li>
        <li>กรุณาชำระเงินภายในวันที่ครบกำหนด และส่งหลักฐานการโอนเงินพร้อมระบุเลขที่เอกสาร <strong>${invoiceNo}</strong> เพื่อเปิดใช้งานแพ็กเกจ</li>
      </ul>
    </div>

    <!-- Dual Signature Block (Fits on 1 A4 page) -->
    <div class="sign-grid">
      <div class="sign-box">
        <div style="font-weight:600;">ผู้รับวางบิล / ผู้รับเอกสาร</div>
        <div class="sign-space"></div>
        <div>( ................................................... )</div>
        <div class="sign-date">วันที่ ........... / ........... / ...............</div>
      </div>
      <div class="sign-box">
        <div style="font-weight:600;">ในนาม ${safeBankAccountName}</div>
        <div class="sign-space"></div>
        <div>ผู้วางบิล / ผู้มีอำนาจลงนาม</div>
        <div class="sign-date">วันที่ ${fmt(today)}</div>
      </div>
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 450);
    };
  </script>
</body>
</html>`;

    const printWin = window.open('', '_blank', 'width=920,height=780');
    if (!printWin) {
      this.toast.warning('กรุณาอนุญาตป๊อปอัปเพื่อเปิดหน้าพิมพ์ใบแจ้งหนี้');
      return;
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  }
}
