import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/labels';
import { ConfirmDialogService } from '../../shared/confirm-dialog';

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

      <form class="card" (ngSubmit)="changePassword()" #passwordForm="ngForm">
        <h2>Changer mon mot de passe</h2>
        @if (passwordError()) { <div class="alert" role="alert">{{ passwordError() }}</div> }
        <label>Mot de passe actuel
          <div class="password-input"><input name="currentPassword" [type]="showCurrentPassword ? 'text' : 'password'" [(ngModel)]="passwords.current" required autocomplete="current-password"><button class="btn" type="button" (click)="showCurrentPassword = !showCurrentPassword" [attr.aria-pressed]="showCurrentPassword">{{ showCurrentPassword ? 'Masquer' : 'Afficher' }}</button></div>
        </label>
        <label>Nouveau mot de passe
          <div class="password-input"><input name="newPassword" [type]="showNewPassword ? 'text' : 'password'" [(ngModel)]="passwords.next" required autocomplete="new-password"><button class="btn" type="button" (click)="showNewPassword = !showNewPassword" [attr.aria-pressed]="showNewPassword">{{ showNewPassword ? 'Masquer' : 'Afficher' }}</button></div>
        </label>
        <ul class="muted password-rules">
          <li [class.rule-ok]="passwords.next.length >= 8">Au moins 8 caractères</li>
          <li [class.rule-ok]="hasUppercase">Une majuscule</li>
          <li [class.rule-ok]="hasLowercase">Une minuscule</li>
          <li [class.rule-ok]="hasDigit">Un chiffre</li>
        </ul>
        <label>Confirmation du nouveau mot de passe
          <div class="password-input"><input name="confirmPassword" [type]="showConfirmPassword ? 'text' : 'password'" [(ngModel)]="passwords.confirm" required autocomplete="new-password"><button class="btn" type="button" (click)="showConfirmPassword = !showConfirmPassword" [attr.aria-pressed]="showConfirmPassword">{{ showConfirmPassword ? 'Masquer' : 'Afficher' }}</button></div>
        </label>
        @if (passwords.confirm && passwords.confirm !== passwords.next) { <p class="field-error" role="alert">La confirmation ne correspond pas au nouveau mot de passe.</p> }
        <button class="btn primary" [disabled]="passwordSaving() || !passwordForm.valid">{{ passwordSaving() ? 'Modification…' : 'Changer mon mot de passe' }}</button>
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
  private confirmDialog = inject(ConfirmDialogService);
  saving = signal(false);
  error = signal('');
  info = signal('');
  passwordSaving = signal(false);
  passwordError = signal('');
  passwords = { current: '', next: '', confirm: '' };
  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;
  get hasUppercase() { return /[A-Z]/.test(this.passwords.next); }
  get hasLowercase() { return /[a-z]/.test(this.passwords.next); }
  get hasDigit() { return /[0-9]/.test(this.passwords.next); }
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

  changePassword() {
    this.passwordError.set('');
    if (!this.passwords.current) { this.passwordError.set('Saisis ton mot de passe actuel.'); return; }
    if (this.passwords.next.length < 8 || !/[A-Z]/.test(this.passwords.next) || !/[a-z]/.test(this.passwords.next) || !/[0-9]/.test(this.passwords.next)) {
      this.passwordError.set('Le nouveau mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre.'); return;
    }
    if (this.passwords.next !== this.passwords.confirm) { this.passwordError.set('La confirmation ne correspond pas au nouveau mot de passe.'); return; }
    this.passwordSaving.set(true);
    this.api.changePassword(this.passwords.current, this.passwords.next).subscribe({
      next: response => {
        const message = response.message || 'Mot de passe modifié. Reconnecte-toi avec ton nouveau mot de passe.';
        this.auth.clear();
        this.router.navigateByUrl('/login', { state: { notice: message } });
      },
      error: e => {
        const message = e?.status === 400 ? (e.error?.message || 'Les données fournies sont invalides.')
          : e?.status === 401 ? (e.error?.message || 'Mot de passe actuel incorrect ou session expirée.')
          : e?.status === 0 ? "Impossible de joindre l'API. Vérifie ta connexion et réessaie."
          : (e?.error?.message || 'Impossible de modifier le mot de passe. Réessaie.');
        this.passwordError.set(message);
        this.passwordSaving.set(false);
      },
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

  async revokeAllPushTokens() {
    if (!await this.confirmDialog.confirm('Révoquer les tokens push de tous les appareils ?', 'Révoquer les appareils', 'Tout révoquer')) return;
    this.api.revokeAllPushTokens().subscribe({
      next: () => this.flash('Tokens push révoqués.'), error: e => this.error.set(errMsg(e)),
    });
  }

  async revokeAllSessions() {
    if (!await this.confirmDialog.confirm('Cette action déconnectera toutes les sessions. Continuer ?', 'Déconnecter toutes les sessions', 'Déconnecter')) return;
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
