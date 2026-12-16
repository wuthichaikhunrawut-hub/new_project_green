import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import { ExecutiveService } from '../services/executive.service';
import { GreenOfficeService } from '../../../core/services/green-office.service';

interface CategoryAuditRow {
  categoryNumber: number;
  name: string;
  gotScore: number;
  maxScore: number;
  percent: number;
  completedItems: number;
  totalItems: number;
  statusLabel: string;
  barColor: string;
}

const CATEGORY_NAMES: Record<number, string> = {
  1: 'หมวดที่ 1: การกำหนดนโยบาย การวางแผนการดำเนินงาน และการปรับปรุงอย่างต่อเนื่อง',
  2: 'หมวดที่ 2: การสื่อสารและสร้างจิตสำนึก',
  3: 'หมวดที่ 3: การใช้ทรัพยากรและพลังงาน',
  4: 'หมวดที่ 4: การจัดการของเสีย',
  5: 'หมวดที่ 5: สภาพแวดล้อมและความปลอดภัย',
  6: 'หมวดที่ 6: การจัดซื้อและจัดจ้าง',
  7: 'หมวดที่ 7: หมวดเพิ่มเติม',
};

@Component({
  selector: 'app-executive-audit-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './audit-summary.html',
  styleUrls: ['./audit-summary.css'],
})
export class ExecutiveAuditSummaryComponent implements OnInit {
  private executiveService = inject(ExecutiveService);
  private greenOfficeService = inject(GreenOfficeService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);
  private destroyRef = inject(DestroyRef);

  categories: CategoryAuditRow[] = [];
  overallPercent = 0;
  totalGotScore = 0;
  totalMaxScore = 0;
  totalCompletedItems = 0;
  totalItems = 0;
  isLoading = true;
  orgName = '';

  get overallLevelLabel(): string {
    if (this.overallPercent >= 90) return 'ระดับดีเยี่ยม (เหรียญทอง)';
    if (this.overallPercent >= 80) return 'ระดับดีมาก (เหรียญเงิน)';
    if (this.overallPercent >= 60) return 'ระดับดี (เหรียญทองแดง)';
    return 'อยู่ระหว่างปรับปรุง (ต่ำกว่าเกณฑ์ 60%)';
  }

  get overallBadgeStyle(): { bg: string; color: string; border: string } {
    if (this.overallPercent >= 90) return { bg: '#fef3c7', color: '#b45309', border: '#fde68a' };
    if (this.overallPercent >= 80) return { bg: '#ecfdf5', color: '#047857', border: '#d1fae5' };
    if (this.overallPercent >= 60) return { bg: '#f0f9ff', color: '#0369a1', border: '#bae6fd' };
    return { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' };
  }

  ngOnInit() {
    this.loadAuditSummary();
  }

  loadAuditSummary() {
    if (!isPlatformBrowser(this.platformId)) {
      this.isLoading = false;
      return;
    }
    this.isLoading = true;
    this.cdr.detectChanges();

    forkJoin({
      dashboard: this.executiveService.getDashboard().pipe(catchError(() => of(null))),
      criteria: this.greenOfficeService.getCriteriaList().pipe(catchError(() => of([]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ dashboard, criteria }) => {
          this.orgName = dashboard?.orgName || '';
          const list = Array.isArray(criteria) ? criteria : [];

          const catMap = new Map<
            number,
            { got: number; max: number; completed: number; total: number }
          >();

          for (const item of list) {
            const catNum = Number(item.category_number || 0);
            if (!catNum) continue;
            const entry = catMap.get(catNum) || { got: 0, max: 0, completed: 0, total: 0 };
            entry.got += Number(item.current_score || 0);
            entry.max += Number(item.max_score || 0);
            entry.total += 1;
            if (Number(item.current_score || 0) > 0) {
              entry.completed += 1;
            }
            catMap.set(catNum, entry);
          }

          this.categories = Array.from(catMap.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([catNum, v]) => {
              const pct = v.max > 0 ? Math.round((v.got / v.max) * 100) : 0;
              return {
                categoryNumber: catNum,
                name: CATEGORY_NAMES[catNum] || `หมวดที่ ${catNum}`,
                gotScore: Math.round(v.got * 10) / 10,
                maxScore: Math.round(v.max * 10) / 10,
                percent: pct,
                completedItems: v.completed,
                totalItems: v.total,
                statusLabel:
                  pct >= 80 ? 'แข็งแกร่ง' : pct >= 60 ? 'ผ่านเกณฑ์' : 'ควรเร่งปรับปรุง',
                barColor: pct >= 80 ? '#059669' : pct >= 60 ? '#0ea5e9' : '#f59e0b',
              };
            });

          this.totalGotScore =
            Math.round(this.categories.reduce((s, c) => s + c.gotScore, 0) * 10) / 10;
          this.totalMaxScore =
            Math.round(this.categories.reduce((s, c) => s + c.maxScore, 0) * 10) / 10;
          this.totalCompletedItems = this.categories.reduce((s, c) => s + c.completedItems, 0);
          this.totalItems = this.categories.reduce((s, c) => s + c.totalItems, 0);
          this.overallPercent =
            this.totalMaxScore > 0
              ? Math.round((this.totalGotScore / this.totalMaxScore) * 100)
              : 0;

          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to load audit summary', err);
          this.isLoading = false;
          this.cdr.detectChanges();
        },
      });
  }
}
