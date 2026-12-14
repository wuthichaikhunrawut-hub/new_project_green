import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { UserSubscriptionsService } from './user-subscriptions.service';
import { UserRole } from '../models/user.model';

export interface AiChatMessage {
  role: 'user' | 'bot';
  text: string;
  time: Date;
}

export interface AiChatSession {
  id: number;
  title: string;
  updated_at?: string;
}

@Injectable({ providedIn: 'root' })
export class AiChatService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private router = inject(Router);
  private authService = inject(AuthService);
  private subscriptionService = inject(UserSubscriptionsService);

  readonly sessions = signal<AiChatSession[]>([]);
  readonly activeSessionId = signal<number | null>(null);
  readonly messages = signal<AiChatMessage[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isFloatingOpen = signal<boolean>(false);

  private initialized = false;

  readonly adminQuickPrompts = [
    'สรุปภาพรวมระบบวันนี้ มีอะไรต้องรีบจัดการไหม',
    'มีผู้ประเมินหรือแบบประเมินรออนุมัติบ้าง',
    'สรุปรายได้ 30 วันล่าสุดและใบแจ้งหนี้ค้างชำระ',
    'สรุป Audit Log ล่าสุด มีอะไรผิดปกติไหม',
    'ระบบมี Emission Factor อะไรบ้าง',
  ];

  readonly assessorQuickPrompts = [
    'สรุปคิวงานตรวจประเมินวันนี้ มีงานด่วนไหม',
    'สรุปรายละเอียดคำขอในหน้านี้ให้หน่อย',
    'เกณฑ์ประเมิน Green Office หมวด 1-6 และหมวด 7 ต่างกันยังไง',
    'มีนัดหมายในปฏิทินงานตรวจอะไรบ้าง',
    'ดูประวัติการประเมินที่ผ่านมาของฉัน',
  ];

  readonly userQuickPrompts = [
    'เกณฑ์สำนักงานสีเขียวมีกี่หมวด',
    'สรุปสถิติคาร์บอนขององค์กรให้หน่อย',
    'แนวทางลดการใช้ไฟฟ้าในสำนักงาน',
  ];

  readonly isSystemAdmin = computed(() => {
    const role = this.authService.currentUserValue?.role;
    return role === UserRole.SYSTEM_ADMIN || String(role || '').toUpperCase() === 'SYSTEM_ADMIN';
  });

  readonly isAssessor = computed(() => {
    const role = this.authService.currentUserValue?.role;
    return role === UserRole.ASSESSOR || String(role || '').toUpperCase() === 'ASSESSOR';
  });

  ensureInitialized() {
    if (this.initialized) return;
    this.initialized = true;
    this.startNewChat();
    this.loadSessions(true);
  }

  defaultGreeting(): string {
    if (this.isSystemAdmin()) {
      return 'สวัสดีครับ! ผม GreenBot ผู้ช่วย AI สำหรับผู้ดูแลระบบ (System Admin) 🛡️ ถามภาพรวมแพลตฟอร์ม คิวรออนุมัติ รายได้ หรือ Audit Log ได้เลยครับ';
    }
    if (this.isAssessor()) {
      return 'สวัสดีครับ! ผม GreenBot ผู้ช่วย AI สำหรับผู้ตรวจประเมิน (Assessor) 📋 ถามสรุปคิวงานตรวจ งานด่วน เกณฑ์ Green Office หรือรายละเอียดคำขอที่กำลังเปิดดูได้เลยครับ';
    }
    return 'สวัสดีครับ! ผม GreenBot ผู้ช่วย AI ด้านสำนักงานสีเขียวและ Carbon Footprint 🌿 ถามอะไรก็ได้เลยครับ';
  }

  startNewChat() {
    this.activeSessionId.set(null);
    this.messages.set([
      {
        role: 'bot',
        text: this.defaultGreeting(),
        time: new Date(),
      },
    ]);
  }

  loadSessions(autoSelectLatest = false) {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!localStorage.getItem('access_token')) return;

    this.http.get<AiChatSession[]>(`${environment.apiUrl}/gemini/sessions`).subscribe({
      next: (list) => {
        const normalized = (list || []).map((s) => ({
          id: Number(s.id),
          title: s.title || 'บทสนทนา',
          updated_at: s.updated_at,
        }));
        this.sessions.set(normalized);

        if (autoSelectLatest && this.activeSessionId() === null && normalized.length > 0 && this.messages().length <= 1) {
          this.selectSession(normalized[0].id);
        }
      },
      error: (err) => console.error('Failed to load AI sessions:', err),
    });
  }

  selectSession(sessionId: number) {
    if (!isPlatformBrowser(this.platformId)) return;
    this.activeSessionId.set(sessionId);

    this.http
      .get<Array<{ role: string; content: string; created_at: string }>>(
        `${environment.apiUrl}/gemini/sessions/${sessionId}/messages`,
      )
      .subscribe({
        next: (rows) => {
          if (!rows || rows.length === 0) {
            this.messages.set([{ role: 'bot', text: this.defaultGreeting(), time: new Date() }]);
            return;
          }
          this.messages.set(
            rows.map((m) => ({
              role: m.role === 'user' ? 'user' : 'bot',
              text: m.content,
              time: new Date(m.created_at),
            })),
          );
        },
        error: (err) => console.error('Failed to load session messages:', err),
      });
  }

  sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || this.isLoading()) return;

    this.messages.update((prev) => [...prev, { role: 'user', text, time: new Date() }]);
    this.isLoading.set(true);

    const currentRoute = this.router.url;
    const existingSessionId = this.activeSessionId();
    const request$ =
      existingSessionId !== null
        ? this.http.post<{ reply: string }>(`${environment.apiUrl}/gemini/chat`, {
            message: text,
            sessionId: existingSessionId,
            pageRoute: currentRoute,
          })
        : this.http
            .post<{ id: number; title: string }>(`${environment.apiUrl}/gemini/sessions`, {
              title: text.length > 30 ? text.slice(0, 30) + '...' : text,
            })
            .pipe(
              switchMap((created) => {
                const newId = Number(created.id);
                this.activeSessionId.set(newId);
                return this.http.post<{ reply: string }>(`${environment.apiUrl}/gemini/chat`, {
                  message: text,
                  sessionId: newId,
                  pageRoute: currentRoute,
                });
              }),
            );

    request$.subscribe({
      next: (res) => {
        this.messages.update((prev) => [
          ...prev,
          { role: 'bot', text: res.reply, time: new Date() },
        ]);
        this.isLoading.set(false);
        this.loadSessions(false);
        this.subscriptionService.quotaUpdated$.next();
      },
      error: (err) => {
        const isApiKeyError = err?.error?.message?.includes('GEMINI_API_KEY');
        const errorText = isApiKeyError
          ? '⚠️ ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ กรุณาแจ้งผู้ดูแลระบบ'
          : '❌ ไม่สามารถเชื่อมต่อ AI ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง';
        this.messages.update((prev) => [...prev, { role: 'bot', text: errorText, time: new Date() }]);
        this.isLoading.set(false);
      },
    });
  }

  deleteSession(sessionId: number) {
    if (!isPlatformBrowser(this.platformId)) return;
    this.http.delete(`${environment.apiUrl}/gemini/sessions/${sessionId}`).subscribe({
      next: () => {
        this.sessions.update((prev) => prev.filter((s) => s.id !== sessionId));
        if (this.activeSessionId() === sessionId) {
          this.startNewChat();
        }
      },
      error: (err) => console.error('Failed to delete session:', err),
    });
  }

  clearAllSessions() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.http.delete(`${environment.apiUrl}/gemini/history`).subscribe({
      next: () => {
        this.sessions.set([]);
        this.startNewChat();
      },
      error: (err) => console.error('Failed to clear chat history:', err),
    });
  }
}
