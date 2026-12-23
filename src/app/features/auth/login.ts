import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/labels';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <main class="auth-page">
      <form class="card auth-card" (ngSubmit)="submit()">
        <h1>Perle</h1>
        <p class="muted">Connecte-toi pour gérer ta structure.</p>
        @if (error()) { <div class="alert">{{ error() }}</div> }
        @if (notice) { <div class="success" role="status">{{ notice }}</div> }
        <label>Téléphone
          <input name="phone" [(ngModel)]="phone" required minlength="9" autocomplete="tel" placeholder="77 000 00 00">
        </label>
        <label>Mot de passe
          <input name="password" type="password" [(ngModel)]="password" required autocomplete="current-password">
        </label>
        <button class="btn primary" [disabled]="loading() || !phone || !password">
          {{ loading() ? 'Connexion…' : 'Se connecter' }}
        </button>
        <p class="muted center">Pas encore de compte ? <a routerLink="/inscription">Créer un compte</a></p>
      </form>
    </main>
  `,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  phone = '';
  password = '';
  loading = signal(false);
  error = signal('');
  notice = typeof history !== 'undefined' ? String(history.state?.notice ?? '') : '';

  submit() {
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.phone.trim(), this.password).subscribe({
      next: () => this.router.navigateByUrl('/organisations'),
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }
}
