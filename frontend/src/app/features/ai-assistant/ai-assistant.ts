import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  effect,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AiChatService, AiChatSession } from '../../core/services/ai-chat.service';

@Component({
  selector: 'app-ai-assistant',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-assistant.html',
  styleUrls: ['./ai-assistant.css'],
})
export class AiAssistantComponent implements OnInit {
  readonly chatService = inject(AiChatService);

  @ViewChild('messagesContainer') messagesContainer?: ElementRef<HTMLDivElement>;

  inputMessage = '';
  showHistoryDrawer = false;
  showClearModal = false;

  constructor() {
    effect(() => {
      this.chatService.messages();
      this.chatService.isLoading();
      this.scrollToBottom();
    });
  }

  ngOnInit() {
    this.chatService.ensureInitialized();
    this.chatService.loadSessions(false);
  }

  get isSystemAdmin(): boolean {
    return this.chatService.isSystemAdmin();
  }

  get isAssessor(): boolean {
    return this.chatService.isAssessor();
  }

  get isEmptyNewChat(): boolean {
    return this.chatService.messages().length <= 1 && !this.chatService.isLoading();
  }

  get quickPrompts(): string[] {
    if (this.isSystemAdmin) return this.chatService.adminQuickPrompts;
    if (this.isAssessor) return this.chatService.assessorQuickPrompts;
    return this.chatService.userQuickPrompts;
  }

  selectSession(session: AiChatSession) {
    this.chatService.selectSession(session.id);
    this.showHistoryDrawer = false;
    this.scrollToBottom();
  }

  startNewChat() {
    this.chatService.startNewChat();
    this.showHistoryDrawer = false;
    this.scrollToBottom();
  }

  sendQuickPrompt(prompt: string) {
    if (this.chatService.isLoading()) return;
    this.chatService.sendMessage(prompt);
  }

  sendMessage() {
    const text = this.inputMessage.trim();
    if (!text || this.chatService.isLoading()) return;
    this.inputMessage = '';
    this.chatService.sendMessage(text);
  }

  onKeyEnter(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  deleteSession(session: AiChatSession, event: MouseEvent) {
    event.stopPropagation();
    this.chatService.deleteSession(session.id);
  }

  confirmClearAll() {
    this.chatService.clearAllSessions();
    this.showClearModal = false;
    this.showHistoryDrawer = false;
  }

  private scrollToBottom() {
    setTimeout(() => {
      const el = this.messagesContainer?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 50);
  }
}
