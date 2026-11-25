import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from './api';
import { FileTypeId } from './models';

/** Matches AzureStorage:MaxUploadBytes in the API (100 MB). */
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
};

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,.heic';
export const PDF_ACCEPT = 'application/pdf,.pdf';

function extension(name: string) {
  return name.split('.').pop()?.toLowerCase() ?? '';
}

export function isPdf(file: File) {
  return file.type === 'application/pdf' || extension(file.name) === 'pdf';
}

/** The content type the API accepts for a photo, or null if unsupported. */
export function photoContentType(file: File): string | null {
  if (Object.values(IMAGE_TYPES).includes(file.type)) return file.type;
  return IMAGE_TYPES[extension(file.name)] ?? null; // e.g. HEIC often has an empty file.type
}

/** A reason the file can't be uploaded, or null if it's fine. */
export function checkFile(file: File, kind: 'pdf' | 'photo' | 'any'): string | null {
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > MAX_UPLOAD_BYTES) return `${file.name} is larger than 100 MB.`;
  const pdf = isPdf(file);
  const photo = photoContentType(file) !== null;
  if (kind === 'pdf' && !pdf) return `${file.name} is not a PDF.`;
  if (kind === 'photo' && !photo) return `${file.name} is not a JPEG, PNG, WebP or HEIC photo.`;
  if (kind === 'any' && !pdf && !photo) return `${file.name} must be a PDF or a photo.`;
  return null;
}

/**
 * The API's three-step upload: register the file, PUT the bytes straight to blob
 * storage with the short-lived SAS URL, then confirm.
 */
@Injectable({ providedIn: 'root' })
export class Uploads {
  private readonly api = inject(Api);
  private readonly http = inject(HttpClient);

  async upload(claimId: number, file: File, fileTypeId: FileTypeId): Promise<number> {
    const contentType = isPdf(file) ? 'application/pdf' : photoContentType(file)!;
    const start = await this.api.startUpload(claimId, fileTypeId, file.name, contentType);
    await firstValueFrom(
      this.http.put(start.uploadUrl, file, { headers: start.requiredHeaders, responseType: 'text' }),
    );
    await this.api.completeUpload(claimId, start.claimFileId);
    return start.claimFileId;
  }
}
