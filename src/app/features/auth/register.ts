import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/labels';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  template: `
    <main class="auth-page">
      <form class="card auth-card" (ngSubmit)="submit()">
        <h1>Créer un compte</h1>
        @if (error()) { <div class="alert">{{ error() }}</div> }
        <div class="row">
          <label>Prénom <input name="prenom" [(ngModel)]="f.prenom" required minlength="2"></label>
          <label>Nom <input name="nom" [(ngModel)]="f.nom" required minlength="2"></label>
        </div>
        <label>Téléphone <input name="phone" [(ngModel)]="f.phone" required minlength="9" autocomplete="tel"></label>
        <label>Email (facultatif) <input name="email" type="email" [(ngModel)]="f.email"></label>
        <label>Genre
          <select name="gender" [(ngModel)]="f.gender">
            <option value="">Non précisé</option>
            <option value="MALE">Homme</option>
            <option value="FEMALE">Femme</option>
          </select>
        </label>
        <label>Mot de passe
          <input name="password" type="password" [(ngModel)]="f.password" required minlength="8" autocomplete="new-password">
          <small class="muted">8 caractères minimum, avec une majuscule, une minuscule et un chiffre.</small>
        </label>
        <button class="btn primary" [disabled]="loading()">{{ loading() ? 'Création…' : "S'inscrire" }}</button>
        <p class="muted center">Déjà inscrit ? <a routerLink="/login">Se connecter</a></p>
      </form>
    </main>
  `,
})
export class Register {
  private auth = inject(AuthService);
  private router = inject(Router);
  f = { prenom: '', nom: '', phone: '', email: '', gender: '', password: '' };
  loading = signal(false);
  error = signal('');

  submit() {
    this.loading.set(true);
    this.error.set('');
    const body: Record<string, unknown> = { ...this.f };
    if (!this.f.gender) delete body['gender'];
    this.auth.register(body).subscribe({
      next: () => this.router.navigateByUrl('/organisations'),
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }
}
