import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { FcfaPipe } from '../../core/format.pipe';
import { CONTRIB_STATUS, FREQUENCIES, PAYMENT_METHODS, errMsg, label } from '../../core/labels';
import { Contribution, Pagination, Plan, Totals } from '../../core/models';
import { OrgContext } from '../../core/org-context';

@Component({
  selector: 'app-contributions',
  imports: [FormsModule, FcfaPipe, DatePipe],
  template: `
    <div class="page-head"><h1>Cotisations</h1></div>
    <div class="tabs">
      <button [class.active]="tab() === 'list'" (click)="tab.set('list')">
        {{ ctx.canManage() ? 'Toutes les cotisations' : 'Mes cotisations' }}
      </button>
      @if (ctx.canManage()) {
        <button [class.active]="tab() === 'plans'" (click)="tab.set('plans'); loadPlans()">Plans de cotisation</button>
      }
    </div>
    @if (error()) { <div class="alert">{{ error() }}</div> }
    @if (info()) { <div class="success">{{ info() }}</div> }

    @if (tab() === 'list') {
      <div class="filters">
        <select [(ngModel)]="status" (ngModelChange)="reload()">
          <option value="">Tous les statuts</option>
          @for (s of statuses; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }
        </select>
      </div>
      @if (totals(); as t) {
        <div class="kpis">
          <div class="card kpi"><span class="muted">Total attendu</span><strong>{{ t.totalAmount | fcfa }}</strong></div>
          <div class="card kpi"><span class="muted">Total payé</span><strong>{{ t.totalPaid | fcfa }}</strong></div>
          <div class="card kpi"><span class="muted">Reste à payer</span><strong>{{ t.totalRemaining | fcfa }}</strong></div>
        </div>
      }
      @if (loading()) { <p class="muted">Chargement…</p> }
      @else {
        <div class="card table-wrap">
          <table>
            <thead>
              <tr>
                @if (ctx.canManage()) { <th>Membre</th> }
                <th>Plan</th><th>Échéance</th><th>Montant</th><th>Payé</th><th>Statut</th>
                @if (ctx.canManage()) { <th>Encaisser</th> }
              </tr>
            </thead>
            <tbody>
              @for (c of items(); track c.id) {
                <tr>
                  @if (ctx.canManage()) {
                    <td>{{ c.membership?.displayInfo?.firstName }} {{ c.membership?.displayInfo?.lastName }}</td>
                  }
                  <td>{{ c.contributionPlan?.name }}</td>
                  <td>{{ c.dueDate | date: 'dd/MM/yyyy' }}</td>
                  <td>{{ c.amount | fcfa }}</td>
                  <td>{{ c.amountPaid | fcfa }}</td>
                  <td><span class="badge" [class]="'st-' + c.status">{{ statusLabel(c.status) }}</span></td>
                  @if (ctx.canManage()) {
                    <td>
                      @if (c.status !== 'PAID' && c.status !== 'CANCELLED') {
                        <button class="btn small" (click)="openPay(c)">Encaisser</button>
                      }
                    </td>
                  }
                </tr>
              } @empty {
                <tr><td colspan="7" class="muted center">Aucune cotisation.</td></tr>
              }
            </tbody>
          </table>
        </div>
        @if (pagination(); as p) {
          <div class="pager">
            <button class="btn" [disabled]="p.page <= 1" (click)="go(p.page - 1)">Précédent</button>
            <span class="muted">Page {{ p.page }} / {{ p.pages || 1 }}</span>
            <button class="btn" [disabled]="p.page >= p.pages" (click)="go(p.page + 1)">Suivant</button>
          </div>
        }
      }

      @if (paying(); as c) {
        <div class="modal-bg" (click)="paying.set(null)">
          <form class="card modal" (click)="$event.stopPropagation()" (ngSubmit)="pay()">
            <h3>Encaisser une cotisation</h3>
            <p class="muted">Reste à payer : <strong>{{ c.remainingAmount | fcfa }}</strong></p>
            <label>Montant versé (F CFA) <input name="amt" type="number" min="1" [(ngModel)]="payAmount" required></label>
            <label>Moyen de paiement
              <select name="pm" [(ngModel)]="payMethod">
                @for (m of methods; track m[0]) { <option [value]="m[0]">{{ m[1] }}</option> }
              </select>
            </label>
            @if (payError()) { <div class="alert">{{ payError() }}</div> }
            <div class="row">
              <button type="button" class="btn" (click)="paying.set(null)">Annuler</button>
              <button class="btn primary" [disabled]="saving()">Valider</button>
            </div>
          </form>
        </div>
      }
    }

    @if (tab() === 'plans') {
      <div class="page-head">
        <h3>Plans de cotisation</h3>
        <button class="btn primary" (click)="showPlanForm.set(!showPlanForm())">{{ showPlanForm() ? 'Annuler' : 'Nouveau plan' }}</button>
      </div>
      @if (showPlanForm()) {
        <form class="card form-grid" (ngSubmit)="createPlan()">
          <label>Nom <input name="n" [(ngModel)]="pf.name" required minlength="2"></label>
          <label>Fréquence
            <select name="fr" [(ngModel)]="pf.frequency">
              @for (f of frequencies; track f[0]) { <option [value]="f[0]">{{ f[1] }}</option> }
            </select>
          </label>
          <label>Montant (F CFA) <input name="am" type="number" min="1" [(ngModel)]="pf.amount" required></label>
          <label>Date de début <input name="sd" type="date" [(ngModel)]="pf.startDate" required></label>
          @if (planError()) { <div class="alert wide">{{ planError() }}</div> }
          <div class="wide"><button class="btn primary" [disabled]="saving()">Créer le plan</button></div>
        </form>
      }
      <div class="card table-wrap">
        <table>
          <thead><tr><th>Nom</th><th>Fréquence</th><th>Montant</th><th>Début</th><th>Statut</th><th>Actions</th></tr></thead>
          <tbody>
            @for (p of plans(); track p.id) {
              <tr>
                <td>{{ p.name }}</td>
                <td>{{ freqLabel(p.frequency) }}</td>
                <td>{{ p.amount ?? 0 | fcfa }}</td>
                <td>{{ p.startDate | date: 'dd/MM/yyyy' }}</td>
                <td><span class="badge" [class]="p.isActive ? 'st-PAID' : 'st-CANCELLED'">{{ p.isActive ? 'Actif' : 'Inactif' }}</span></td>
                <td class="actions">
                  <button class="btn small" (click)="toggle(p)">{{ p.isActive ? 'Désactiver' : 'Activer' }}</button>
                  <button class="btn small" (click)="generate(p)" [disabled]="!p.isActive">Générer les cotisations</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted center">Aucun plan. Crée le premier !</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class Contributions {
  organizationId = input.required<string>();
  private api = inject(ApiService);
  ctx = inject(OrgContext);
  tab = signal<'list' | 'plans'>('list');
  statuses = Object.entries(CONTRIB_STATUS);
  methods = Object.entries(PAYMENT_METHODS);
  frequencies = Object.entries(FREQUENCIES);

  items = signal<Contribution[]>([]);
  totals = signal<Totals | null>(null);
  pagination = signal<Pagination | null>(null);
  plans = signal<Plan[]>([]);
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  info = signal('');
  status = '';
  page = 1;

  paying = signal<Contribution | null>(null);
  payAmount = 0;
  payMethod = 'CASH';
  payError = signal('');

  showPlanForm = signal(false);
  planError = signal('');
  pf = { name: '', frequency: 'MONTHLY', amount: 0, startDate: new Date().toISOString().slice(0, 10) };

  constructor() { effect(() => { this.organizationId(); this.page = 1; this.load(); }); }

  statusLabel = (s: string) => label(CONTRIB_STATUS, s);
  freqLabel = (f: string) => label(FREQUENCIES, f);
  reload() { this.page = 1; this.load(); }
  go(p: number) { this.page = p; this.load(); }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.contributions(this.organizationId(), { page: this.page, limit: 10, status: this.status }, !this.ctx.canManage()).subscribe({
      next: r => {
        this.items.set(r.contributions);
        this.totals.set(r.totals ?? null);
        this.pagination.set(r.pagination);
        this.loading.set(false);
      },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }

  openPay(c: Contribution) {
    this.paying.set(c);
    this.payAmount = c.remainingAmount;
    this.payMethod = 'CASH';
    this.payError.set('');
  }

  pay() {
    const c = this.paying();
    if (!c) return;
    this.saving.set(true);
    this.payError.set('');
    const full = this.payAmount >= c.remainingAmount;
    const call = full
      ? this.api.markPaid(this.organizationId(), c.id, this.payAmount, this.payMethod)
      : this.api.partialPayment(this.organizationId(), c.id, this.payAmount, this.payMethod);
    call.subscribe({
      next: () => { this.saving.set(false); this.paying.set(null); this.flash('Paiement enregistré.'); this.load(); },
      error: e => { this.payError.set(errMsg(e)); this.saving.set(false); },
    });
  }

  loadPlans() {
    this.api.plans(this.organizationId()).subscribe({
      next: r => this.plans.set(r.plans),
      error: e => this.error.set(errMsg(e)),
    });
  }

  createPlan() {
    this.saving.set(true);
    this.planError.set('');
    this.api.createPlan(this.organizationId(), {
      name: this.pf.name, frequency: this.pf.frequency, amount: Number(this.pf.amount),
      startDate: this.pf.startDate, differentiateByGender: false, currency: 'XOF',
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.showPlanForm.set(false);
        this.pf = { ...this.pf, name: '', amount: 0 };
        this.flash('Plan créé.');
        this.loadPlans();
      },
      error: e => { this.planError.set(errMsg(e)); this.saving.set(false); },
    });
  }

  toggle(p: Plan) {
    this.api.togglePlan(this.organizationId(), p.id).subscribe({
      next: () => this.loadPlans(),
      error: e => this.error.set(errMsg(e)),
    });
  }

  generate(p: Plan) {
    this.error.set('');
    this.api.generateContributions(this.organizationId(), p.id).subscribe({
      next: () => this.flash(`Cotisations générées pour « ${p.name} ».`),
      error: e => this.error.set(errMsg(e)),
    });
  }

  private flash(msg: string) {
    this.info.set(msg);
    setTimeout(() => this.info.set(''), 4000);
  }
}
