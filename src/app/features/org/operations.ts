import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataView } from '../../shared/data-view';
import { ApiService } from '../../core/api.service';
import { FcfaPipe } from '../../core/format.pipe';
import { errMsg, PAYMENT_METHODS } from '../../core/labels';
import { Debt, Expense, Member, Pagination, Transaction, Wallet } from '../../core/models';
import { OrgContext } from '../../core/org-context';
import { ConfirmDialogService } from '../../shared/confirm-dialog';

type OperationsTab = 'debts' | 'expenses' | 'transactions' | 'wallet' | 'subscription';

@Component({
  selector: 'app-operations',
  imports: [FormsModule, DatePipe, FcfaPipe, DataView],
  template: `
    <div class="page-head"><h1>Finances et services</h1></div>
    <div class="tabs">
      <button [class.active]="tab() === 'debts'" (click)="select('debts')">Dettes</button>
      <button [class.active]="tab() === 'expenses'" (click)="select('expenses')">Dépenses</button>
      <button [class.active]="tab() === 'transactions'" (click)="select('transactions')">Transactions</button>
      <button [class.active]="tab() === 'wallet'" (click)="select('wallet')">Portefeuille</button>
      <button [class.active]="tab() === 'subscription'" (click)="select('subscription')">Abonnement</button>
    </div>
    @if (error()) { <div class="alert">{{ error() }}</div> }
    @if (info()) { <div class="success">{{ info() }}</div> }

    @if (tab() === 'debts') {
      <div class="page-head">
        <h2>Dettes</h2>
        @if (ctx.canManage()) { <button class="btn primary" (click)="showDebtForm.set(!showDebtForm())">Nouvelle dette</button> }
      </div>
      @if (summary(); as s) {
        <div class="kpis">
          <div class="card kpi"><span class="muted">Dettes</span><strong>{{ s['totalDebts'] ?? 0 }}</strong></div>
          <div class="card kpi"><span class="muted">Montant total</span><strong>{{ s['totalAmount'] ?? 0 | fcfa }}</strong></div>
          <div class="card kpi"><span class="muted">Remboursé</span><strong>{{ s['totalPaid'] ?? 0 | fcfa }}</strong></div>
          <div class="card kpi"><span class="muted">À recouvrer</span><strong>{{ s['totalRemaining'] ?? 0 | fcfa }}</strong></div>
        </div>
      }
      @if (showDebtForm()) {
        <form class="card form-grid" (ngSubmit)="createDebt()">
          <label>Membre
            <select name="member" [(ngModel)]="debtForm.membershipId" required>
              <option value="">Choisir un membre</option>
              @for (m of members(); track m.id) { <option [value]="m.id">{{ m.displayInfo.firstName }} {{ m.displayInfo.lastName }} · {{ m.displayInfo.phone }}</option> }
            </select>
          </label>
          <label>Intitulé <input name="title" [(ngModel)]="debtForm.title" required minlength="2"></label>
          <label>Montant initial (F CFA) <input name="amount" type="number" min="1" [(ngModel)]="debtForm.initialAmount" required></label>
          <label>Date limite <input name="due" type="date" [(ngModel)]="debtForm.dueDate"></label>
          <label class="wide">Description <textarea name="description" rows="2" [(ngModel)]="debtForm.description"></textarea></label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Créer la dette</button></div>
        </form>
      }
      <div class="filters">
        <input placeholder="Rechercher une dette…" [(ngModel)]="debtSearch" (keyup.enter)="loadDebts()">
        @if (ctx.canManage()) {
          <select [(ngModel)]="debtMemberFilter" (ngModelChange)="loadDebts()">
            <option value="">Tous les membres</option>
            @for (m of members(); track m.id) { <option [value]="m.id">{{ m.displayInfo.firstName }} {{ m.displayInfo.lastName }}</option> }
          </select>
        }
        <select [(ngModel)]="debtStatus" (ngModelChange)="loadDebts()">
          <option value="">Tous les statuts</option>
          @for (s of debtStatuses; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }
        </select>
        <button class="btn" (click)="loadDebts()">Rechercher</button>
      </div>
      @if (loading()) { <p class="muted">Chargement…</p> }
      @else {
        <div class="card table-wrap"><table>
          <thead><tr><th>Membre</th><th>Dette</th><th>Échéance</th><th>Initial</th><th>Reste</th><th>Statut</th><th>Actions</th></tr></thead>
          <tbody>
            @for (d of debts(); track d.id) {
              <tr>
                <td>{{ d.membership?.displayInfo?.firstName }} {{ d.membership?.displayInfo?.lastName }}</td>
                <td><button class="btn small" (click)="showDebtDetails(d)">{{ d.title }}</button></td><td>{{ d.dueDate ? (d.dueDate | date:'dd/MM/yyyy') : '—' }}</td>
                <td>{{ d.initialAmount | fcfa }}</td><td>{{ d.remainingAmount | fcfa }}</td>
                <td>
                  @if (ctx.canManage() && d.status !== 'CANCELLED' && d.status !== 'PAID') {
                    <select [ngModel]="d.status" (ngModelChange)="changeDebtStatus(d, $event)">
                      @for (s of debtStatuses; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }
                    </select>
                  } @else { <span class="badge">{{ debtLabel(d.status) }}</span> }
                </td>
                <td class="actions">
                  @if (d.status !== 'PAID' && d.status !== 'CANCELLED') {
                    @if (ctx.canManage()) { <button class="btn small" (click)="repayDebt(d)">Rembourser</button> }
                    <button class="btn small" (click)="payWithWave('DEBT', d.id)">Wave</button>
                  }
                  <button class="btn small" (click)="showRepayments(d)">Historique</button>
                  @if (ctx.isAdmin() && d.status !== 'CANCELLED' && d.status !== 'PAID') {
                    <button class="btn small" (click)="cancelDebt(d)">Annuler</button>
                  }
                </td>
              </tr>
            } @empty { <tr><td colspan="7" class="muted center">Aucune dette.</td></tr> }
          </tbody>
        </table></div>
        @if (pagination(); as p) { <div class="pager">
          <button class="btn" [disabled]="p.page <= 1" (click)="go(p.page - 1)">Précédent</button>
          <span class="muted">Page {{ p.page }} / {{ p.pages || 1 }} · {{ p.total }}</span>
          <button class="btn" [disabled]="p.page >= p.pages" (click)="go(p.page + 1)">Suivant</button>
        </div> }
      }
      @if (repaying(); as d) {
        <form class="card form-grid" (ngSubmit)="submitRepayment()">
          <h3 class="wide">Remboursement · {{ d.title }} (reste {{ d.remainingAmount | fcfa }})</h3>
          <label>Montant <input name="repayAmount" type="number" min="1" [max]="d.remainingAmount" [(ngModel)]="repaymentAmount" required></label>
          <label>Moyen de paiement <select name="repayMethod" [(ngModel)]="paymentMethod">
            @for (m of paymentMethods; track m[0]) { <option [value]="m[0]">{{ m[1] }}</option> }
          </select></label>
          <div class="wide actions"><button class="btn" type="button" (click)="repaying.set(null)">Fermer</button><button class="btn primary" [disabled]="saving()">Enregistrer le remboursement</button></div>
        </form>
      }
      @if (debtDetails(); as details) { <div class="card"><h3>Détail de la dette</h3><app-data-view [data]="details" /></div> }
      @if (repaymentHistory(); as history) { <div class="card"><h3>Historique des remboursements</h3><app-data-view [data]="history" /></div> }
    }

    @if (tab() === 'expenses') {
      <div class="page-head"><h2>Dépenses</h2>
        @if (ctx.canManage()) { <button class="btn primary" (click)="showExpenseForm.set(!showExpenseForm())">Nouvelle dépense</button> }
      </div>
      @if (expenseStats(); as stats) { <div class="card"><h3>Statistiques</h3><app-data-view [data]="stats" /></div> }
      @if (showExpenseForm()) {
        <form class="card form-grid" (ngSubmit)="createExpense()">
          <label>Intitulé <input name="expenseTitle" [(ngModel)]="expenseForm.title" required minlength="2"></label>
          <label>Montant (F CFA) <input name="expenseAmount" type="number" min="1" [(ngModel)]="expenseForm.amount" required></label>
          <label>Catégorie <select name="category" [(ngModel)]="expenseForm.category">
            @for (c of expenseCategories; track c[0]) { <option [value]="c[0]">{{ c[1] }}</option> }
          </select></label>
          <label>Date <input name="expenseDate" type="date" [(ngModel)]="expenseForm.expenseDate"></label>
          <label class="wide">Description <textarea name="expenseDescription" rows="2" [(ngModel)]="expenseForm.description"></textarea></label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Créer la dépense</button></div>
        </form>
      }
      <div class="filters">
        <select [(ngModel)]="expenseStatus" (ngModelChange)="loadExpenses()"><option value="">Tous les statuts</option>
          @for (s of expenseStatuses; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }
        </select>
        <select [(ngModel)]="expenseCategory" (ngModelChange)="loadExpenses()"><option value="">Toutes les catégories</option>
          @for (c of expenseCategories; track c[0]) { <option [value]="c[0]">{{ c[1] }}</option> }
        </select>
        <input placeholder="Rechercher…" [(ngModel)]="expenseSearch" (keyup.enter)="loadExpenses()">
        <input aria-label="Début de période" type="date" [(ngModel)]="expenseStartDate" (ngModelChange)="loadExpenses()">
        <input aria-label="Fin de période" type="date" [(ngModel)]="expenseEndDate" (ngModelChange)="loadExpenses()">
        <button class="btn" (click)="loadExpenses()">Actualiser</button>
      </div>
      @if (loading()) { <p class="muted">Chargement…</p> }
      @else { <div class="card table-wrap"><table>
        <thead><tr><th>Date</th><th>Dépense</th><th>Catégorie</th><th>Montant</th><th>Statut</th><th>Actions</th></tr></thead>
        <tbody>
          @for (e of expenses(); track e.id) {
            <tr><td>{{ e.expenseDate | date:'dd/MM/yyyy' }}</td><td><button class="btn small" (click)="showExpense(e)">{{ e.title }}</button></td><td>{{ categoryLabel(e.category) }}</td>
              <td>{{ e.amount | fcfa }}</td><td><span class="badge">{{ expenseLabel(e.status) }}</span></td>
              <td class="actions">
                @if (ctx.isAdmin() && e.status === 'PENDING') {
                  <button class="btn small" (click)="expenseAction(e, 'approve')">Approuver</button>
                  <button class="btn small" (click)="expenseAction(e, 'reject')">Rejeter</button>
                }
                @if (ctx.canManage() && e.status === 'APPROVED') { <button class="btn small" (click)="expenseAction(e, 'pay')">Payer</button> }
                @if (ctx.isAdmin() && e.status !== 'PAID' && e.status !== 'CANCELLED') { <button class="btn small" (click)="expenseAction(e, 'cancel')">Annuler</button> }
              </td>
            </tr>
          } @empty { <tr><td colspan="6" class="muted center">Aucune dépense.</td></tr> }
        </tbody>
      </table></div> }
      @if (expenseDetails(); as details) { <div class="card"><h3>Détail de la dépense</h3><app-data-view [data]="details" /></div> }
    }

    @if (tab() === 'transactions') {
      <div class="page-head"><h2>Transactions</h2>
        @if (ctx.isAdmin()) { <button class="btn" (click)="verifyIntegrity()">Vérifier la cohérence financière</button> }
      </div>
      @if (transactionStats(); as stats) { <div class="card"><h3>Répartition par type</h3><app-data-view [data]="stats" /></div> }
      @if (integrity(); as check) { <div class="card"><h3>Contrôle d’intégrité</h3><app-data-view [data]="check" /></div> }
      <div class="filters">
        <input placeholder="Référence, membre…" [(ngModel)]="transactionSearch" (keyup.enter)="searchTransactions()">
        @if (ctx.canManage()) {
          <select [(ngModel)]="transactionMemberId" (ngModelChange)="loadTransactions()">
            <option value="">Tous les membres</option>
            @for (m of members(); track m.id) { <option [value]="m.id">{{ m.displayInfo.firstName }} {{ m.displayInfo.lastName }}</option> }
          </select>
        }
        <select [(ngModel)]="transactionType" (ngModelChange)="loadTransactions()">
          <option value="">Tous les types</option>
          @for (type of transactionTypes; track type) { <option [value]="type">{{ type }}</option> }
        </select>
        <select [(ngModel)]="transactionStatus" (ngModelChange)="loadTransactions()">
          <option value="">Tous les statuts</option><option value="COMPLETED">Terminées</option><option value="PENDING">En attente</option><option value="FAILED">Échouées</option><option value="REFUNDED">Remboursées</option>
        </select>
        <input aria-label="Début de période des transactions" type="date" [(ngModel)]="transactionStartDate" (ngModelChange)="loadTransactions()">
        <input aria-label="Fin de période des transactions" type="date" [(ngModel)]="transactionEndDate" (ngModelChange)="loadTransactions()">
        <button class="btn" (click)="searchTransactions()">Rechercher</button>
        <button class="btn" (click)="loadTransactions()">Toutes les transactions</button>
      </div>
      @if (loading()) { <p class="muted">Chargement…</p> }
      @else { <div class="card table-wrap"><table>
        <thead><tr><th>Date</th><th>Membre</th><th>Type</th><th>Montant</th><th>Moyen</th><th>Statut</th><th>Référence</th></tr></thead>
        <tbody>@for (t of transactions(); track t.id) {
          <tr><td>{{ t.createdAt | date:'dd/MM/yyyy HH:mm' }}</td>
            <td>{{ t.membership?.displayInfo?.firstName }} {{ t.membership?.displayInfo?.lastName }}</td>
            <td>{{ t.type }}</td><td>{{ t.amount | fcfa }}</td><td>{{ t.paymentMethod || '—' }}</td>
            <td>{{ t.paymentStatus }}</td><td>{{ t.reference || '—' }} <button class="btn small" (click)="showTransaction(t)">Détails</button></td></tr>
        } @empty { <tr><td colspan="7" class="muted center">Aucune transaction.</td></tr> }</tbody>
      </table></div> }
      @if (transactionDetails(); as details) { <div class="card"><h3>Détail de la transaction</h3><app-data-view [data]="details" /></div> }
    }

    @if (tab() === 'wallet') {
      <div class="page-head"><h2>Portefeuille</h2><button class="btn" (click)="loadWallet()">Actualiser</button></div>
      @if (wallet(); as w) { <div class="kpis">
        <div class="card kpi"><span class="muted">Solde actuel</span><strong>{{ w.currentBalance | fcfa }}</strong></div>
        <div class="card kpi"><span class="muted">Revenus</span><strong>{{ w.totalIncome | fcfa }}</strong></div>
        <div class="card kpi"><span class="muted">Dépenses</span><strong>{{ w.totalExpenses | fcfa }}</strong></div>
      </div> }
      @if (walletStats(); as s) { <div class="card"><h3>Statistiques du portefeuille</h3><app-data-view [data]="s" /></div> }
      @if (ctx.canManage()) {
        <form class="card form-grid" (ngSubmit)="reconcileWallet()">
          <h3 class="wide">Rapprochement de caisse</h3>
          <label>Solde physique attendu <input name="expectedBalance" type="number" min="0" [(ngModel)]="expectedBalance" required></label>
          <label>Note <input name="reconcileNote" [(ngModel)]="reconcileNote"></label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Rapprocher le portefeuille</button></div>
        </form>
      }
    }

    @if (tab() === 'subscription') {
      <div class="page-head"><h2>Abonnement et limites</h2><button class="btn" (click)="loadSubscription()">Actualiser</button></div>
      @if (subscription(); as sub) { <div class="card">
        <h3>Abonnement actuel · {{ sub.plan }}</h3>
        <p>Statut : <strong>{{ sub.status }}</strong> · Tarif : {{ sub.price ?? 0 | fcfa }}</p>
        @if (sub.endDate) { <p class="muted">Fin : {{ sub.endDate | date:'dd/MM/yyyy' }}</p> }
        @if (ctx.isAdmin()) {
          <div class="row"><label>Nouveau statut <select [(ngModel)]="subscriptionStatus" name="subStatus">
            @for (s of subscriptionStatuses; track s) { <option [value]="s">{{ s }}</option> }
          </select></label><button class="btn" (click)="setSubscriptionStatus()">Mettre à jour le statut</button></div>
        }
      </div> }
      @if (ctx.isAdmin()) {
        <form class="card form-grid" (ngSubmit)="updateCustomSubscription()">
          <h3 class="wide">Paramètres personnalisés</h3>
          <label>Limite de membres <input name="maxMembers" type="number" min="1" [(ngModel)]="subscriptionForm.maxMembers"></label>
          <label>Prix (F CFA) <input name="subscriptionPrice" type="number" min="0" [(ngModel)]="subscriptionForm.price"></label>
          <label>Devise <input name="subscriptionCurrency" maxlength="3" [(ngModel)]="subscriptionForm.currency"></label>
          <div class="wide"><button class="btn" [disabled]="saving()">Enregistrer les limites</button></div>
        </form>
      }
      @if (usage(); as u) { <div class="card"><h3>Utilisation et recommandations</h3><app-data-view [data]="u" /></div> }
      @if (plans().length) { <div class="grid">
        @for (p of plans(); track planName(p)) {
          <div class="card">
            <h3>{{ planName(p) }}</h3>
            <p>{{ p['displayName'] || p['name'] }} · {{ planPrice(p) | fcfa }}</p>
            @if (ctx.isAdmin()) { <button class="btn small" (click)="changePlan(planName(p))">Choisir ce plan</button> }
          </div>
        }
      </div> }
    }
  `,
})
export class Operations {
  private confirmDialog = inject(ConfirmDialogService);
  organizationId = input.required<string>();
  private api = inject(ApiService);
  ctx = inject(OrgContext);
  tab = signal<OperationsTab>('debts');
  loading = signal(false);
  saving = signal(false);
  error = signal('');
  info = signal('');
  members = signal<Member[]>([]);
  debts = signal<Debt[]>([]);
  expenses = signal<Expense[]>([]);
  transactions = signal<Transaction[]>([]);
  pagination = signal<Pagination | null>(null);
  summary = signal<Record<string, number> | null>(null);
  expenseStats = signal<Record<string, unknown> | null>(null);
  transactionStats = signal<Record<string, unknown> | null>(null);
  integrity = signal<Record<string, unknown> | null>(null);
  wallet = signal<Wallet | null>(null);
  walletStats = signal<Record<string, unknown> | null>(null);
  subscription = signal<{ id: string; plan: string; status: string; price?: number; maxMembers?: number; currency?: string; endDate?: string | null } | null>(null);
  usage = signal<Record<string, unknown> | null>(null);
  plans = signal<Record<string, unknown>[]>([]);
  repaying = signal<Debt | null>(null);
  debtDetails = signal<Debt | null>(null);
  repaymentHistory = signal<Record<string, unknown> | null>(null);
  expenseDetails = signal<Expense | null>(null);
  transactionDetails = signal<Transaction | null>(null);
  showDebtForm = signal(false);
  showExpenseForm = signal(false);
  debtPage = 1;
  debtSearch = '';
  debtStatus = '';
  debtMemberFilter = '';
  expenseStatus = '';
  expenseCategory = '';
  expenseSearch = '';
  expenseStartDate = '';
  expenseEndDate = '';
  transactionSearch = '';
  transactionMemberId = '';
  transactionType = '';
  transactionStatus = '';
  transactionStartDate = '';
  transactionEndDate = '';
  transactionTypes = ['CONTRIBUTION', 'DEBT_REPAYMENT', 'FINE', 'DONATION', 'EXPENSE', 'OTHER'];
  repaymentAmount = 0;
  paymentMethod = 'CASH';
  expectedBalance = 0;
  reconcileNote = '';
  subscriptionStatus = 'ACTIVE';
  subscriptionForm = { maxMembers: 50, price: 0, currency: 'XOF' };
  debtForm = { membershipId: '', title: '', initialAmount: 0, dueDate: '', description: '' };
  expenseForm = { title: '', amount: 0, category: 'OTHER', expenseDate: new Date().toISOString().slice(0, 10), description: '' };
  paymentMethods = Object.entries(PAYMENT_METHODS);
  debtStatuses = [['ACTIVE', 'Active'], ['PARTIALLY_PAID', 'Partiellement remboursée'], ['PAID', 'Payée'], ['OVERDUE', 'En retard'], ['CANCELLED', 'Annulée']];
  expenseStatuses = [['PENDING', 'En attente'], ['APPROVED', 'Approuvée'], ['REJECTED', 'Rejetée'], ['PAID', 'Payée'], ['CANCELLED', 'Annulée']];
  expenseCategories = [['EVENT', 'Événement'], ['SOCIAL', 'Social'], ['ADMINISTRATIVE', 'Administratif'], ['MAINTENANCE', 'Maintenance'], ['DONATION', 'Don'], ['INVESTMENT', 'Investissement'], ['OPERATIONAL', 'Opérationnel'], ['OTHER', 'Autre']];
  subscriptionStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED'];

