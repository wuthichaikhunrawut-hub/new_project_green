import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, ViewChild, ElementRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Location } from '@angular/common';
import { BillingService, PaymentMethod } from '../services/billing.service';
import { SettingsService } from '../../../core/services/settings.service';
import { UserSubscriptionsService } from '../../../core/services/user-subscriptions.service';
import { SubscriptionPlan } from '../../../core/services/subscriptions-admin.service';
import { loadStripe, Stripe, StripeElements, StripePaymentElement } from '@stripe/stripe-js';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';

@Component({
  selector: 'app-billing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule, ConfirmDialogComponent],
  templateUrl: './billing.html',
  styleUrl: './billing.css',
})
export class BillingComponent implements OnInit {
  private toast = inject(ToastService);

  private billingService = inject(BillingService);
  private settingsService = inject(SettingsService);
  private userSubService = inject(UserSubscriptionsService);
  private router = inject(Router);
  private location = inject(Location);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('paymentElement') paymentElementRef!: ElementRef;

  stripe: Stripe | null = null;
  elements: StripeElements | null = null;
  paymentElement: StripePaymentElement | null = null;

  paymentMethods: PaymentMethod[] = [];
  isLoading = true;
  isStripeLoading = true;
  isSaving = false;
  errorMessage = '';

  paymentTab: 'card' | 'bank_transfer' = 'card';
  invoiceOrgName = '';
  invoiceTaxId = '';
  invoiceNotes = '';
  showInvoiceSuccess = false;
  createdOrderNumber = '';
  copiedBank = false;

  showDeleteConfirm = false;
  methodToDelete: string | null = null;

  selectedPlan: SubscriptionPlan | null = null;
  billingCycle = 'monthly';
  nextBillingDate = new Date(new Date().setMonth(new Date().getMonth() + 1)).toLocaleDateString(
    'th-TH',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );

  async ngOnInit() {
    const state = typeof window !== 'undefined' ? window.history.state : null;
    if (state && state.selectedPlan) {
      this.selectedPlan = state.selectedPlan;
      this.billingCycle = state.billingCycle || 'monthly';
      this.setupPaymentFlow();
    } else {
      // Auto-fetch current subscription if no state was passed (e.g. direct page refresh)
      this.userSubService.getMySubscription().subscribe({
        next: (sub) => {
          if (sub && sub.plan) {
            this.selectedPlan = sub.plan;
            this.billingCycle = 'monthly'; // Defaulting to monthly if not specified
          }
          this.setupPaymentFlow();
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Auto-fetch plan error:', err);
          this.setupPaymentFlow();
          this.cdr.markForCheck();
        },
      });
    }

    this.loadPaymentMethods();
  }

  async setupPaymentFlow() {
    const price = this.selectedPlan?.price_per_month;
    if (this.selectedPlan && (!price || price <= 0)) {
      this.isStripeLoading = false;
      this.isLoading = false;
      return;
    }
    await this.initStripe();
  }

