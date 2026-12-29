import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  duration?: number;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private toasts = new BehaviorSubject<Toast[]>([]);
  toasts$ = this.toasts.asObservable();
  private recentShown = new Map<string, number>();
  private readonly dedupeWindowMs = 2000;

  constructor() {}

  show(
    message: string,
    type: Toast['type'] = 'info',
    duration: number = 3000,
    subtitle?: string,
  ) {
    const fullMessage = subtitle ? `${message}: ${subtitle}` : message;
    const key = `${type}:${fullMessage}`;
    const now = Date.now();
    const last = this.recentShown.get(key);
    if (last && now - last < this.dedupeWindowMs) {
      return;
    }
    this.recentShown.set(key, now);

    const id = Math.random().toString(36).substring(2, 9);
    const toast: Toast = { id, message: fullMessage, type, duration };

    this.toasts.next([...this.toasts.getValue(), toast]);

    if (duration > 0) {
      setTimeout(() => {
        this.remove(id);
      }, duration);
    }
  }

  success(message: string, durationOrSubtitle?: number | string) {
    if (typeof durationOrSubtitle === 'string') {
      this.show(message, 'success', 3000, durationOrSubtitle);
    } else {
      this.show(message, 'success', durationOrSubtitle);
    }
  }

  error(message: string, durationOrSubtitle: number | string = 5000) {
    if (typeof durationOrSubtitle === 'string') {
      this.show(message, 'error', 5000, durationOrSubtitle);
    } else {
      this.show(message, 'error', durationOrSubtitle);
    }
  }

  warning(message: string, durationOrSubtitle?: number | string) {
    if (typeof durationOrSubtitle === 'string') {
      this.show(message, 'warning', 3000, durationOrSubtitle);
    } else {
      this.show(message, 'warning', durationOrSubtitle);
    }
  }

  info(message: string, durationOrSubtitle?: number | string) {
    if (typeof durationOrSubtitle === 'string') {
      this.show(message, 'info', 3000, durationOrSubtitle);
    } else {
      this.show(message, 'info', durationOrSubtitle);
    }
  }

  remove(id: string) {
    const current = this.toasts.getValue();
    this.toasts.next(current.filter((t) => t.id !== id));
  }
}
