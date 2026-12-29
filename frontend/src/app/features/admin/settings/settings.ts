import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SettingsService } from '../../../core/services/settings.service';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterModule],
  templateUrl: './settings.html',
})
export class AdminSettingsComponent implements OnInit {
  private toast = inject(ToastService);

  private settingsService = inject(SettingsService);
  private cdr = inject(ChangeDetectorRef);

  settings = {
    defaultBaseYear: 2024,
    systemName: 'GreenSync',
    maintenanceMode: false,
    carbonStandard: 'TGO',
    carbonThreshold: 50000,
    'billing.bank_name': '',
    'billing.bank_account_no': '',
    'billing.bank_account_name': '',
    'billing.promptpay_id': '',
  };

  isLoading = true;
  isSaving = false;

  ngOnInit() {
    this.loadSettings();
  }

  loadSettings() {
    this.isLoading = true;
    this.settingsService.getSettings().subscribe({
      next: (data) => {
        if (data) {
          this.settings = {
            ...this.settings,
            ...data,
            'billing.bank_name': data['billing.bank_name'] || data['billing_bank_name'] || '',
            'billing.bank_account_no':
              data['billing.bank_account_no'] || data['billing_bank_account_no'] || '',
            'billing.bank_account_name':
              data['billing.bank_account_name'] || data['billing_bank_account_name'] || '',
            'billing.promptpay_id':
              data['billing.promptpay_id'] || data['billing_promptpay_id'] || '',
          };
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load settings:', err);
        this.toast.error('ไม่สามารถโหลดการตั้งค่าระบบได้');
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  saveSettings() {
    this.isSaving = true;
    this.settingsService.updateSettings(this.settings).subscribe({
      next: (data) => {
        this.settings = { ...this.settings, ...data };
        this.toast.success('บันทึกการตั้งค่าสำเร็จ!');
        this.isSaving = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to update settings:', err);
        this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        this.isSaving = false;
        this.cdr.markForCheck();
      },
    });
  }
}
