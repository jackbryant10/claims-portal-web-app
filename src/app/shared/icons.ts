import { Component } from '@angular/core';

@Component({
  selector: 'app-file-icon',
  template: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--acc)" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" />
  </svg>`,
  host: { style: 'display:flex;flex:none' },
})
export class FileIcon {}

@Component({
  selector: 'app-check-icon',
  template: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>`,
  host: { style: 'display:flex' },
})
export class CheckIcon {}
