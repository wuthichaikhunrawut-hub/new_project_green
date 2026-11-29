import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { environment } from '../../../environments/environment';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
}

@Component({
  selector: 'app-chatbot',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="h-[calc(100vh-110px)] rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex">
      <!-- Sidebar -->
      <div
        class="w-64 bg-slate-50 border-r border-slate-200 flex flex-col flex-shrink-0 transition-all duration-300"
      >
        <div class="p-4 border-b border-slate-200">
          <button
            type="button"
            (click)="newSession()"
            class="w-full py-2 px-4 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-xs"
          >
            <i class="fa-solid fa-plus" aria-hidden="true"></i> แชทใหม่
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-2 space-y-1">
          <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1.5">
            ประวัติการสนทนา
          </div>
          @for (session of sessions; track session.id) {
            <div
              class="group flex items-center justify-between rounded-lg px-3 py-2 cursor-pointer hover:bg-slate-200/60 transition-colors"
              [ngClass]="{ 'bg-emerald-50 text-emerald-700 font-semibold': currentSessionId === session.id }"
              (click)="selectSession(session.id)"
            >
              <div class="flex items-center gap-2 overflow-hidden">
                <i class="fa-regular fa-message text-slate-400 text-sm" aria-hidden="true"></i>
                <span class="text-slate-700 text-sm truncate">{{ session.title }}</span>
              </div>
              <button
                type="button"
                (click)="deleteSession(session.id, $event)"
                aria-label="ลบการสนทนา"
                class="text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <i class="fa-solid fa-trash-can text-xs" aria-hidden="true"></i>
              </button>
            </div>
          }
        </div>
      </div>

      <!-- Main Chat Area -->
      <div class="flex-1 flex flex-col min-w-0 bg-slate-50/40">
        <!-- Header -->
        <div
          class="border-b border-slate-200 bg-white px-6 py-3.5 flex items-center gap-3.5 flex-shrink-0"
        >
          <div
            class="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center shadow-xs"
          >
            <i class="fa-solid fa-robot text-white" aria-hidden="true"></i>
          </div>
          <div>
            <h1 class="text-slate-900 font-bold text-base mb-0">GreenSync AI Assistant</h1>
            <div class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span class="text-emerald-700 text-xs font-medium">พร้อมให้บริการ</span>
            </div>
          </div>
        </div>

        <!-- Messages -->
        <div class="flex-1 overflow-y-auto px-6 py-6 space-y-4" #chatArea>
          <!-- Welcome -->
          @if (messages.length === 0) {
            <div class="flex flex-col items-center justify-center py-14 text-center">
              <div
                class="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-5"
              >
                <i class="fa-solid fa-leaf text-emerald-600 text-2xl" aria-hidden="true"></i>
              </div>
              <h2 class="text-slate-900 text-xl font-bold mb-1.5">สวัสดีครับ GreenSync AI พร้อมช่วยเหลือ</h2>
              <p class="text-slate-500 text-sm max-w-md">
                สอบถามข้อมูลเกี่ยวกับเกณฑ์ Green Office, การคำนวณคาร์บอน และแนวทางลดการปล่อยก๊าซเรือนกระจกได้ทันที
              </p>

              <!-- Quick prompts -->
              <div class="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
                @for (prompt of quickPrompts; track prompt) {
                  <button
                    type="button"
                    (click)="sendQuick(prompt)"
                    class="text-left p-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm hover:border-emerald-500 hover:bg-emerald-50/40 transition-all group shadow-2xs"
                  >
                    <i
                      class="fa-solid fa-arrow-right text-emerald-600 mr-2 group-hover:translate-x-0.5 transition-transform"
                      aria-hidden="true"
                    ></i
                    >{{ prompt }}
                  </button>
                }
              </div>
            </div>
          }

          <!-- Chat messages -->
          @for (msg of messages; track msg.id) {
            <div class="flex gap-3" [class.flex-row-reverse]="msg.role === 'user'">
              <!-- Avatar -->
              <div
                class="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center text-xs font-bold"
                [ngClass]="
                  msg.role === 'user'
                    ? 'bg-slate-800 text-white'
                    : 'bg-emerald-600 text-white'
                "
              >
                {{ msg.role === 'user' ? 'คุณ' : 'AI' }}
              </div>
              <!-- Bubble -->
              <div
                class="max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed"
                [ngClass]="
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white rounded-tr-sm shadow-xs'
                    : 'bg-white text-slate-800 rounded-tl-sm border border-slate-200 shadow-2xs'
                "
              >
                @if (msg.isLoading) {
                  <div class="flex gap-1.5 items-center py-1">
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:0ms]"></span>
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:150ms]"></span>
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:300ms]"></span>
                  </div>
                } @else {
                  <div [innerHTML]="formatMessage(msg.content)"></div>
                }
                <div class="text-[11px] opacity-60 mt-1.5 text-right">
                  {{ msg.timestamp | date: 'HH:mm' }}
                </div>
              </div>
            </div>
          }
        </div>

        <!-- Input area -->
        <div class="border-t border-slate-200 bg-white px-6 py-3.5 flex-shrink-0">
          <div class="flex items-end gap-3 max-w-4xl mx-auto">
            <div
              class="flex-1 rounded-xl bg-slate-50 border border-slate-200 focus-within:border-emerald-500 focus-within:bg-white transition-colors overflow-hidden"
            >
              <textarea
                [(ngModel)]="inputText"
                (keydown.enter)="onEnter($event)"
                placeholder="ถามเกี่ยวกับ Green Office, คาร์บอน, กลยุทธ์ความยั่งยืน..."
                rows="1"
                class="w-full max-h-[120px] bg-transparent text-slate-900 placeholder-slate-400 text-sm px-4 py-3 resize-none focus:outline-none"
                [disabled]="isTyping"
              ></textarea>
            </div>
            <button
              type="button"
              (click)="sendMessage()"
              [disabled]="!inputText.trim() || isTyping"
              aria-label="ส่งข้อความ"
              class="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs hover:bg-emerald-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <i
                class="fa-solid"
                [ngClass]="isTyping ? 'fa-spinner fa-spin' : 'fa-paper-plane'"
                aria-hidden="true"
              ></i>
            </button>
          </div>
          <p class="text-center text-slate-400 text-xs mt-2 mb-0">
            GreenSync AI อาจเกิดข้อผิดพลาดได้ กรุณาตรวจสอบข้อมูลสำคัญก่อนนำไปใช้
          </p>
        </div>
      </div>
    </div>
  `,
})
export class ChatbotComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  messages: ChatMessage[] = [];
  sessions: any[] = [];
  currentSessionId: number | null = null;
  inputText = '';
  isTyping = false;

  quickPrompts = [
    'Green Office คืออะไร มีเกณฑ์อะไรบ้าง?',
    'วิธีลดการปล่อยคาร์บอนในสำนักงาน',
    'Net Zero คืออะไร และองค์กรควรทำอย่างไร?',
    'วิเคราะห์กลยุทธ์ความยั่งยืนสำหรับองค์กร',
  ];

  ngOnInit() {
    this.loadSessions();
  }

  getHeaders() {
    const token = isPlatformBrowser(this.platformId) ? localStorage.getItem('access_token') : '';
    return new HttpHeaders({
      'Content-Type': 'application/json',
    });
  }

  loadSessions() {
    this.http
      .get<any[]>(`${environment.apiUrl}/gemini/sessions`, { headers: this.getHeaders() })
      .subscribe({
        next: (res) => {
          this.sessions = res;
          this.cdr.markForCheck();
        },
      });
  }

  selectSession(id: number) {
    this.currentSessionId = id;
    this.messages = [];
    this.http
      .get<any[]>(`${environment.apiUrl}/gemini/sessions/${id}/messages`, {
        headers: this.getHeaders(),
      })
      .subscribe({
        next: (res) => {
          this.messages = res.map((m) => ({
            id: String(m.id),
            role: m.role,
            content: m.content,
            timestamp: new Date(m.created_at),
          }));
          this.cdr.markForCheck();
        },
      });
  }

  newSession() {
    this.currentSessionId = null;
    this.messages = [];
    this.cdr.markForCheck();
  }

  deleteSession(id: number, event: Event) {
    event.stopPropagation();
    this.http
      .delete(`${environment.apiUrl}/gemini/sessions/${id}`, { headers: this.getHeaders() })
      .subscribe({
        next: () => {
          this.sessions = this.sessions.filter((s) => s.id !== id);
          if (this.currentSessionId === id) this.newSession();
          this.cdr.markForCheck();
        },
      });
  }

  sendQuick(prompt: string) {
    this.inputText = prompt;
    this.sendMessage();
  }

  onEnter(event: any) {
    if (!event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  formatMessage(content: string): string {
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code class="bg-white/10 px-1 rounded text-emerald-300">$1</code>')
      .replace(/\n/g, '<br>');
  }

  clearMessages() {
    this.messages = [];
    if (this.currentSessionId) {
      this.deleteSession(this.currentSessionId, new Event('click'));
    }
    this.cdr.markForCheck();
  }

  sendMessage() {
    const text = this.inputText.trim();
    if (!text || this.isTyping) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };
    this.messages.push(userMsg);
    this.inputText = '';
    this.isTyping = true;

    // Add loading message
    const loadingMsg: ChatMessage = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true,
    };
    this.messages.push(loadingMsg);
    this.cdr.markForCheck();

    const headers = this.getHeaders();
    const payload: any = { message: text };
    if (this.currentSessionId) {
      payload.sessionId = this.currentSessionId;
    }

    this.http
      .post<{ reply: string }>(`${environment.apiUrl}/gemini/chat`, payload, { headers })
      .subscribe({
        next: (res) => {
          const idx = this.messages.findIndex((m) => m.id === loadingMsg.id);
          if (idx !== -1) {
            this.messages[idx] = {
              id: loadingMsg.id,
              role: 'assistant',
              content: res.reply || 'ขออภัย ไม่สามารถประมวลผลได้ในขณะนี้',
              timestamp: new Date(),
              isLoading: false,
            };
          }
          this.isTyping = false;
          if (!this.currentSessionId) {
            this.loadSessions();
          }
          this.cdr.markForCheck();
        },
        error: () => {
          const idx = this.messages.findIndex((m) => m.id === loadingMsg.id);
          if (idx !== -1) {
            this.messages[idx] = {
              id: loadingMsg.id,
              role: 'assistant',
              content: 'ขออภัย เกิดข้อผิดพลาดในการเชื่อมต่อ AI กรุณาลองใหม่อีกครั้ง',
              timestamp: new Date(),
              isLoading: false,
            };
          }
          this.isTyping = false;
          this.cdr.markForCheck();
        },
      });
  }
}
