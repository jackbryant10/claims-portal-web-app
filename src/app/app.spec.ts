import { HttpErrorResponse } from '@angular/common/http';
import { runPool } from './core/pool';
import { problemMessage } from './core/problem';
import { checkFile, photoContentType } from './core/uploads';
import { UsdPipe, sumAmounts } from './shared/usd.pipe';

const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });

describe('problemMessage', () => {
  it('prefers the ProblemDetails detail', () => {
    const err = new HttpErrorResponse({ status: 409, error: { title: 'Conflict', detail: 'Already submitted.' } });
    expect(problemMessage(err)).toBe('Already submitted.');
  });

  it('falls back to the first validation error', () => {
    const err = new HttpErrorResponse({ status: 400, error: { title: 'Bad', errors: { claimNumber: ['Required.'] } } });
    expect(problemMessage(err)).toBe('Required.');
  });

  it('explains a network failure', () => {
    expect(problemMessage(new HttpErrorResponse({ status: 0 }))).toContain('reach the server');
  });
});

describe('upload checks', () => {
  it('infers HEIC from the extension when the browser gives no type', () => {
    expect(photoContentType(file('roof.HEIC', ''))).toBe('image/heic');
  });

  it('rejects a non-PDF for a report slot', () => {
    expect(checkFile(file('report.docx', 'application/msword'), 'pdf')).toContain('not a PDF');
    expect(checkFile(file('report.pdf', 'application/pdf'), 'pdf')).toBeNull();
  });

  it('rejects empty files', () => {
    expect(checkFile(file('a.jpg', 'image/jpeg', 0), 'photo')).toContain('empty');
  });
});

describe('money', () => {
  it('formats whole dollars without cents', () => {
    const usd = new UsdPipe();
    expect(usd.transform(640)).toBe('$640');
    expect(usd.transform(640.5)).toBe('$640.50');
  });

  it('treats pricing-pending findings as zero in the total', () => {
    expect(sumAmounts([{ amount: 640 }, { amount: null }, { amount: 10.25 }])).toBe(650.25);
  });
});

describe('runPool', () => {
  it('runs every task and never exceeds the limit', async () => {
    let active = 0;
    let peak = 0;
    const tasks = Array.from({ length: 7 }, () => async () => {
      peak = Math.max(peak, ++active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
    });
    const seen: number[] = [];
    await runPool(tasks, 3, (n) => seen.push(n));
    expect(peak).toBe(3);
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});