  constructor() {
    effect(() => {
      this.organizationId();
      this.debtPage = 1;
      this.loadTab();
      this.loadMembers();
    });
  }

  select(tab: OperationsTab) { this.tab.set(tab); this.error.set(''); }
  planName(plan: Record<string, unknown>) { return String(plan['name'] ?? plan['id'] ?? 'Plan'); }
  planPrice(plan: Record<string, unknown>) { return typeof plan['price'] === 'number' ? plan['price'] : 0; }
  debtLabel(status: string) { return this.debtStatuses.find(s => s[0] === status)?.[1] ?? status; }
  expenseLabel(status: string) { return this.expenseStatuses.find(s => s[0] === status)?.[1] ?? status; }
  categoryLabel(category: string) { return this.expenseCategories.find(c => c[0] === category)?.[1] ?? category; }

  private loadTab() {
    if (!this.organizationId()) return;
    if (this.tab() === 'debts') this.loadDebts();
    else if (this.tab() === 'expenses') this.loadExpenses();
    else if (this.tab() === 'transactions') this.loadTransactions();
    else if (this.tab() === 'wallet') this.loadWallet();
    else this.loadSubscription();
  }

  private loadMembers() {
    this.api.members(this.organizationId(), { page: 1, limit: 100 }).subscribe({
      next: r => this.members.set(r.members),
      error: e => this.error.set(errMsg(e)),
    });
  }

