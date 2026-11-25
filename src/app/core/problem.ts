import { HttpErrorResponse } from '@angular/common/http';

/** A user-facing message from an API ProblemDetails response (or any error). */
export function problemMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Could not reach the server. Check your connection and try again.';
    const p = err.error;
    if (p && typeof p === 'object') {
      if (typeof p.detail === 'string' && p.detail) return p.detail;
      if (p.errors && typeof p.errors === 'object') {
        const first = Object.values(p.errors as Record<string, string[]>).flat()[0];
        if (first) return first;
      }
      if (typeof p.title === 'string' && p.title) return p.title;
    }
    if (err.status === 401) return 'Your session has expired. Sign in again.';
    if (err.status === 403) return 'You do not have access to this.';
    if (err.status === 404) return 'Not found.';
  }
  return fallback;
}
