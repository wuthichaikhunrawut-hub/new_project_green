import { ThaiDatePipe } from './thai-date-pipe';

describe('ThaiDatePipe', () => {
  const pipe = new ThaiDatePipe();

  it('create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('formats dates in Asia/Bangkok timezone with Buddhist Era year', () => {
    // 2026-12-22T17:00:00Z is 2026-12-23 00:00:00+07:00 (must not shift back to Dec 22)
    expect(pipe.transform('2026-12-22T17:00:00Z')).toBe('23 ธ.ค. 2569');
    expect(pipe.transform('2026-12-23T16:59:59Z')).toBe('23 ธ.ค. 2569');
    expect(pipe.transform('2025-06-15T05:00:00Z')).toBe('15 มิ.ย. 2568');
  });

  it('returns "-" for empty or invalid values', () => {
    expect(pipe.transform(undefined)).toBe('-');
    expect(pipe.transform(null)).toBe('-');
    expect(pipe.transform('not-a-date')).toBe('-');
  });
});
