import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FcfaPipe } from '../../core/format.pipe';
import { ORG_TYPES, ROLE_LABELS, errMsg } from '../../core/labels';
import { Organization } from '../../core/models';
import { Observable, map } from 'rxjs';

@Component({
  selector: 'app-org-list',
  imports: [FormsModule, RouterLink, FcfaPipe],
  template: `
    <header class="topbar">
      <strong class="brand">Perle</strong>
      <span class="spacer"></span>
      <span class="muted">{{ auth.user()?.prenom }} {{ auth.user()?.nom }}</span>
      <a routerLink="/profil">Profil</a>
      <button class="btn" (click)="auth.logout()">Déconnexion</button>
    </header>
    <main class="container">
      <div class="page-head">
        <h1>Mes organisations</h1>
        @if (auth.user()?.canCreateOrganization) {
          <button class="btn primary" (click)="showForm.set(!showForm())">
            {{ showForm() ? 'Annuler' : 'Nouvelle organisation' }}
          </button>
        }
      </div>
      <div class="filters">
        <input placeholder="Rechercher une organisation…" [(ngModel)]="search" (keyup.enter)="load()">
        <select [(ngModel)]="typeFilter" (ngModelChange)="load()">
          <option value="">Tous les types</option>
          @for (t of types; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }
        </select>
        <button class="btn" (click)="showInactive.set(!showInactive()); load()">
          {{ showInactive() ? 'Organisations actives' : 'Organisations inactives' }}
        </button>
        <button class="btn" (click)="load()">Rechercher</button>
      </div>

      @if (showForm()) {
        <form class="card form-grid" (ngSubmit)="create()">
          <label>Nom <input name="name" [(ngModel)]="f.name" required minlength="2"></label>
          <label>Type
            <select name="type" [(ngModel)]="f.type">
              @for (t of types; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }
            </select>
          </label>
          <label>Ville <input name="city" [(ngModel)]="f.city"></label>
          <label class="wide">Description <textarea name="description" [(ngModel)]="f.description" rows="2"></textarea></label>
          @if (formError()) { <div class="alert wide">{{ formError() }}</div> }
          <div class="wide"><button class="btn primary" [disabled]="saving()">Créer</button></div>
        </form>
      }

      @if (error()) { <div class="alert">{{ error() }}</div> }
      @if (loading()) { <p class="muted">Chargement…</p> }
      @else if (orgs().length === 0 && !error()) {
        <div class="card empty">
          @if (auth.user()?.canCreateOrganization) {
            Tu n'appartiens encore à aucune organisation. Crée la première !
          } @else {
            Tu n'appartiens encore à aucune organisation. Contacte un administrateur pour en créer une.
          }
        </div>
      }
      <div class="grid">
        @for (o of orgs(); track o.id) {
          @if (showInactive()) {
            <article class="card org-card">
              <span class="badge">{{ typeLabel(o.type) }}</span>
              <h3>{{ o.name }}</h3>
              <p class="muted">{{ o.city || '—' }} · {{ o._count?.members ?? 0 }} membre(s)</p>
              @if (o.userRole === 'ADMIN' || o.userRole === 'SUPER_ADMIN') {
                <button class="btn primary" (click)="reactivate(o)">Réactiver</button>
              }
            </article>
          } @else {
            <a class="card org-card" [routerLink]="['/org', o.id, 'tableau-de-bord']">
              <span class="badge">{{ typeLabel(o.type) }}</span>
              <h3>{{ o.name }}</h3>
              <p class="muted">{{ o.city || '—' }} · {{ o._count?.members ?? 0 }} membre(s)</p>
              <p>Solde : <strong>{{ o.wallet?.currentBalance ?? 0 | fcfa }}</strong></p>
              <small class="muted">Ton rôle : {{ roleLabel(o.userRole) }}</small>
            </a>
          }
        }
      </div>
    </main>
  `,
})
export class OrgList {
  private api = inject(ApiService);
  auth = inject(AuthService);
  types = Object.entries(ORG_TYPES);
  orgs = signal<Organization[]>([]);
  loading = signal(true);
  error = signal('');
  showForm = signal(false);
  showInactive = signal(false);
  saving = signal(false);
  formError = signal('');
  search = '';
  typeFilter = '';
  f = { name: '', type: 'DAHIRA', city: '', description: '' };

  constructor() {
    this.load();
    if (this.auth.user()?.canCreateOrganization === undefined) {
      this.auth.refreshCurrentUser().subscribe({
        error: e => this.error.set(errMsg(e)),
      });
    }
  }

  typeLabel = (t: string) => ORG_TYPES[t] ?? t;
  roleLabel = (r: string) => ROLE_LABELS[r] ?? r;

  load() {
    this.loading.set(true);
    this.error.set('');
    const query = { search: this.search.trim(), type: this.typeFilter, page: 1, limit: 50 };
    let request: Observable<Organization[]>;
    if (this.showInactive()) {
      request = this.api.inactiveOrganizations({ page: 1, limit: 50 }).pipe(map(r => r.organizations));
    } else if (this.search.trim() || this.typeFilter) {
      request = this.api.searchOrganizations(query).pipe(map(r => r.organizations));
    } else {
      request = this.api.organizations();
    }
    request.subscribe({
      next: organizations => { this.orgs.set(organizations); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }

  create() {
    if (!this.auth.user()?.canCreateOrganization) return;
    this.saving.set(true);
    this.formError.set('');
    const body: Record<string, unknown> = { name: this.f.name, type: this.f.type, currency: 'XOF', country: 'Sénégal' };
    if (this.f.city) body['city'] = this.f.city;
    if (this.f.description) body['description'] = this.f.description;
    this.api.createOrganization(body).subscribe({
      next: () => {
        this.saving.set(false);
        this.showForm.set(false);
        this.f = { name: '', type: 'DAHIRA', city: '', description: '' };
        this.load();
      },
      error: e => { this.formError.set(errMsg(e)); this.saving.set(false); },
    });
  }

  reactivate(org: Organization) {
    this.api.setOrganizationActive(org.id, true).subscribe({
      next: () => this.load(),
      error: e => this.error.set(errMsg(e)),
    });
  }
}