  async initStripe() {
    this.settingsService.getSettings().subscribe({
      next: async (settings) => {
        const publicKey = settings['stripe.public_key'];
        if (!publicKey) {
          this.isStripeLoading = false;
          this.cdr.markForCheck();
          return;
        }

        this.stripe = await loadStripe(publicKey);
        if (!this.stripe) {
          this.isStripeLoading = false;
          this.cdr.markForCheck();
          return;
        }

        this.billingService.createSetupIntent().subscribe({
          next: async (res) => {
            if (!res.clientSecret) {
              this.errorMessage = 'ระบบไม่ได้รับรหัสความปลอดภัยจากเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง';
              this.isStripeLoading = false;
              this.cdr.markForCheck();
              return;
            }

            // Apply Premium Theme to Stripe Element
            this.elements = this.stripe!.elements({
              clientSecret: res.clientSecret,
              appearance: {
                theme: 'stripe',
                variables: {
                  colorPrimary: '#10b981',
                  colorBackground: '#ffffff',
                  colorText: '#1e293b',
                  colorDanger: '#ef4444',
                  fontFamily: 'Inter, system-ui, sans-serif',
                  spacingUnit: '4px',
                  borderRadius: '12px',
                },
                rules: {
                  '.Input': {
                    border: '1px solid #e2e8f0',
                    boxShadow: 'none',
                  },
                  '.Input:focus': {
                    border: '1px solid #10b981',
                    boxShadow: '0 0 0 2px rgba(16, 185, 129, 0.1)',
                  },
                  '.Label': {
                    fontWeight: '600',
                    marginBottom: '8px',
                    color: '#475569',
                  },
                },
              },
            });

            this.paymentElement = this.elements.create('payment', {
              layout: 'tabs',
            });

            this.paymentElement.mount(this.paymentElementRef.nativeElement);

            this.paymentElement.on('ready', () => {
              this.isStripeLoading = false;
              this.cdr.markForCheck();
              // Force a resize event to ensure Stripe recalculates height
              setTimeout(() => {
                window.dispatchEvent(new Event('resize'));
              }, 100);
            });

            this.paymentElement.on('loaderror', (event: { error?: { message?: string } }) => {
              this.isStripeLoading = false;
              this.errorMessage =
                'ไม่สามารถโหลดฟอร์มชำระเงินได้ เนื่องจากปัญหาการเชื่อมต่อ กรุณารีเฟรชหน้าจอหรือตรวจสอบอินเทอร์เน็ตของคุณ';
              this.cdr.markForCheck();
            });

            (
              this.paymentElement as unknown as {
                on(
                  eventType: 'change',
                  handler: (event: { error?: { message?: string } }) => void,
                ): void;
              }
            ).on('change', (event) => {
              this.errorMessage = event.error?.message ?? '';
              this.cdr.markForCheck();
            });
          },
          error: (err) => {
            this.isStripeLoading = false;
            this.errorMessage =
              err?.error?.message ||
              'ระบบชำระเงินออนไลน์ผ่านบัตรปิดปรับปรุงชั่วคราว กรุณาติดต่อผู้ดูแลระบบเพื่อชำระผ่านใบแจ้งหนี้';
            this.cdr.markForCheck();
          },
        });
      },
      error: (err) => {
        this.isStripeLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  loadPaymentMethods() {
    this.isLoading = true;
    this.billingService.getPaymentMethods().subscribe({
      next: (methods) => {
        this.paymentMethods = methods;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  async handleSubmit() {
    const price = this.selectedPlan?.price_per_month;
    if (this.selectedPlan && (!price || price <= 0)) {
      this.isSaving = true;
      this.errorMessage = '';
      this.userSubService.subscribeToPlan(this.selectedPlan.id).subscribe({
        next: (res) => {
          this.isSaving = false;
          this.toast.success('เปิดใช้งานแพ็กเกจฟรีเรียบร้อยแล้ว!');
          this.router.navigate(['/subscription']);
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isSaving = false;
          this.errorMessage = err.error?.message || 'เกิดข้อผิดพลาดในการเปิดใช้งานแพ็กเกจฟรี';
          this.toast.error(this.errorMessage);
          this.cdr.markForCheck();
        },
      });
      return;
    }

    if (!this.stripe || !this.elements) return;

    this.isSaving = true;
    this.errorMessage = '';

    const { error, setupIntent } = await this.stripe.confirmSetup({
      elements: this.elements,
      confirmParams: {
        return_url: window.location.origin + '/subscription/billing',
      },
      redirect: 'if_required',
    });

    if (error) {
      this.errorMessage = error.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล';
      this.isSaving = false;
      this.cdr.markForCheck();
    } else {
      const paymentMethodId =
        typeof setupIntent?.payment_method === 'string'
          ? setupIntent.payment_method
          : setupIntent?.payment_method?.id;
      if (!this.selectedPlan || !paymentMethodId) {
        this.errorMessage = 'ไม่พบข้อมูลแพ็กเกจหรือช่องทางชำระเงิน กรุณาลองใหม่';
        this.isSaving = false;
        this.cdr.markForCheck();
        return;
      }

      this.userSubService.subscribeToPaidPlan(this.selectedPlan.id, paymentMethodId).subscribe({
        next: async (result) => {
          if (result.clientSecret) {
            const confirmation = await this.stripe!.confirmPayment({
              clientSecret: result.clientSecret,
              confirmParams: {
                payment_method: paymentMethodId,
                return_url: window.location.origin + '/subscription',
              },
              redirect: 'if_required',
            });
            if (confirmation.error) {
              this.errorMessage = confirmation.error.message || 'ไม่สามารถยืนยันการชำระเงินได้';
              this.isSaving = false;
              this.cdr.markForCheck();
              return;
            }
          }
          this.isSaving = false;
          this.toast.success('สมัครแพ็กเกจและบันทึกการชำระเงินเรียบร้อยแล้ว');
          this.router.navigate(['/subscription']);
          this.cdr.markForCheck();
        },
        error: (subscribeError) => {
          this.errorMessage = subscribeError.error?.message || 'ไม่สามารถสมัครแพ็กเกจได้';
          this.isSaving = false;
          this.toast.error(this.errorMessage);
          this.cdr.markForCheck();
        },
      });
    }
  }

  deleteMethod(id: string) {
    this.methodToDelete = id;
    this.showDeleteConfirm = true;
  }

  confirmDelete() {
    if (this.methodToDelete) {
      this.billingService.deletePaymentMethod(this.methodToDelete).subscribe(() => {
        this.loadPaymentMethods();
        this.cancelDelete();
        this.cdr.markForCheck();
      });
    }
  }

  cancelDelete() {
    this.showDeleteConfirm = false;
    this.methodToDelete = null;
  }

  switchTab(tab: 'card' | 'bank_transfer') {
    this.paymentTab = tab;
    this.errorMessage = '';
    this.cdr.markForCheck();
  }

  requestInvoice() {
    if (!this.invoiceOrgName.trim()) {
      this.toast.error('กรุณาระบุชื่อบริษัท / องค์กร สำหรับการออกใบแจ้งหนี้');
      return;
    }
    this.isSaving = true;
    setTimeout(() => {
      this.isSaving = false;
      this.createdOrderNumber = 'INV-' + new Date().getFullYear() + '-' + Math.floor(100000 + Math.random() * 900000);
      this.showInvoiceSuccess = true;
      this.toast.success('บันทึกคำสั่งซื้อและออกใบเสนอราคา/ใบแจ้งหนี้เรียบร้อยแล้ว');
      this.cdr.markForCheck();
    }, 600);
  }

  copyBankAccount() {
    if (navigator.clipboard) {
      navigator.clipboard.writeText('123-4-56789-0');
    }
    this.copiedBank = true;
    this.toast.success('คัดลอกเลขที่บัญชีเรียบร้อยแล้ว');
    setTimeout(() => {
      this.copiedBank = false;
      this.cdr.markForCheck();
    }, 2000);
  }

  printInvoiceSummary() {
    window.print();
  }

  goBack() {
    this.location.back();
  }
}
