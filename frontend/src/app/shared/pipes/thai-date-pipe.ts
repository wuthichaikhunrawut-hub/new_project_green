import { Pipe, PipeTransform } from '@angular/core';

const THAI_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const BANGKOK_PARTS_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Bangkok',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

@Pipe({
  name: 'thaiDate',
  standalone: true,
})
export class ThaiDatePipe implements PipeTransform {
  transform(value: string | Date | undefined | null): string {
    if (!value) return '-';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';

    const parts = BANGKOK_PARTS_FORMATTER.formatToParts(date);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    const monthIndex = Number(parts.find((p) => p.type === 'month')?.value) - 1;
    const year = Number(parts.find((p) => p.type === 'year')?.value) + 543; // บวก 543 เป็น พ.ศ.

    if (!day || monthIndex < 0 || monthIndex > 11 || Number.isNaN(year)) return '-';
    return `${day} ${THAI_MONTHS[monthIndex]} ${year}`;
  }
}
