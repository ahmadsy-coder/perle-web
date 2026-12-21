import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/labels';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, RouterLink],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/organisations">Perle</a>
      <span class="spacer"></span>
      <button class="btn" (click)="auth.logout()">Déconnexion</button>
    </header>
    <main class="container">
      <div class="page-head"><h1>Mon profil</h1><a routerLink="/organisations">Mes organisations</a></div>
      @if (error()) { <div class="alert">{{ error() }}</div> }
      @if (info()) { <div class="success">{{ info() }}</div> }
      <form class="card" (ngSubmit)="saveProfile()">
        <h2>Informations personnelles</h2>
        <div class="row">
          <label>Prénom <input name="prenom" [(ngModel)]="profile.prenom" required minlength="2"></label>
          <label>Nom <input name="nom" [(ngModel)]="profile.nom" required minlength="2"></label>
        </div>
        <label>Téléphone <input name="phone" [(ngModel)]="profile.phone" required></label>
        <label>Email <input name="email" type="email" [ngModel]="profile.email" disabled></label>
        <label>Genre <select name="gender" [(ngModel)]="profile.gender">
          <option value="">Non précisé</option><option value="MALE">Homme</option><option value="FEMALE">Femme</option>
        </select></label>
        <button class="btn primary" [disabled]="saving()">Enregistrer le profil</button>
      </form>

      <form class="card" (ngSubmit)="registerToken()">
        <h2>Notifications push</h2>
        <p class="muted">Enregistre un token Expo depuis ton application mobile, ou révoque les appareils déjà associés au compte.</p>
        <label>Token push <input name="pushToken" [(ngModel)]="pushToken" required></label>
        <div class="row">
          <label>Plateforme <select name="platform" [(ngModel)]="platform"><option value="ios">iOS</option><option value="android">Android</option></select></label>
          <label>Nom de l’appareil <input name="deviceName" [(ngModel)]="deviceName"></label>
        </div>
        <div class="actions">
          <button class="btn primary" [disabled]="saving()">Enregistrer ce token</button>
          <button class="btn" type="button" (click)="revokeToken()" [disabled]="!pushToken">Révoquer ce token</button>
          <button class="btn" type="button" (click)="revokeAllPushTokens()">Révoquer tous les appareils</button>
        </div>
      </form>

      <div class="card">
        <h2>Sécurité</h2>
        <p>Déconnecte le compte de toutes les autres sessions et révoque leurs jetons de renouvellement.</p>
        <button class="btn" (click)="revokeAllSessions()">Déconnecter tous les appareils</button>
      </div>
      @if (auth.user()?.role === 'SUPER_ADMIN') {
        <form class="card form-grid" (ngSubmit)="updateOrganizationPermission()">
          <h2 class="wide">Administration globale</h2>
          <label>ID utilisateur <input name="targetUserId" [(ngModel)]="targetUserId" required></label>
          <label class="check"><input type="checkbox" name="canCreateOrganization" [(ngModel)]="canCreateOrganization"> Autoriser la création d’organisations</label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Mettre à jour l’autorisation</button></div>
        </form>
      }
    </main>
  `,
})
export class Profile {
  auth = inject(AuthService);
  private api = inject(ApiService);
  private router = inject(Router);
  saving = signal(false);
  error = signal('');
  info = signal('');
  profile = { prenom: '', nom: '', phone: '', email: '', gender: '' };
  pushToken = '';
  platform: 'ios' | 'android' = 'android';
  deviceName = '';
  targetUserId = '';
  canCreateOrganization = true;

  constructor() {
    this.auth.currentUser().subscribe({
      next: r => {
        this.profile = {
          prenom: r.data.prenom ?? '', nom: r.data.nom ?? '', phone: r.data.phone ?? '',
          email: r.data.email ?? '', gender: r.data.gender ?? '',
        };
      },
      error: e => this.error.set(errMsg(e)),
    });
  }

  saveProfile() {
    this.saving.set(true); this.error.set('');
    const body: Record<string, unknown> = {
      prenom: this.profile.prenom, nom: this.profile.nom, phone: this.profile.phone,
    };
    if (this.profile.gender) body['gender'] = this.profile.gender;
    if (!this.profile.gender) delete body['gender'];
    this.auth.updateProfile(body).subscribe({
      next: () => { this.saving.set(false); this.flash('Profil mis à jour.'); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  registerToken() {
    this.saving.set(true); this.error.set('');
    this.api.registerPushToken(this.pushToken.trim(), this.platform, this.deviceName || undefined).subscribe({
      next: () => { this.saving.set(false); this.flash('Token push enregistré.'); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  revokeToken() {
    this.error.set('');
    this.api.revokePushToken(this.pushToken.trim()).subscribe({
      next: () => this.flash('Token révoqué.'), error: e => this.error.set(errMsg(e)),
    });
  }

  revokeAllPushTokens() {
    if (!confirm('Révoquer les tokens push de tous les appareils ?')) return;
    this.api.revokeAllPushTokens().subscribe({
      next: () => this.flash('Tokens push révoqués.'), error: e => this.error.set(errMsg(e)),
    });
  }

  revokeAllSessions() {
    if (!confirm('Cette action déconnectera toutes les sessions. Continuer ?')) return;
    this.auth.revokeAllTokens().subscribe({
      next: () => { this.auth.clear(); this.router.navigateByUrl('/login'); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  updateOrganizationPermission() {
    this.saving.set(true); this.error.set('');
    this.auth.setCanCreateOrganization(this.targetUserId.trim(), this.canCreateOrganization).subscribe({
      next: () => { this.saving.set(false); this.flash('Autorisation mise à jour.'); this.targetUserId = ''; },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  private flash(message: string) {
    this.info.set(message);
    setTimeout(() => this.info.set(''), 4000);
  }
}
