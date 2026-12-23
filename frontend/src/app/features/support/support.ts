import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService, NotificationType } from '../../core/services/notification.service';
import { ToastService } from '../../core/services/toast.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ModalComponent } from '../../shared/components/ui/modal';
import { ThaiDatePipe } from '../../shared/pipes/thai-date-pipe';

@Component({
  selector: 'app-support',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ModalComponent, ThaiDatePipe],
  templateUrl: './support.html',
})
export class SupportComponent implements OnInit {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  isAdmin = false;
  tickets: any[] = [];
  currentUserEmail = '';

  // Native Angular Accordion State (open first item by default)
  activeFaq: number | null = 1;

  getTicketStatusLabel(status?: string): string {
    const map: Record<string, string> = {
      Pending: 'รอตรวจสอบ',
      'In Progress': 'กำลังดำเนินการ',
      Resolved: 'แก้ไขแล้ว',
    };
    return map[status || ''] || status || '-';
  }

  toggleFaq(index: number) {
    if (this.activeFaq === index) {
      this.activeFaq = null;
    } else {
      this.activeFaq = index;
    }
    setTimeout(() => {
      this.cdr.detectChanges();
    }, 0);
  }

  ticket = {
    subject: '',
    message: '',
  };

  selectedTicket: any = null;
  isSubmitting = false;
  submitted = false;

  ngOnInit() {
    this.authService.currentUser$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((user) => {
      if (user) {
        this.currentUserEmail = user.email || '';
        const role = String(user.role).toUpperCase().trim().replace(' ', '_');
        if (role === 'SYSTEM_ADMIN') {
          this.isAdmin = true;
          setTimeout(() => {
            this.loadTicketsForAdmin();
          }, 0);
        } else {
          this.isAdmin = false;
        }
        setTimeout(() => {
          this.cdr.detectChanges();
        }, 0);
      }
    });
  }

  loadTicketsForAdmin() {
    this.notificationService.getAllSystemNotifications().subscribe({
      next: (notifications) => {
        // Filter system notifications that are support tickets
        const mappedTickets = (notifications || [])
          .filter((n) => n && n.title && n.title.startsWith('[ตั๋วความช่วยเหลือ]'))
          .map((n) => {
            let status = 'Pending';
            if (n.is_read) {
              status = 'Resolved';
            }
            // Parse subject and sender safely
            const subject = n.title
              ? n.title.replace('[ตั๋วความช่วยเหลือ] - ', '')
              : 'ตั๋วความช่วยเหลือ';

            return {
              id: `TKT-${String(n.id).padStart(3, '0')}`,
              subject: subject,
              sender: (n as any).sender?.email || 'ไม่ระบุอีเมล',
              status: status,
              date: n.created_at,
              message: n.message ? n.message.replace('รายละเอียด: ', '') : '',
              rawId: n.id,
            };
          });

        setTimeout(() => {
          this.tickets = mappedTickets;
          this.cdr.detectChanges();
        }, 0);
      },
      error: (err) => {
        console.error('Error loading support tickets:', err);
        this.toast.error('ไม่สามารถดึงข้อมูลตั๋วแจ้งปัญหาได้ กรุณาลองใหม่อีกครั้ง');
        setTimeout(() => {
          this.cdr.detectChanges();
        }, 0);
      },
    });
  }

  viewTicket(ticket: any) {
    this.selectedTicket = ticket;
  }

  closeTicketModal() {
    this.selectedTicket = null;
  }

  updateTicketStatus(status: 'Resolved') {
    if (!this.selectedTicket?.rawId || status !== 'Resolved') return;
    this.notificationService
      .markAsRead(this.selectedTicket.rawId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.selectedTicket.status = 'Resolved';
          this.toast.success('อัปเดตสถานะเรื่องเป็นแก้ไขแล้วเรียบร้อย');
          this.loadTicketsForAdmin();
          this.cdr.markForCheck();
        },
        error: () => {
          this.toast.error('ไม่สามารถอัปเดตสถานะเรื่องได้ กรุณาลองใหม่');
          this.cdr.markForCheck();
        },
      });
  }

  onSubmit() {
    if (!this.ticket.subject || !this.ticket.message) {
      this.toast.error('กรุณากรอกหัวข้อและรายละเอียดปัญหา');
      return;
    }

    this.isSubmitting = true;

    // Map subject value to clean text
    const subjectMap: Record<string, string> = {
      technical: 'ปัญหาการใช้งานระบบ',
      billing: 'ปัญหาการชำระเงิน',
      feature: 'เสนอแนะฟีเจอร์ใหม่',
      other: 'อื่นๆ',
    };
    const cleanSubject = subjectMap[this.ticket.subject] || this.ticket.subject;

    // Omit recipient_id so NotificationsService.java resolves the active SYSTEM_ADMIN automatically.
    this.submitTicket(cleanSubject);
  }

  private submitTicket(cleanSubject: string) {
    this.notificationService
      .sendNotification({
        title: `[ตั๋วความช่วยเหลือ] - ${cleanSubject}`,
        message: `รายละเอียด: ${this.ticket.message}`,
        type: NotificationType.SYSTEM,
        link: '/support',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting = false;
          this.submitted = true;
          this.toast.success('ส่งตั๋วแจ้งปัญหาสำเร็จ!');
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Error submitting support ticket:', err);
          this.isSubmitting = false;
          this.toast.error('ไม่สามารถส่งตั๋วได้ กรุณาลองใหม่อีกครั้ง');
          this.cdr.markForCheck();
        },
      });
  }

  resetForm() {
    this.submitted = false;
    this.ticket = { subject: '', message: '' };
    this.cdr.detectChanges();
  }
}
