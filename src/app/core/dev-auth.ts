import { HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { environment } from '../../environments/environment';

const STORAGE_KEY = 'roofing.devUser';
const HEADER = 'X-Dev-User';

/** Dev-mode sign-in: which DevAuth user the API should treat us as. */
@Injectable({ providedIn: 'root' })
export class DevAuth {
  readonly user = signal(DevAuth.read());

  set(key: string) {
    this.user.set(key);
    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch {
      /* storage unavailable: the choice just won't survive a reload */
    }
  }

  private static read(): string {
    const fallback = environment.devUsers[0]?.key ?? 'contractor';
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved && environment.devUsers.some((u) => u.key === saved) ? saved : fallback;
    } catch {
      return fallback;
    }
  }
}

/** Adds X-Dev-User to API calls only (never to blob storage URLs). */
export const devUserInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiBaseUrl + '/api/')) return next(req);
  return next(req.clone({ setHeaders: { [HEADER]: inject(DevAuth).user() } }));
};
