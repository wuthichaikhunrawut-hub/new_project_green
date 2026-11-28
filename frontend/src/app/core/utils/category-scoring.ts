/** Single source of truth for the per-category weighting formula, mirroring the backend's
 * CategoryScoring.java (greensync-backend-quarkus) and the applicant-facing calculation in
 * features/green-office/form/form.ts (categoryWeights / recalculateAllCategoriesProgress).
 * Any other screen that shows or submits a "total score" out of 100 must use this helper
 * instead of re-deriving its own formula — a raw (unweighted) sum was found independently
 * duplicated in several places and disagreed with this weighted score. */

export const CATEGORY_WEIGHTS: Record<number, number> = {
  1: 25,
  2: 15,
  3: 15,
  4: 15,
  5: 15,
  6: 15,
  7: 10,
};

// Backend never sends a criteria.category_name field (GreenCriteriaMaster only has
// category_number) — any screen that wants a Thai category title must use this map, not a
// "category_name ?? 'หมวดทั่วไป'" fallback, which always resolves to the generic placeholder.
export const CATEGORY_NAMES: Record<number, string> = {
  1: 'หมวดที่ 1 การกำหนดนโยบายและการวางแผน',
  2: 'หมวดที่ 2 การสื่อสารและสร้างจิตสำนึก',
  3: 'หมวดที่ 3 การใช้ทรัพยากรและพลังงาน',
  4: 'หมวดที่ 4 การจัดการของเสีย',
  5: 'หมวดที่ 5 สภาพแวดล้อมและความปลอดภัย',
  6: 'หมวดที่ 6 การจัดซื้อจัดจ้างที่เป็นมิตรกับสิ่งแวดล้อม',
  7: 'หมวดที่ 7 การดำเนินงานเพื่อความต่อเนื่อง',
};

export interface ScoredItem {
  categoryNumber: number | null | undefined;
  score: number | null | undefined;
  maxScore: number | null | undefined;
}

export interface CategoryScoreRow {
  categoryNumber: number;
  name: string;
  weight: number;
  score: number;
  percentage: number;
}

/** Per-category weighted breakdown — same shape/formula as the backend's
 * ReportService.buildCategoryScoreRows, sorted by category number. */
export function weightedCategoryBreakdown(items: ScoredItem[]): CategoryScoreRow[] {
  const sums = new Map<number, { score: number; max: number }>();
  for (const item of items) {
    const cat = item.categoryNumber;
    if (cat === null || cat === undefined) continue;
    const acc = sums.get(cat) ?? { score: 0, max: 0 };
    acc.score += item.score || 0;
    acc.max += item.maxScore || 0;
    sums.set(cat, acc);
  }

  return Array.from(sums.keys())
    .sort((a, b) => a - b)
    .map((cat) => {
      const acc = sums.get(cat)!;
      const weight = CATEGORY_WEIGHTS[cat] ?? 10;
      const score = acc.max > 0 ? Number(((acc.score / acc.max) * weight).toFixed(2)) : 0;
      return {
        categoryNumber: cat,
        name: CATEGORY_NAMES[cat] ?? `หมวดที่ ${cat}`,
        weight,
        score,
        percentage: weight > 0 ? Number(((score / weight) * 100).toFixed(1)) : 0,
      };
    });
}

/** Weighted score per category = (sum of score / sum of max_score within that category) *
 * that category's point weight, summed across categories. Matches form.ts's rounding
 * (round each category to 2 decimals, then round the total to 2 decimals). */
export function weightedCategoryTotal(items: ScoredItem[]): number {
  const total = weightedCategoryBreakdown(items).reduce((sum, row) => sum + row.score, 0);
  return Number(total.toFixed(2));
}
