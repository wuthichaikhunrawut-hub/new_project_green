import { DatePipe } from '@angular/common';

// Importing the app config is what main.ts and app.config.server.ts (SSR) both do at start-up;
// it must register the Thai locale data as a side effect.
import './app.config';

describe('Thai locale registration (app.config)', () => {
  const pipe = new DatePipe('en-US');

  it("formats with locale 'th-TH' (executive dashboard) instead of throwing NG0701", () => {
    expect(pipe.transform('2026-12-23T05:00:00Z', 'd MMMM yyyy', '+0700', 'th-TH')).toBe('23 ธันวาคม 2026');
  });

  it("formats with locale 'th' (quota page)", () => {
    expect(pipe.transform('2026-12-23T05:00:00Z', 'd MMM yyyy', '+0700', 'th')).toBe('23 ธ.ค. 2026');
  });
});
