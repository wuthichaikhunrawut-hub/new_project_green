import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
  PLATFORM_ID,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  effect,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AiChatService, AiChatSession } from '../../../core/services/ai-chat.service';

@Component({
  selector: 'app-ai-chat',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-chat.html',
  styleUrls: ['./ai-chat.css'],
})
export class AiChatComponent implements OnInit, OnDestroy {
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  readonly chatService = inject(AiChatService);

  showHistory = false;
  inputMessage = '';
  isOnAiPage = false;
  private routerSub?: Subscription;

  // Custom Modal States
  showDeleteConfirmModal = false;
  showDeleteAllConfirmModal = false;
  sessionToDelete: AiChatSession | null = null;

  // Resizing states
  chatWidth = 360;
  chatHeight = 480;
  isResizing = false;
  resizeDirection = '';
  startX = 0;
  startY = 0;
  startWidth = 0;
  startHeight = 0;
  private readonly mouseMoveHandler = (event: MouseEvent) => this.onMouseMove(event);
  private readonly mouseUpHandler = () => this.stopResizing();

  constructor() {
    effect(() => {
      // Trigger scroll & CD when shared messages or loading state update
      this.chatService.messages();
      this.chatService.isLoading();
      this.cdr.markForCheck();
      if (this.chatService.isFloatingOpen()) {
        this.scrollToBottom();
      }
    });
  }

  get isOpen(): boolean {
    return this.chatService.isFloatingOpen();
  }

  get isSystemAdmin(): boolean {
    return this.chatService.isSystemAdmin();
  }

  get adminQuickPrompts(): string[] {
    return this.chatService.adminQuickPrompts;
  }

  get messages() {
    return this.chatService.messages();
  }

  get sessions() {
    return this.chatService.sessions();
  }

  get activeSessionId() {
    return this.chatService.activeSessionId();
  }

  get isLoading() {
    return this.chatService.isLoading();
  }

  ngOnInit() {
    this.chatService.ensureInitialized();
    this.isOnAiPage =
      this.router.url.startsWith('/ai-assistant') ||
      this.router.url.startsWith('/requests/evaluate');
    this.routerSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.isOnAiPage =
          e.urlAfterRedirects.startsWith('/ai-assistant') ||
          e.urlAfterRedirects.startsWith('/requests/evaluate');
        this.cdr.markForCheck();
      });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    if (this.showHistory) {
      this.showHistory = false;
      this.cdr.markForCheck();
      return;
    }
    if (this.isOpen) {
      this.chatService.isFloatingOpen.set(false);
      this.cdr.markForCheck();
    }
  }

  onResizeStart(event: MouseEvent, direction: string) {
    event.preventDefault();
    this.isResizing = true;
    this.resizeDirection = direction;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startWidth = this.chatWidth;
    this.startHeight = this.chatHeight;

    document.addEventListener('mousemove', this.mouseMoveHandler);
    document.addEventListener('mouseup', this.mouseUpHandler);
  }

  private stopResizing() {
    this.isResizing = false;
    if (isPlatformBrowser(this.platformId)) {
      document.removeEventListener('mousemove', this.mouseMoveHandler);
      document.removeEventListener('mouseup', this.mouseUpHandler);
    }
    this.cdr.markForCheck();
  }

  ngOnDestroy() {
    this.stopResizing();
    this.routerSub?.unsubscribe();
  }

  onMouseMove(event: MouseEvent) {
    if (!this.isResizing) return;

    if (this.resizeDirection.includes('left')) {
      const dx = this.startX - event.clientX;
      this.chatWidth = Math.max(300, Math.min(800, this.startWidth + dx));
    }

    if (this.resizeDirection.includes('top')) {
      const dy = this.startY - event.clientY;
      this.chatHeight = Math.max(400, Math.min(800, this.startHeight + dy));
    }

    this.cdr.markForCheck();
  }

  selectSession(session: AiChatSession) {
    this.chatService.selectSession(session.id);
    this.showHistory = false;
    this.scrollToBottom();
  }

  startNewChat() {
    this.chatService.startNewChat();
    this.showHistory = false;
    this.scrollToBottom();
  }

  toggleChat() {
    const next = !this.isOpen;
    this.chatService.isFloatingOpen.set(next);
    if (next) {
      this.chatService.loadSessions(false);
      this.scrollToBottom();
    }
  }

  openFullPage() {
    this.chatService.isFloatingOpen.set(false);
    this.showHistory = false;
    this.router.navigate(['/ai-assistant']);
  }

  toggleHistory() {
    this.showHistory = !this.showHistory;
  }

  sendQuickPrompt(prompt: string) {
    if (this.isLoading) return;
    this.chatService.sendMessage(prompt);
    this.scrollToBottom();
  }

  sendMessage() {
    const text = this.inputMessage.trim();
    if (!text || this.isLoading) return;
    this.inputMessage = '';
    this.chatService.sendMessage(text);
    this.scrollToBottom();
  }

  onKeyEnter(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  openDeleteSessionModal(session: AiChatSession, event: MouseEvent) {
    event.stopPropagation();
    this.sessionToDelete = session;
    this.showDeleteConfirmModal = true;
    this.cdr.markForCheck();
  }

  openDeleteAllModal() {
    this.showDeleteAllConfirmModal = true;
    this.cdr.markForCheck();
  }

  cancelDelete() {
    this.showDeleteConfirmModal = false;
    this.showDeleteAllConfirmModal = false;
    this.sessionToDelete = null;
    this.cdr.markForCheck();
  }

  confirmDelete() {
    if (!isPlatformBrowser(this.platformId)) return;

    if (this.showDeleteConfirmModal && this.sessionToDelete) {
      this.chatService.deleteSession(this.sessionToDelete.id);
      this.cancelDelete();
    } else if (this.showDeleteAllConfirmModal) {
      this.chatService.clearAllSessions();
      this.showHistory = false;
      this.cancelDelete();
    }
  }

  private scrollToBottom() {
    if (!isPlatformBrowser(this.platformId)) return;
    setTimeout(() => {
      const el = document.querySelector('.chat-messages');
      if (el) el.scrollTop = el.scrollHeight;
    }, 50);
  }
}
