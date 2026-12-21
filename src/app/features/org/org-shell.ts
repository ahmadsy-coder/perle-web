import { Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ROLE_LABELS, errMsg } from '../../core/labels';
import { OrgContext } from '../../core/org-context';

@Component({
  selector: 'app-org-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/organisations">Perle</a>
      <span class="spacer"></span>
      <span class="muted">{{ auth.user()?.prenom }} {{ auth.user()?.nom }}</span>
      <a routerLink="/profil">Profil</a>
      <button class="btn" (click)="auth.logout()">Déconnexion</button>
    </header>
    <div class="shell">
      <aside class="sidebar">
        <a routerLink="/organisations" class="back">← Mes organisations</a>
        @if (ctx.org(); as o) {
          <h2>{{ o.name }}</h2>
          <small class="muted">{{ roleLabel(o.userRole) }}</small>
        }
        <nav>
          <a routerLink="tableau-de-bord" routerLinkActive="active">Tableau de bord</a>
          <a routerLink="membres" routerLinkActive="active">Membres</a>
          <a routerLink="cotisations" routerLinkActive="active">Cotisations</a>
          <a routerLink="finances" routerLinkActive="active">Finances et services</a>
          <a routerLink="activites" routerLinkActive="active">Événements et notifications</a>
          <a routerLink="parametres" routerLinkActive="active">Paramètres</a>
        </nav>
      </aside>
      <main class="content">
        @if (error()) { <div class="alert">{{ error() }}</div> }
        @else if (ctx.org()) { <router-outlet /> }
        @else { <p class="muted">Chargement…</p> }
      </main>
    </div>
  `,
})
export class OrgShell {
  organizationId = input.required<string>();
  private api = inject(ApiService);
  auth = inject(AuthService);
  ctx = inject(OrgContext);
  error = signal('');

  constructor() {
    effect(() => {
      const id = this.organizationId();
      this.ctx.org.set(null);
      this.error.set('');
      this.api.organizations().subscribe({
        next: list => {
          const org = list.find(o => o.id === id);
          if (org) this.ctx.org.set(org);
          else this.error.set("Organisation introuvable ou accès refusé.");
        },
        error: e => this.error.set(errMsg(e)),
      });
    });
  }

  roleLabel = (r: string) => ROLE_LABELS[r] ?? r;
}
