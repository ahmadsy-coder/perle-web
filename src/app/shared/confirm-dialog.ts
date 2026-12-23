import { Component, Injectable, signal } from '@angular/core';

interface ConfirmOptions {
  message: string;
  title: string;
  confirmLabel: string;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  readonly options = signal<ConfirmOptions | null>(null);
  private resolveDialog: ((confirmed: boolean) => void) | null = null;

  confirm(message: string, title = 'Confirmer cette action', confirmLabel = 'Confirmer'): Promise<boolean> {
    if (this.resolveDialog) this.close(false);
    this.options.set({ message, title, confirmLabel });
    return new Promise(resolve => { this.resolveDialog = resolve; });
  }

  close(confirmed: boolean): void {
    const resolve = this.resolveDialog;
    this.resolveDialog = null;
    this.options.set(null);
    resolve?.(confirmed);
  }
}

@Component({
  selector: 'app-confirm-dialog',
  template: `
    @if (dialog.options(); as options) {
      <div class="modal-bg" (click)="dialog.close(false)" (keydown.escape)="dialog.close(false)">
        <section class="card modal confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title" (click)="$event.stopPropagation()">
          <h2 id="confirm-title">{{ options.title }}</h2>
          <p>{{ options.message }}</p>
          <div class="actions modal-actions">
            <button class="btn" type="button" (click)="dialog.close(false)">Annuler</button>
            <button class="btn primary" type="button" (click)="dialog.close(true)">{{ options.confirmLabel }}</button>
          </div>
        </section>
      </div>
    }
  `,
})
export class ConfirmDialog {
  constructor(readonly dialog: ConfirmDialogService) {}
}
