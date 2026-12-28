import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SPREADSHEET_ID, TC_SHEET_MAP } from './tc-sheet-map';

interface RecordedResult {
  tcId: string;
  sheet: string;
  row: number;
  title: string;
  status: 'passed' | 'failed' | 'skipped';
  durationMs: number;
  error?: string;
}

/**
 * Playwright Reporter that maps every test title containing a TC ID
 * (e.g. "TC-SA-001: ...") directly to its Google Sheet row and syncs
 * checkboxes to Local (G:H) or Deploy (I:J) in a single batch call.
 */
class GSheetReporter implements Reporter {
  private results = new Map<string, RecordedResult>();
  private env: 'local' | 'deploy' | 'local_v2' | 'local_v3' =
    process.env['TEST_ENV'] === 'deploy'
      ? 'deploy'
      : process.env['TEST_ENV'] === 'local_v2'
        ? 'local_v2'
        : process.env['TEST_ENV'] === 'local_v3'
          ? 'local_v3'
          : 'local';
  private syncEnabled = process.env['SYNC_GSHEET'] !== '0';

  onBegin(_config: FullConfig, _suite: Suite): void {
    console.log(
      `\n[GSheetReporter] Target env: ${this.env.toUpperCase()} | Auto-sync: ${this.syncEnabled ? 'ON' : 'OFF'}`,
    );
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const match = test.title.match(/\b(TC-(?:SA|OA|AS|EM|EX|PB)-\d{3})\b/);
    if (!match) return;
    const tcId = match[1];
    const target = TC_SHEET_MAP[tcId];
    if (!target) {
      console.warn(`[GSheetReporter] Warning: ${tcId} not found in TC_SHEET_MAP`);
      return;
    }

    const normalizedStatus: 'passed' | 'failed' | 'skipped' =
      result.status === 'passed'
        ? 'passed'
        : result.status === 'skipped'
          ? 'skipped'
          : 'failed';

    this.results.set(tcId, {
      tcId,
      sheet: target.sheet,
      row: target.row,
      title: target.title,
      status: normalizedStatus,
      durationMs: result.duration,
      error: result.error?.message?.split('\n')[0],
    });
  }

  onEnd(_result: FullResult): void {
    const resultsDir = path.resolve(__dirname, 'results');
    fs.mkdirSync(resultsDir, { recursive: true });

    const records = Array.from(this.results.values()).sort((a, b) =>
      a.tcId.localeCompare(b.tcId),
    );
    const passed = records.filter((r) => r.status === 'passed').length;
    const failed = records.filter((r) => r.status === 'failed').length;
    const skipped = records.filter((r) => r.status === 'skipped').length;

    const summaryPath = path.join(resultsDir, 'latest-results.json');
    fs.writeFileSync(
      summaryPath,
      JSON.stringify(
        {
          timestamp: new Date().toISOString(),
          env: this.env,
          spreadsheetId: SPREADSHEET_ID,
          counts: { total: records.length, passed, failed, skipped },
          results: records,
        },
        null,
        2,
      ),
      'utf-8',
    );

    // Local -> G:H | Deploy -> I:J | Local v2 -> K:L | Local v3 -> M:N
    const colRange =
      this.env === 'deploy'
        ? 'I:J'
        : this.env === 'local_v2'
          ? 'K:L'
          : this.env === 'local_v3'
            ? 'M:N'
            : 'G:H';
    const [passCol, failCol] = colRange.split(':');

    const batchOps = records
      .filter((r) => r.status === 'passed' || r.status === 'failed')
      .map((r) => ({
        op: 'write',
        range: `'${r.sheet}'!${passCol}${r.row}:${failCol}${r.row}`,
        data: [[r.status === 'passed', r.status === 'failed']],
      }));

    const batchPath = path.join(resultsDir, 'gsheet-batch.json');
    fs.writeFileSync(batchPath, JSON.stringify(batchOps, null, 2), 'utf-8');

    console.log(
      `\n[GSheetReporter] Summary (${this.env.toUpperCase()}): ${passed} passed, ${failed} failed, ${skipped} skipped (total ${records.length})`,
    );
    console.log(`[GSheetReporter] Saved batch file: ${batchPath}`);

    if (!this.syncEnabled || batchOps.length === 0) {
      return;
    }

    try {
      const output = execFileSync(
        'gsheets',
        ['mutate', 'batch', SPREADSHEET_ID, '-f', batchPath],
        { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] },
      );
      console.log(
        `[GSheetReporter] Synced ${batchOps.length} test results to Google Sheet (${colRange})!\n${output.trim()}`,
      );
    } catch (err: any) {
      console.warn(
        `[GSheetReporter] Could not run 'gsheets' CLI directly (${err?.message || err}).`,
      );
      console.warn(
        `[GSheetReporter] Batch payload is ready at: ${batchPath}\n` +
          `Run via Antigravity or CLI: gsheets mutate batch ${SPREADSHEET_ID} -f "${batchPath}"`,
      );
    }
  }
}

export default GSheetReporter;
