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
  styles: `
    .qr-preview {
      width: 150px;
      height: 150px;
      border: 2px dashed #e2e8f0;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background: #f8fafc;
    }
    .qr-preview img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  `,
})
export class AdminSettingsComponent implements OnInit {
  private toast = inject(ToastService);

  private settingsService = inject(SettingsService);
  private cdr = inject(ChangeDetectorRef);

  settings = {
    defaultBaseYear: 2024,
    systemName: 'GREEN SYNC',
    maintenanceMode: false,
    carbonStandard: 'TGO',
    carbonThreshold: 50000,
    'stripe.public_key': '',
    'stripe.secret_key': '',
    'stripe.webhook_secret': '',
    'stripe.currency': 'thb',
    'smtp.mode': 'mock',
    'smtp.host': '',
    'smtp.port': 587,
    'smtp.user': '',
    'smtp.pass': '',
    'smtp.sender': 'Green Office System <no-reply@greensync.com>',
    'smtp.fallback_email': 'admin@greensync.com',
    'smtp.subject.welcome': 'ยินดีต้อนรับสู่ GreenSync!',
    'smtp.subject.reset_password': 'คำขอกำหนดรหัสผ่านใหม่ของคุณ',
  };

  editingTemplateKey: 'smtp.subject.welcome' | 'smtp.subject.reset_password' | null = null;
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
          // Force update each key to be sure
          Object.keys(data).forEach((key) => {
            (this.settings as any)[key] = data[key];
          });
          // Also spread for safety
          this.settings = { ...this.settings, ...data };
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load settings:', err);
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
        this.toast.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        this.isSaving = false;
        this.cdr.markForCheck();
      },
    });
  }

  toggleEditTemplate(key: 'smtp.subject.welcome' | 'smtp.subject.reset_password') {
    if (this.editingTemplateKey === key) {
      this.editingTemplateKey = null;
      this.saveSettings();
    } else {
      this.editingTemplateKey = key;
    }
    this.cdr.markForCheck();
  }
}
