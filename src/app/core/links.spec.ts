import { receivedSummary } from '../contractor/claim-status';
import { linkHost, linkText, normalizeUrl } from './links';

describe('normalizeUrl', () => {
  it('keeps full web addresses', () => {
    expect(normalizeUrl(' https://drive.google.com/file/d/abc/view ')).toBe('https://drive.google.com/file/d/abc/view');
    expect(normalizeUrl('http://example.com/a.pdf')).toBe('http://example.com/a.pdf');
  });

  it('adds https:// when it was left off', () => {
    expect(normalizeUrl('www.dropbox.com/s/abc/report.pdf')).toBe('https://www.dropbox.com/s/abc/report.pdf');
  });

  it('refuses anything that is not a web link', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('file:///C:/report.pdf')).toBeNull();
    expect(normalizeUrl('mailto:someone@example.com')).toBeNull();
    expect(normalizeUrl('not a link')).toBeNull();
    expect(normalizeUrl('report')).toBeNull();
    expect(normalizeUrl('')).toBeNull();
  });
});

describe('link display', () => {
  it('prefers the label, else shows the site and path', () => {
    expect(linkText({ url: 'https://x.com/a', label: ' Eagle report ' })).toBe('Eagle report');
    expect(linkText({ url: 'https://www.dropbox.com/s/abc/report.pdf', label: null })).toBe('dropbox.com/s/abc/report.pdf');
    expect(linkHost('https://www.dropbox.com/s/abc')).toBe('dropbox.com');
  });
});

describe('receivedSummary', () => {
  it('only mentions the Eagle report and links when there are some', () => {
    expect(receivedSummary(false, 3, 0)).toBe('Estimate and 3 photos received');
    expect(receivedSummary(true, 1, 2)).toBe('Eagle report, estimate, 1 photo and 2 links received');
  });
});
