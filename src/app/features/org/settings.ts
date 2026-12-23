import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataView } from '../../shared/data-view';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/labels';
import { Organization } from '../../core/models';
import { OrgContext } from '../../core/org-context';
import { ConfirmDialogService } from '../../shared/confirm-dialog';

@Component({
  selector: 'app-org-settings',
  imports: [FormsModule, DataView],
  template: `
    <div class="page-head"><h1>Paramètres de l’organisation</h1></div>
    @if (error()) { <div class="alert">{{ error() }}</div> }
    @if (info()) { <div class="success">{{ info() }}</div> }
    @if (loading()) { <p class="muted">Chargement…</p> }
    @if (organization(); as org) {
      @if (ctx.isAdmin()) {
        <form class="card form-grid" (ngSubmit)="saveOrganization()">
          <h2 class="wide">Informations générales</h2>
          <label>Nom <input name="name" [(ngModel)]="form.name" required minlength="2"></label>
          <label>Type <select name="type" [(ngModel)]="form.type">
            @for (t of organizationTypes; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }
          </select></label>
          <label>Adresse <input name="address" [(ngModel)]="form.address"></label>
          <label>Ville <input name="city" [(ngModel)]="form.city"></label>
          <label>Pays <input name="country" [(ngModel)]="form.country"></label>
          <label>Devise <input name="currency" [(ngModel)]="form.currency" maxlength="3"></label>
          <label class="wide">Description <textarea name="description" rows="3" [(ngModel)]="form.description"></textarea></label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Enregistrer</button></div>
        </form>

        <form class="card form-grid" (ngSubmit)="saveSettings()">
          <h2 class="wide">Notifications et rappels</h2>
          <label class="check"><input type="checkbox" name="partial" [(ngModel)]="settings.allowPartialPayments"> Autoriser les paiements partiels</label>
          <label class="check"><input type="checkbox" name="reminders" [(ngModel)]="settings.autoReminders"> Activer les rappels automatiques</label>
          <label class="check"><input type="checkbox" name="emailNotifications" [(ngModel)]="settings.emailNotifications"> Notifications e-mail</label>
          <label class="check"><input type="checkbox" name="smsNotifications" [(ngModel)]="settings.smsNotifications"> Notifications SMS</label>
          <label class="check"><input type="checkbox" name="whatsappNotifications" [(ngModel)]="settings.whatsappNotifications"> Notifications WhatsApp</label>
          <label>Jours avant l’échéance (séparés par des virgules)
            <input name="reminderDays" [(ngModel)]="reminderDays">
          </label>
          <label>Délai de session (minutes) <input name="sessionTimeout" type="number" min="5" max="480" [(ngModel)]="settings.sessionTimeout"></label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Enregistrer les paramètres</button></div>
        </form>
      } @else {
        <div class="card"><h2>Informations générales</h2><p>{{ org.name }} · {{ org.city || 'Ville non renseignée' }}</p>
          <p class="muted">La modification des paramètres est réservée aux administrateurs de l’organisation.</p></div>
      }

      <div class="card">
        <h2>État de l’organisation</h2>
        <p>Statut : <span class="badge">{{ org.isActive === false ? 'Inactive' : 'Active' }}</span></p>
        @if (ctx.isAdmin()) {
          <button class="btn" (click)="setActive(org.isActive === false)">
            {{ org.isActive === false ? 'Réactiver l’organisation' : 'Désactiver l’organisation' }}
          </button>
        }
      </div>

      @if (ctx.isAdmin()) {
        <div class="card">
          <h2>Solde manuel</h2>
          <p class="muted">À utiliser uniquement pour corriger une erreur de saisie. Les opérations normales doivent passer par les cotisations et dépenses.</p>
          <form class="row" (ngSubmit)="updateWallet()">
            <label>Nouveau solde <input name="currentBalance" type="number" min="0" [(ngModel)]="currentBalance" required></label>
            <button class="btn primary" [disabled]="saving()">Mettre à jour le solde</button>
          </form>
          <button class="btn" (click)="settleWallet()">Solder le portefeuille</button>
        </div>
      }
      @if (stats(); as data) { <div class="card"><h2>Statistiques de l’organisation</h2><app-data-view [data]="data" /></div> }
    }
  `,
})
export class OrgSettings {
  private confirmDialog = inject(ConfirmDialogService);
  organizationId = input.required<string>();
  private api = inject(ApiService);
  ctx = inject(OrgContext);
  organization = signal<Organization | null>(null);
  stats = signal<Record<string, unknown> | null>(null);
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  info = signal('');
  currentBalance = 0;
  reminderDays = '1, 3, 7';
  organizationTypes = [['DAHIRA', 'Dahira'], ['ASSOCIATION', 'Association'], ['TONTINE', 'Tontine'], ['GROUPEMENT', 'Groupement']];
  form = { name: '', type: 'DAHIRA', address: '', city: '', country: '', currency: 'XOF', description: '' };
  settings = {
    allowPartialPayments: false, autoReminders: true, emailNotifications: true, smsNotifications: false,
    whatsappNotifications: false, sessionTimeout: 60,
  };

