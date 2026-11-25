import { Pipe, PipeTransform } from '@angular/core';

const WHOLE = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const CENTS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });

/** $640 for whole dollars, $640.50 otherwise. */
@Pipe({ name: 'usd' })
export class UsdPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value == null) return '';
    return (Number.isInteger(value) ? WHOLE : CENTS).format(value);
  }
}

export function sumAmounts(items: { amount: number | null }[]): number {
  return items.reduce((s, x) => s + (x.amount ?? 0), 0);
}
