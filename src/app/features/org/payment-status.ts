import { Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/labels';

@Component({
  selector: 'app-payment-status',
  imports: [RouterLink],
  template: `
    <div class="page-head"><h1>Paiement Wave</h1></div>
    @if (error()) { <div class="alert">{{ error() }}</div> }
    @if (sessionId()) {
      <div class="card">
        @if (loading()) { <p>Vérification du paiement…</p> }
        @else {
          <p>Statut : <strong>{{ status() || 'En attente de confirmation' }}</strong></p>
          @if (status() === 'COMPLETED') { <div class="success">Paiement confirmé.</div> }
          @else if (status() === 'FAILED') { <div class="alert">Le paiement a échoué. Tu peux réessayer depuis la cotisation ou la dette concernée.</div> }
          @else { <p class="muted">Wave peut prendre quelques instants pour confirmer le paiement.</p> }
        }
        <div class="actions">
          <button class="btn" (click)="check()" [disabled]="loading()">Vérifier à nouveau</button>
          <a class="btn" [routerLink]="['/org', organizationId(), 'cotisations']">Cotisations</a>
          <a class="btn" [routerLink]="['/org', organizationId(), 'finances']">Finances</a>
        </div>
      </div>
    } @else {
      <div class="card">
        <p>Aucune session Wave en attente n’a été trouvée sur cet appareil.</p>
        <a [routerLink]="['/org', organizationId(), 'cotisations']">Retour aux cotisations</a>
      </div>
    }
  `,
})
export class PaymentStatus {
  organizationId = input.required<string>();
  private api = inject(ApiService);
  sessionId = signal('');
  status = signal('');
  loading = signal(false);
  error = signal('');

  constructor() {
    effect(() => {
      const orgId = this.organizationId();
      const sessionId = localStorage.getItem(`pw_wave_${orgId}`) ?? '';
      this.sessionId.set(sessionId);
      if (sessionId) this.check();
    });
  }

  check() {
    const orgId = this.organizationId();
    const sessionId = this.sessionId();
    if (!sessionId) return;
    this.loading.set(true);
    this.error.set('');
    this.api.wavePaymentStatus(orgId, sessionId).subscribe({
      next: result => {
        const status = result['status'];
        this.status.set(typeof status === 'string' ? status : 'UNKNOWN');
        if (status === 'COMPLETED' || status === 'FAILED') {
          localStorage.removeItem(`pw_wave_${orgId}`);
        }
        this.loading.set(false);
      },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }
}
