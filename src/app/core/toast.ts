import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

/** The mock's bottom-centre toast. */
@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly snack = inject(MatSnackBar);

  show(message: string) {
    this.snack.open(message, undefined, { duration: 2600, panelClass: 'app-toast' });
  }
}
