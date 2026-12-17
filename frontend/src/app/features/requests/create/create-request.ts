import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { RequestsService } from '../../../core/services/requests.service';
import { AuthService } from '../../../core/services/auth.service';
import { OrgService } from '../../../core/services/org.service';
import { OrgBranchesService, OrgBranch } from '../../../core/services/org-branches.service';
import { Assessment } from '../../../core/models/assessment.model';

@Component({
  selector: 'app-create-request',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './create-request.html',
})
export class CreateRequestComponent implements OnInit {
  private toast = inject(ToastService);
  private authService = inject(AuthService);
  private requestsService = inject(RequestsService);
  private orgService = inject(OrgService);
  private orgBranchesService = inject(OrgBranchesService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  isSubmitting = false;
  currentYear = new Date().getFullYear();
  yearOptions: number[] = [];

  user = this.authService.getUser();
  organizationName = this.user?.organizationName || 'กำลังโหลดข้อมูลองค์กร...';
  orgBranches: OrgBranch[] = [];
  selectedScope = 'ALL';

  request: Partial<Assessment> = {
    status: 'SUBMITTED',
    assessment_year: this.currentYear,
    notes: '',
  };

  get requesterDisplay(): string {
    const u = this.user as any;
    const first = u?.first_name || u?.firstName || '';
    const last = u?.last_name || u?.lastName || '';
    if (first || last) {
      return `${first} ${last}`.trim();
    }
    return this.user?.username || this.user?.email || 'ผู้ดูแลองค์กร';
  }

  ngOnInit() {
    this.yearOptions = [this.currentYear - 1, this.currentYear, this.currentYear + 1];

    const orgId = this.authService.getOrganizationId();
    if (orgId) {
      this.orgService.getOrganization(orgId).subscribe({
        next: (org: any) => {
          this.organizationName = org?.name || org?.org_name || this.organizationName;
          this.cdr.detectChanges();
        },
        error: () => {
          if (this.organizationName === 'กำลังโหลดข้อมูลองค์กร...') {
            this.organizationName = 'องค์กรของคุณ';
            this.cdr.detectChanges();
          }
        },
      });

      this.orgBranchesService.getBranches(orgId).subscribe({
        next: (branches) => {
          this.orgBranches = Array.isArray(branches) ? branches : [];
          this.cdr.detectChanges();
        },
        error: () => {
          this.orgBranches = [];
        },
      });
    } else if (this.organizationName === 'กำลังโหลดข้อมูลองค์กร...') {
      this.organizationName = 'องค์กรของคุณ';
    }
  }

  onSubmit() {
    const trimmedNotes = (this.request.notes || '').trim();
    if (!this.request.assessment_year || !trimmedNotes) {
      this.toast.warning('กรุณากรอกปีที่ประเมินและขอบเขต/หมายเหตุให้ครบถ้วน');
      return;
    }

    this.isSubmitting = true;
    this.cdr.detectChanges();

    let scopePrefix = '';
    if (this.selectedScope === 'ALL') {
      scopePrefix = '[ขอบเขต: ทั้งองค์กร] ';
    } else {
      const branch = this.orgBranches.find((b) => String(b.id) === String(this.selectedScope));
      if (branch) {
        scopePrefix = `[ขอบเขตสาขา/หน่วยงาน: ${branch.unit_name}] `;
      }
    }

    const newRequest: Partial<Assessment> = {
      status: 'SUBMITTED',
      assessment_year: Number(this.request.assessment_year),
      notes: `${scopePrefix}${trimmedNotes}`,
    };

    this.requestsService.createRequest(newRequest).subscribe({
      next: () => {
        this.toast.success('สร้างคำขอรับรองเรียบร้อยแล้ว!');
        this.isSubmitting = false;
        this.cdr.detectChanges();
        this.router.navigate(['/requests']);
      },
      error: (err: any) => {
        console.error('Failed to submit request', err);
        this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการสร้างคำขอรับรอง');
        this.isSubmitting = false;
        this.cdr.detectChanges();
      },
    });
  }
}
