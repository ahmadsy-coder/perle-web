import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataView } from '../../shared/data-view';
import { ApiService } from '../../core/api.service';
import { FcfaPipe } from '../../core/format.pipe';
import { CONTRIB_STATUS, FREQUENCIES, PAYMENT_METHODS, errMsg, label } from '../../core/labels';
import { Contribution, Member, Pagination, Plan, Totals } from '../../core/models';
import { OrgContext } from '../../core/org-context';
import { ConfirmDialogService } from '../../shared/confirm-dialog';

@Component({
  selector: 'app-contributions',
  imports: [FormsModule, FcfaPipe, DatePipe, DataView],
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
        @if (ctx.canManage()) {
          <select [(ngModel)]="membershipFilter" (ngModelChange)="reload()">
            <option value="">Tous les membres</option>
            @for (m of members(); track m.id) { <option [value]="m.id">{{ m.displayInfo.firstName }} {{ m.displayInfo.lastName }}</option> }
          </select>
          <select [(ngModel)]="planFilter" (ngModelChange)="reload()">
            <option value="">Tous les plans</option>
            @for (p of plans(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }
          </select>
        }
        @if (ctx.canManage()) {
          <input aria-label="Date de début" type="date" [(ngModel)]="startDate" (ngModelChange)="reload()">
          <input aria-label="Date de fin" type="date" [(ngModel)]="endDate" (ngModelChange)="reload()">
        }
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
                @if (ctx.canManage()) { <th>Actions</th> }
              </tr>
            </thead>
            <tbody>
              @for (c of items(); track c.id) {
                <tr>
                  @if (ctx.canManage()) {
                    <td>{{ c.membership?.displayInfo?.firstName }} {{ c.membership?.displayInfo?.lastName }}</td>
                  }
                  <td><button class="btn small" (click)="showContribution(c)">{{ c.contributionPlan?.name }}</button></td>
                  <td>{{ c.dueDate | date: 'dd/MM/yyyy' }}</td>
                  <td>{{ c.amount | fcfa }}</td>
                  <td>{{ c.amountPaid | fcfa }}</td>
                  <td><span class="badge" [class]="'st-' + c.status">{{ statusLabel(c.status) }}</span></td>
                  @if (ctx.canManage()) {
                    <td>
                      @if (c.status !== 'PAID' && c.status !== 'CANCELLED') {
                        <button class="btn small" (click)="openPay(c)">Encaisser</button>
                        <button class="btn small" (click)="payWithWave(c)">Wave</button>
                      }
                      @if (ctx.isAdmin() && c.status !== 'CANCELLED' && c.status !== 'PAID') {
                        <button class="btn small" (click)="cancelContribution(c)">Annuler</button>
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
      @if (contributionDetail(); as c) { <div class="card"><h3>Détail de la cotisation</h3><app-data-view [data]="c" /></div> }
    }

    @if (tab() === 'plans') {
      <div class="page-head">
        <h3>Plans de cotisation</h3>
        <button class="btn primary" (click)="togglePlanForm()">{{ showPlanForm() ? 'Annuler' : 'Nouveau plan' }}</button>
      </div>
      @if (showPlanForm()) {
        <form class="card form-grid" (ngSubmit)="savePlan()">
          <label>Nom <input name="n" [(ngModel)]="pf.name" required minlength="2"></label>
          <label>Fréquence
            <select name="fr" [(ngModel)]="pf.frequency">
              @for (f of frequencies; track f[0]) { <option [value]="f[0]">{{ f[1] }}</option> }
            </select>
          </label>
          <label class="check"><input name="genderPricing" type="checkbox" [(ngModel)]="pf.differentiateByGender"> Montants différents selon le genre</label>
          @if (pf.differentiateByGender) {
            <label>Montant hommes (F CFA) <input name="amountMale" type="number" min="1" [(ngModel)]="pf.amountMale" required></label>
            <label>Montant femmes (F CFA) <input name="amountFemale" type="number" min="1" [(ngModel)]="pf.amountFemale" required></label>
          } @else {
            <label>Montant (F CFA) <input name="am" type="number" min="1" [(ngModel)]="pf.amount" required></label>
          }
          <label>Date de début <input name="sd" type="date" [(ngModel)]="pf.startDate" required></label>
          <label>Date de fin (facultative) <input name="ed" type="date" [(ngModel)]="pf.endDate"></label>
          <label class="wide">Description <textarea name="planDescription" rows="2" [(ngModel)]="pf.description"></textarea></label>
          @if (planError()) { <div class="alert wide">{{ planError() }}</div> }
          <div class="wide actions">
            <button type="button" class="btn" (click)="showPlanForm.set(false); editingPlanId.set(null)">Fermer</button>
            <button class="btn primary" [disabled]="saving()">{{ editingPlanId() ? 'Enregistrer les modifications' : 'Créer le plan' }}</button>
          </div>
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
                  <button class="btn small" (click)="editPlan(p)">Modifier</button>
                  <button class="btn small" (click)="generate(p)" [disabled]="!p.isActive">Générer les cotisations</button>
                  <button class="btn small" (click)="assignToMember(p)">Assigner à un membre</button>
                  <button class="btn small" (click)="showPlanMembers(p)">Suivi des membres</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted center">Aucun plan. Crée le premier !</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (assigningPlan(); as p) {
        <form class="card form-grid" (ngSubmit)="assignPlan()">
          <h3 class="wide">Assigner « {{ p.name }} » à un membre</h3>
          <label class="wide">Membre <select name="assignMember" [(ngModel)]="membershipId" required>
            <option value="">Choisir un membre</option>
            @for (m of members(); track m.id) { <option [value]="m.id">{{ m.displayInfo.firstName }} {{ m.displayInfo.lastName }} · {{ m.displayInfo.phone }}</option> }
          </select></label>
          <div class="wide actions"><button class="btn" type="button" (click)="assigningPlan.set(null)">Fermer</button><button class="btn primary" [disabled]="saving()">Assigner</button></div>
        </form>
      }
      @if (planMemberStatus(); as status) { <div class="card"><h3>Suivi des cotisations pour les membres</h3><app-data-view [data]="status" /></div> }
    }
  `,
})
export class Contributions {
  private confirmDialog = inject(ConfirmDialogService);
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
  members = signal<Member[]>([]);
  assigningPlan = signal<Plan | null>(null);
  planMemberStatus = signal<Record<string, unknown> | null>(null);
  contributionDetail = signal<Contribution | null>(null);
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  info = signal('');
  status = '';
  membershipFilter = '';
  planFilter = '';
  startDate = '';
  endDate = '';
  page = 1;

  paying = signal<Contribution | null>(null);
  payAmount = 0;
  payMethod = 'CASH';
  payError = signal('');
  membershipId = '';

  showPlanForm = signal(false);
  planError = signal('');
  private plansLoaded = false;
  editingPlanId = signal<string | null>(null);
  pf = { name: '', description: '', frequency: 'MONTHLY', amount: 0, amountMale: 0, amountFemale: 0, differentiateByGender: false, startDate: new Date().toISOString().slice(0, 10), endDate: '' };

  constructor() {
    effect(() => {
      const organizationId = this.organizationId();
      this.page = 1;
      this.plansLoaded = false;
      this.plans.set([]);
      this.load();
      this.api.members(organizationId, { page: 1, limit: 100 }).subscribe({
      next: r => this.members.set(r.members),
      error: e => this.error.set(errMsg(e)),
      });
    });
  }

  statusLabel = (s: string) => label(CONTRIB_STATUS, s);
  freqLabel = (f: string) => label(FREQUENCIES, f);
  reload() { this.page = 1; this.load(); }
  go(p: number) { this.page = p; this.load(); }

  load() {
    this.loading.set(true);
    this.error.set('');
    if (this.ctx.canManage() && !this.plansLoaded) this.loadPlans();
    this.api.contributions(this.organizationId(), {
      page: this.page, limit: 10, status: this.status,
      membershipId: this.membershipFilter, contributionPlanId: this.planFilter,
      startDate: this.startDate, endDate: this.endDate,
    }, !this.ctx.canManage()).subscribe({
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

  payWithWave(c: Contribution) {
    this.error.set('');
    const orgId = this.organizationId();
    const returnUrl = `${window.location.origin}/org/${encodeURIComponent(orgId)}/paiement`;
    this.api.initiateWavePayment(orgId, 'CONTRIBUTION', c.id, returnUrl, returnUrl).subscribe({
      next: result => {
        const url = result['paymentUrl'];
        const sessionId = result['waveSessionId'];
        if (typeof url !== 'string' || !url || typeof sessionId !== 'string' || !sessionId) {
          this.error.set('La session Wave a été créée, mais aucune URL de paiement n’a été retournée.');
          return;
        }

        localStorage.setItem(`pw_wave_${orgId}`, sessionId);
        window.location.assign(url);
      },
      error: e => this.error.set(errMsg(e)),
    });
  }

  showContribution(c: Contribution) {
    this.api.contribution(this.organizationId(), c.id).subscribe({
      next: result => this.contributionDetail.set(result),
      error: e => this.error.set(errMsg(e)),
    });
  }

  async cancelContribution(c: Contribution) {
    if (!await this.confirmDialog.confirm('Annuler cette cotisation ?', 'Annuler cette cotisation', 'Confirmer')) return;
    this.api.cancelContribution(this.organizationId(), c.id, '').subscribe({
      next: () => { this.flash('Cotisation annulée.'); this.load(); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  loadPlans() {
    this.api.plans(this.organizationId()).subscribe({
      next: r => { this.plans.set(r.plans); this.plansLoaded = true; },
      error: e => this.error.set(errMsg(e)),
    });
  }

  savePlan() {
    this.saving.set(true);
    this.planError.set('');
    const body = {
      name: this.pf.name,
      description: this.pf.description || undefined,
      frequency: this.pf.frequency,
      amount: this.pf.differentiateByGender ? null : Number(this.pf.amount),
      amountMale: this.pf.differentiateByGender ? Number(this.pf.amountMale) : null,
      amountFemale: this.pf.differentiateByGender ? Number(this.pf.amountFemale) : null,
      differentiateByGender: this.pf.differentiateByGender,
      startDate: this.pf.startDate,
      endDate: this.pf.endDate || null,
      currency: 'XOF',
    };
    const planId = this.editingPlanId();
    const request = planId
      ? this.api.updatePlan(this.organizationId(), planId, body)
      : this.api.createPlan(this.organizationId(), body);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.showPlanForm.set(false);
        this.editingPlanId.set(null);
        this.pf = { name: '', description: '', frequency: 'MONTHLY', amount: 0, amountMale: 0, amountFemale: 0, differentiateByGender: false, startDate: new Date().toISOString().slice(0, 10), endDate: '' };
        this.flash(planId ? 'Plan mis à jour.' : 'Plan créé.');
        this.loadPlans();
      },
      error: e => { this.planError.set(errMsg(e)); this.saving.set(false); },
    });
  }

  editPlan(plan: Plan) {
    this.editingPlanId.set(plan.id);
    this.pf = {
      name: plan.name,
      description: plan.description ?? '',
      frequency: plan.frequency,
      amount: plan.amount ?? 0,
      amountMale: plan.amountMale ?? 0,
      amountFemale: plan.amountFemale ?? 0,
      differentiateByGender: plan.differentiateByGender,
      startDate: plan.startDate.slice(0, 10),
      endDate: plan.endDate?.slice(0, 10) ?? '',
    };
    this.showPlanForm.set(true);
  }

  togglePlanForm() {
    if (this.showPlanForm()) {
      this.showPlanForm.set(false);
      this.editingPlanId.set(null);
      return;
    }
    this.editingPlanId.set(null);
    this.pf = { name: '', description: '', frequency: 'MONTHLY', amount: 0, amountMale: 0, amountFemale: 0, differentiateByGender: false, startDate: new Date().toISOString().slice(0, 10), endDate: '' };
    this.showPlanForm.set(true);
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

  assignToMember(plan: Plan) {
    this.assigningPlan.set(plan);
    this.membershipId = '';
  }

  assignPlan() {
    const plan = this.assigningPlan();
    if (!plan) return;
    this.saving.set(true);
    this.api.assignPlanToMember(this.organizationId(), plan.id, { membershipId: this.membershipId }).subscribe({
      next: () => { this.saving.set(false); this.assigningPlan.set(null); this.flash('Plan assigné au membre.'); this.load(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  showPlanMembers(plan: Plan) {
    this.api.planMemberStatuses(this.organizationId(), plan.id).subscribe({
      next: r => this.planMemberStatus.set(r),
      error: e => this.error.set(errMsg(e)),
    });
  }

  private flash(msg: string) {
    this.info.set(msg);
    setTimeout(() => this.info.set(''), 4000);
  }
}