  constructor() {
    effect(() => { const id = this.organizationId(); this.load(id); });
  }

  private load(id: string) {
    this.loading.set(true); this.error.set('');
    this.api.organization(id).subscribe({
      next: org => {
        this.organization.set(org);
        this.form = { name: org.name, type: org.type, address: org.address ?? '', city: org.city ?? '', country: org.country ?? '', currency: org.currency, description: org.description ?? '' };
        this.currentBalance = org.wallet?.currentBalance ?? 0;
        const settings = org.settings;
        this.settings = {
          allowPartialPayments: settings?.allowPartialPayments ?? false,
          autoReminders: settings?.autoReminders ?? true,
          emailNotifications: settings?.emailNotifications ?? true,
          smsNotifications: settings?.smsNotifications ?? false,
          whatsappNotifications: settings?.whatsappNotifications ?? false,
          sessionTimeout: settings?.sessionTimeout ?? 60,
        };
        this.reminderDays = (settings?.reminderDays ?? [1, 3, 7]).join(', ');
        this.loading.set(false);
      },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
    this.api.organizationStats(id).subscribe({
      next: r => this.stats.set(r), error: e => this.error.set(errMsg(e)),
    });
  }

  saveOrganization() {
    this.saving.set(true); this.error.set('');
    this.api.updateOrganization(this.organizationId(), this.form).subscribe({
      next: () => { this.saving.set(false); this.flash('Organisation mise à jour.'); this.load(this.organizationId()); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  saveSettings() {
    const days = this.reminderDays.split(',').map(value => Number(value.trim())).filter(value => Number.isInteger(value) && value >= 1 && value <= 30);
    if (!days.length) { this.error.set('Saisis au moins un jour de rappel compris entre 1 et 30.'); return; }
    this.saving.set(true); this.error.set('');
    this.api.updateOrganizationSettings(this.organizationId(), { ...this.settings, reminderDays: days }).subscribe({
      next: () => { this.saving.set(false); this.flash('Paramètres enregistrés.'); this.load(this.organizationId()); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  async setActive(active: boolean) {
    const action = active ? 'réactiver' : 'désactiver';
    if (!await this.confirmDialog.confirm(`Confirmer : ${action} cette organisation ?`, `${active ? 'Réactiver' : 'Désactiver'} l’organisation`, active ? 'Réactiver' : 'Désactiver')) return;
    this.api.setOrganizationActive(this.organizationId(), active).subscribe({
      next: () => { this.flash(`Organisation ${active ? 'réactivée' : 'désactivée'}.`); this.load(this.organizationId()); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  async updateWallet() {
    if (!await this.confirmDialog.confirm('Modifier manuellement le solde du portefeuille ?', 'Modifier le solde', 'Modifier')) return;
    this.saving.set(true); this.error.set('');
    this.api.updateOrganizationWallet(this.organizationId(), { currentBalance: Number(this.currentBalance) }).subscribe({
      next: () => { this.saving.set(false); this.flash('Solde mis à jour.'); this.load(this.organizationId()); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  async settleWallet() {
    if (!await this.confirmDialog.confirm('Cette action remet le solde à zéro. Continuer ?', 'Régler le portefeuille', 'Confirmer')) return;
    this.api.settleOrganizationWallet(this.organizationId(), {}).subscribe({
      next: () => { this.flash('Portefeuille soldé.'); this.load(this.organizationId()); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  private flash(message: string) {
    this.info.set(message);
    setTimeout(() => this.info.set(''), 4000);
  }
}
