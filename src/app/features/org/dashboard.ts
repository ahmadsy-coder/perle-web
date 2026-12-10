import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { FcfaPipe } from '../../core/format.pipe';
import { CONTRIB_STATUS, errMsg, label } from '../../core/labels';

interface Kpi { label: string; value: number; icon: string; money: boolean; hint: string }

const MEMBER_KPIS: Record<string, string> = {
  totalDue: 'Total dû', totalPaid: 'Total payé', totalRemaining: 'Reste à payer', overdueAmount: 'En retard',
};

@Component({
  selector: 'app-dashboard',
  imports: [FcfaPipe, DatePipe],
  template: `
    <div class="page-head"><h1>Tableau de bord</h1></div>
    @if (error()) { <div class="alert">{{ error() }}</div> }
    @if (loading()) { <p class="muted">Chargement…</p> }
    @if (data(); as d) {
      <div class="kpis">
        @for (k of kpis(); track k.label) {
          <div class="card kpi">
            <span class="kpi-icon">{{ k.icon }}</span>
            <span class="muted">{{ k.label }}</span>
            <strong>{{ k.money ? (k.value | fcfa) : k.value }}</strong>
            @if (k.hint) { <small class="muted">{{ k.hint }}</small> }
          </div>
        }
      </div>

      @if (wallet(); as w) {
        <div class="card">
          <h3>Trésorerie</h3>
          <div class="row">
            <div>Solde<br><strong>{{ w.currentBalance | fcfa }}</strong></div>
            <div>Entrées<br><strong>{{ w.totalIncome | fcfa }}</strong></div>
            <div>Dépenses<br><strong>{{ w.totalExpenses | fcfa }}</strong></div>
          </div>
        </div>
      }

      @if (revenue().length) {
        <div class="card">
          <h3>Revenus des derniers mois</h3>
          <div class="bars">
            @for (m of revenue(); track m.month) {
              <div class="bar-col">
                <small>{{ m.amount | fcfa }}</small>
                <div class="bar" [style.height.%]="barHeight(m.amount)"></div>
                <small class="muted">{{ m.month }}</small>
              </div>
            }
          </div>
        </div>
      }

      @if (upcoming().length) {
        <div class="card">
          <h3>Mes cotisations à payer</h3>
          <table>
            <thead><tr><th>Plan</th><th>Échéance</th><th>Reste</th><th>Statut</th></tr></thead>
            <tbody>
              @for (c of upcoming(); track c.id) {
                <tr>
                  <td>{{ c.planName }}</td>
                  <td>{{ c.dueDate | date: 'dd/MM/yyyy' }}</td>
                  <td>{{ c.remaining | fcfa }}</td>
                  <td><span class="badge" [class]="'st-' + c.status">{{ statusLabel(c.status) }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
})
export class Dashboard {
  organizationId = input.required<string>();
  private api = inject(ApiService);
  data = signal<any>(null);
  loading = signal(true);
  error = signal('');
  kpis = signal<Kpi[]>([]);
  wallet = signal<any>(null);
  revenue = signal<{ month: string; amount: number }[]>([]);
  upcoming = signal<any[]>([]);
  private max = 1;

  constructor() {
    effect(() => {
      this.loading.set(true);
      this.error.set('');
      this.api.dashboard(this.organizationId()).subscribe({
        next: res => { this.build(res.data); this.loading.set(false); },
        error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
      });
    });
  }

  statusLabel = (s: string) => label(CONTRIB_STATUS, s);
  barHeight = (v: number) => Math.max(4, (v / this.max) * 100);

  private build(d: any) {
    this.data.set(d);
    const kpis: Kpi[] = [];
    for (const [key, v] of Object.entries<any>(d?.kpis ?? {})) {
      if (v && typeof v === 'object') {
        const rem = v.details?.remaining ?? v.details?.totalRemaining;
        kpis.push({
          label: v.label ?? key, value: Number(v.value ?? 0), icon: v.icon ?? '📊',
          money: !!v.currency, hint: rem != null ? `Reste : ${Math.round(rem).toLocaleString('fr-FR')} F CFA` : '',
        });
      } else {
        const money = key in MEMBER_KPIS;
        kpis.push({ label: MEMBER_KPIS[key] ?? key, value: Number(v ?? 0), icon: '💳', money, hint: '' });
      }
    }
    this.kpis.set(kpis);
    const w = d?.financialOverview?.wallet;
    this.wallet.set(w?.exists ? w : null);
    const rev = d?.charts?.monthlyRevenue ?? [];
    this.revenue.set(rev);
    this.max = Math.max(1, ...rev.map((m: any) => m.amount));
    const c = d?.contributions;
    this.upcoming.set([...(c?.overdue ?? []), ...(c?.active ?? [])].slice(0, 8));
  }
}
