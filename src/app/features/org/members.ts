import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { MEMBER_ROLES, MEMBER_STATUS, ROLE_LABELS, errMsg } from '../../core/labels';
import { Member, Pagination } from '../../core/models';
import { OrgContext } from '../../core/org-context';

@Component({
  selector: 'app-members',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <h1>Membres</h1>
      @if (ctx.canManage()) {
        <button class="btn primary" (click)="showForm.set(!showForm())">{{ showForm() ? 'Annuler' : 'Ajouter un membre' }}</button>
      }
    </div>

    @if (showForm()) {
      <form class="card form-grid" (ngSubmit)="add()">
        <label class="wide">Type de membre
          <select name="type" [(ngModel)]="f.memberType">
            <option value="existing">Personne déjà inscrite sur Perle (par téléphone)</option>
            <option value="provisional">Membre provisoire (sans compte)</option>
          </select>
        </label>
        @if (f.memberType === 'existing') {
          <label>Téléphone <input name="phone" [(ngModel)]="f.phone" required></label>
        } @else {
          <label>Prénom <input name="fn" [(ngModel)]="f.firstName" required></label>
          <label>Nom <input name="ln" [(ngModel)]="f.lastName" required></label>
          <label>Téléphone <input name="pp" [(ngModel)]="f.phone" required></label>
          <label>Genre
            <select name="g" [(ngModel)]="f.gender">
              <option value="">Non précisé</option><option value="MALE">Homme</option><option value="FEMALE">Femme</option>
            </select>
          </label>
        }
        <label>Rôle
          <select name="role" [(ngModel)]="f.role">
            @for (r of roles; track r) { <option [value]="r">{{ roleLabel(r) }}</option> }
          </select>
        </label>
        @if (formError()) { <div class="alert wide">{{ formError() }}</div> }
        <div class="wide"><button class="btn primary" [disabled]="saving()">Ajouter</button></div>
      </form>
    }

    <div class="filters">
      <input placeholder="Rechercher (nom, téléphone)…" [(ngModel)]="search" (keyup.enter)="reload()">
      <select [(ngModel)]="status" (ngModelChange)="reload()">
        <option value="">Tous les statuts</option>
        @for (s of statuses; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }
      </select>
      <button class="btn" (click)="reload()">Rechercher</button>
    </div>

    @if (error()) { <div class="alert">{{ error() }}</div> }
    @if (loading()) { <p class="muted">Chargement…</p> }
    @else {
      <div class="card table-wrap">
        <table>
          <thead><tr><th>N°</th><th>Nom</th><th>Téléphone</th><th>Rôle</th><th>Statut</th></tr></thead>
          <tbody>
            @for (m of members(); track m.id) {
              <tr>
                <td>{{ m.memberNumber || '—' }}</td>
                <td>
                  {{ m.displayInfo.firstName }} {{ m.displayInfo.lastName }}
                  @if (m.displayInfo.isProvisional) { <span class="badge">Provisoire</span> }
                </td>
                <td>{{ m.displayInfo.phone }}</td>
                <td>
                  @if (ctx.isAdmin()) {
                    <select [ngModel]="m.role" (ngModelChange)="changeRole(m, $event)">
                      @for (r of roles; track r) { <option [value]="r">{{ roleLabel(r) }}</option> }
                    </select>
                  } @else { {{ roleLabel(m.role) }} }
                </td>
                <td>
                  @if (ctx.isAdmin()) {
                    <select [ngModel]="m.status" (ngModelChange)="changeStatus(m, $event)">
                      @for (s of statuses; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }
                    </select>
                  } @else { <span class="badge" [class]="'st-' + m.status">{{ statusLabel(m.status) }}</span> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted center">Aucun membre trouvé.</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (pagination(); as p) {
        <div class="pager">
          <button class="btn" [disabled]="p.page <= 1" (click)="go(p.page - 1)">Précédent</button>
          <span class="muted">Page {{ p.page }} / {{ p.pages || 1 }} · {{ p.total }} membre(s)</span>
          <button class="btn" [disabled]="p.page >= p.pages" (click)="go(p.page + 1)">Suivant</button>
        </div>
      }
    }
  `,
})
export class Members {
  organizationId = input.required<string>();
  private api = inject(ApiService);
  ctx = inject(OrgContext);
  roles = MEMBER_ROLES;
  statuses = Object.entries(MEMBER_STATUS);
  members = signal<Member[]>([]);
  pagination = signal<Pagination | null>(null);
  loading = signal(true);
  error = signal('');
  showForm = signal(false);
  saving = signal(false);
  formError = signal('');
  search = '';
  status = '';
  page = 1;
  f = { memberType: 'existing', phone: '', firstName: '', lastName: '', gender: '', role: 'MEMBER' };

  constructor() { effect(() => { this.organizationId(); this.page = 1; this.load(); }); }

  roleLabel = (r: string) => ROLE_LABELS[r] ?? r;
  statusLabel = (s: string) => MEMBER_STATUS[s] ?? s;
  reload() { this.page = 1; this.load(); }
  go(p: number) { this.page = p; this.load(); }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.members(this.organizationId(), { page: this.page, limit: 10, search: this.search, status: this.status }).subscribe({
      next: r => { this.members.set(r.members); this.pagination.set(r.pagination); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }

  add() {
    this.saving.set(true);
    this.formError.set('');
    const body = this.f.memberType === 'existing'
      ? { memberType: 'existing', phone: this.f.phone, role: this.f.role }
      : {
          memberType: 'provisional', role: this.f.role,
          provisionalData: {
            firstName: this.f.firstName, lastName: this.f.lastName, phone: this.f.phone,
            ...(this.f.gender ? { gender: this.f.gender } : {}),
          },
        };
    this.api.addMember(this.organizationId(), body).subscribe({
      next: () => {
        this.saving.set(false);
        this.showForm.set(false);
        this.f = { memberType: 'existing', phone: '', firstName: '', lastName: '', gender: '', role: 'MEMBER' };
        this.reload();
      },
      error: e => { this.formError.set(errMsg(e)); this.saving.set(false); },
    });
  }

  changeRole(m: Member, role: string) {
    this.api.setMemberRole(this.organizationId(), m.id, role).subscribe({
      next: () => (m.role = role),
      error: e => { this.error.set(errMsg(e)); this.load(); },
    });
  }

  changeStatus(m: Member, status: string) {
    this.api.setMemberStatus(this.organizationId(), m.id, status).subscribe({
      next: () => (m.status = status as Member['status']),
      error: e => { this.error.set(errMsg(e)); this.load(); },
    });
  }
}
