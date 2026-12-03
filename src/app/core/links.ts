/**
 * Turns what someone pasted into a full web address, or null if it isn't one. Adds https:// when
 * the scheme is missing ("drive.google.com/..."); refuses anything but http/https, so a link can't
 * run script (javascript:) or point at the viewer's own machine (file:). The API checks again.
 */
export function normalizeUrl(input: string): string | null {
  let s = input.trim();
  if (!s || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  try {
    const url = new URL(s);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
    return s.length <= 2000 ? s : null;
  } catch {
    return null;
  }
}

/** What to show for a link: its label, or the site and path ("drive.google.com/file/d/…"). */
export function linkText(link: { url: string; label: string | null }): string {
  if (link.label?.trim()) return link.label.trim();
  try {
    const u = new URL(link.url);
    const path = u.pathname === '/' ? '' : u.pathname;
    const text = u.hostname.replace(/^www\./, '') + path;
    return text.length > 60 ? `${text.slice(0, 57)}…` : text;
  } catch {
    return link.url;
  }
}

/** The site a link goes to, shown under its label. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
