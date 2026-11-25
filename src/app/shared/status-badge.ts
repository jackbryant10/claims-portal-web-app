import { Component, computed, input } from '@angular/core';
import { StatusCode } from '../core/models';

/** Badge colours from the mock: New = blue, Review = amber, Awaiting = grey, Signed = green. */
const TONE: Record<StatusCode, string> = {
  Draft: 'Awaiting',
  Submitted: 'New',
  InReview: 'Review',
  InfoRequested: 'Awaiting',
  FindingsSent: 'Signed',
};

@Component({
  selector: 'app-status-badge',
  template: '{{ name() }}',
  host: { '[class]': 'cls()' },
})
export class StatusBadge {
  readonly code = input.required<StatusCode>();
  readonly name = input.required<string>();
  protected readonly cls = computed(() => `badge ${TONE[this.code()] ?? 'Awaiting'}`);
}