  loadDebts() {
    this.loading.set(true); this.error.set('');
    const orgId = this.organizationId();
    this.api.debts(orgId, {
      page: this.debtPage, limit: 10, status: this.debtStatus,
      search: this.debtSearch, membershipId: this.debtMemberFilter,
    }, !this.ctx.canManage()).subscribe({
      next: r => { this.debts.set(r.debts); this.pagination.set(r.pagination); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
    if (this.ctx.canManage()) this.api.debtSummary(orgId).subscribe({
      next: r => this.summary.set(r), error: e => this.error.set(errMsg(e)),
    });
  }

  go(page: number) { this.debtPage = page; this.loadDebts(); }

  createDebt() {
    this.saving.set(true); this.error.set('');
    const body = {
      membershipId: this.debtForm.membershipId, title: this.debtForm.title,
      initialAmount: Number(this.debtForm.initialAmount), description: this.debtForm.description || undefined,
      dueDate: this.debtForm.dueDate ? new Date(this.debtForm.dueDate).toISOString() : undefined,
    };
    this.api.createDebt(this.organizationId(), body).subscribe({
      next: () => { this.saving.set(false); this.showDebtForm.set(false); this.debtForm = { membershipId: '', title: '', initialAmount: 0, dueDate: '', description: '' }; this.flash('Dette créée.'); this.loadDebts(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  repayDebt(debt: Debt) { this.repaying.set(debt); this.repaymentAmount = debt.remainingAmount; this.paymentMethod = 'CASH'; }

  submitRepayment() {
    const debt = this.repaying();
    if (!debt) return;
    this.saving.set(true); this.error.set('');
    this.api.addDebtRepayment(this.organizationId(), debt.id, { amount: Number(this.repaymentAmount), paymentMethod: this.paymentMethod }).subscribe({
      next: () => { this.saving.set(false); this.repaying.set(null); this.flash('Remboursement enregistré.'); this.loadDebts(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  async cancelDebt(debt: Debt) {
    if (!await this.confirmDialog.confirm(`Annuler la dette « ${debt.title} » ?`, 'Annuler cette dette', 'Confirmer')) return;
    this.api.cancelDebt(this.organizationId(), debt.id, '').subscribe({
      next: () => { this.flash('Dette annulée.'); this.loadDebts(); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  changeDebtStatus(debt: Debt, status: string) {
    this.api.updateDebtStatus(this.organizationId(), debt.id, status).subscribe({
      next: () => { this.flash('Statut de la dette mis à jour.'); this.loadDebts(); },
      error: e => { this.error.set(errMsg(e)); this.loadDebts(); },
    });
  }

  showDebtDetails(debt: Debt) {
    this.api.debt(this.organizationId(), debt.id).subscribe({
      next: result => this.debtDetails.set(result),
      error: e => this.error.set(errMsg(e)),
    });
  }

  showRepayments(debt: Debt) {
    this.api.debtRepayments(this.organizationId(), debt.id).subscribe({
      next: result => this.repaymentHistory.set(result), error: e => this.error.set(errMsg(e)),
    });
  }

  payWithWave(type: 'CONTRIBUTION' | 'DEBT', id: string) {
    this.error.set('');
    const orgId = this.organizationId();
    const returnUrl = `${window.location.origin}/org/${encodeURIComponent(orgId)}/paiement`;
    this.api.initiateWavePayment(orgId, type, id, returnUrl, returnUrl).subscribe({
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

  loadExpenses() {
    if (this.expenseSearch.trim().length === 1) {
      this.error.set('La recherche de dépenses doit comporter au moins deux caractères.');
      return;
    }
    this.loading.set(true); this.error.set('');
    this.api.expenses(this.organizationId(), {
      page: 1, limit: 50, status: this.expenseStatus, category: this.expenseCategory,
      search: this.expenseSearch.trim(), startDate: this.expenseStartDate, endDate: this.expenseEndDate,
    }).subscribe({
      next: r => { this.expenses.set(r.expenses); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
    this.api.expenseStats(this.organizationId()).subscribe({
      next: r => this.expenseStats.set(r), error: e => this.error.set(errMsg(e)),
    });
  }

  createExpense() {
    this.saving.set(true); this.error.set('');
    this.api.createExpense(this.organizationId(), { ...this.expenseForm, amount: Number(this.expenseForm.amount) }).subscribe({
      next: () => { this.saving.set(false); this.showExpenseForm.set(false); this.expenseForm = { ...this.expenseForm, title: '', amount: 0, description: '' }; this.flash('Dépense créée.'); this.loadExpenses(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  showExpense(expense: Expense) {
    this.api.expense(this.organizationId(), expense.id).subscribe({
      next: result => this.expenseDetails.set(result), error: e => this.error.set(errMsg(e)),
    });
  }

  expenseAction(expense: Expense, action: 'approve' | 'reject' | 'pay' | 'cancel') {
    let request;
    if (action === 'approve') request = this.api.approveExpense(this.organizationId(), expense.id);
    else if (action === 'reject') request = this.api.rejectExpense(this.organizationId(), expense.id, '');
    else if (action === 'pay') request = this.api.payExpense(this.organizationId(), expense.id, { paymentMethod: 'CASH' });
    else request = this.api.cancelExpense(this.organizationId(), expense.id, '');
    request.subscribe({
      next: () => { this.flash(`Dépense ${action === 'approve' ? 'approuvée' : action === 'pay' ? 'payée' : action === 'reject' ? 'rejetée' : 'annulée'}.`); this.loadExpenses(); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  loadTransactions() {
    this.loading.set(true); this.error.set('');
    this.api.transactions(this.organizationId(), {
      page: 1, limit: 50, type: this.transactionType, paymentStatus: this.transactionStatus,
      membershipId: this.transactionMemberId, startDate: this.transactionStartDate, endDate: this.transactionEndDate,
    }, !this.ctx.canManage()).subscribe({
      next: r => { this.transactions.set(r.transactions); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
    this.api.transactionStats(this.organizationId()).subscribe({
      next: r => this.transactionStats.set(r), error: e => this.error.set(errMsg(e)),
    });
  }

  searchTransactions() {
    const term = this.transactionSearch.trim();
    if (term.length < 2) { this.error.set('Saisis au moins deux caractères pour rechercher.'); return; }
    this.loading.set(true); this.error.set('');
    this.api.searchTransactions(this.organizationId(), term).subscribe({
      next: response => { this.transactions.set(response.results); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }

  showTransaction(transaction: Transaction) {
    this.api.transaction(this.organizationId(), transaction.id).subscribe({
      next: result => this.transactionDetails.set(result), error: e => this.error.set(errMsg(e)),
    });
  }

  verifyIntegrity() {
    this.api.verifyFinancialIntegrity(this.organizationId()).subscribe({
      next: r => this.integrity.set(r), error: e => this.error.set(errMsg(e)),
    });
  }

  loadWallet() {
    this.loading.set(true); this.error.set('');
    this.api.wallet(this.organizationId()).subscribe({
      next: r => { this.wallet.set(r); this.expectedBalance = r.currentBalance; this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
    this.api.walletStats(this.organizationId()).subscribe({
      next: r => this.walletStats.set(r), error: e => this.error.set(errMsg(e)),
    });
  }

  reconcileWallet() {
    this.saving.set(true); this.error.set('');
    this.api.reconcileWallet(this.organizationId(), { expectedBalance: Number(this.expectedBalance), note: this.reconcileNote || undefined }).subscribe({
      next: () => { this.saving.set(false); this.flash('Portefeuille rapproché.'); this.loadWallet(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  loadSubscription() {
    this.loading.set(true); this.error.set('');
    const orgId = this.organizationId();
    this.api.subscription(orgId).subscribe({
      next: r => {
        this.subscription.set(r);
        this.subscriptionStatus = r.status;
        this.subscriptionForm = { maxMembers: r.maxMembers ?? 50, price: r.price ?? 0, currency: r.currency ?? 'XOF' };
        this.loading.set(false);
      },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
    this.api.subscriptionUsage(orgId).subscribe({
      next: r => this.usage.set(r), error: e => this.error.set(errMsg(e)),
    });
    this.api.subscriptionPlans(orgId).subscribe({
      next: r => this.plans.set(r), error: e => this.error.set(errMsg(e)),
    });
  }

  async changePlan(plan: string) {
    if (!await this.confirmDialog.confirm(`Passer l’organisation au plan ${plan} ?`, 'Changer de forfait', 'Changer de forfait')) return;
    this.api.changeSubscriptionPlan(this.organizationId(), plan).subscribe({
      next: () => { this.flash('Abonnement mis à jour.'); this.loadSubscription(); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  setSubscriptionStatus() {
    this.api.setSubscriptionStatus(this.organizationId(), this.subscriptionStatus).subscribe({
      next: () => { this.flash('Statut de l’abonnement mis à jour.'); this.loadSubscription(); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  updateCustomSubscription() {
    this.saving.set(true); this.error.set('');
    this.api.updateSubscription(this.organizationId(), {
      maxMembers: Number(this.subscriptionForm.maxMembers),
      price: Number(this.subscriptionForm.price),
      currency: this.subscriptionForm.currency,
    }).subscribe({
      next: () => { this.saving.set(false); this.flash('Paramètres d’abonnement mis à jour.'); this.loadSubscription(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  private flash(message: string) {
    this.info.set(message);
    setTimeout(() => this.info.set(''), 4000);
  }
}
