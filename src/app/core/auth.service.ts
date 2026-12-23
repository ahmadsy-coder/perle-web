import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_URL } from './env';
import { ApiResponse, AuthResult, User } from './models';

const K = { access: 'pw_access', refresh: 'pw_refresh', user: 'pw_user' };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  readonly user = signal<User | null>(this.readUser());
  readonly isLoggedIn = computed(() => !!this.user() && !!this.accessToken);

  get accessToken(): string | null { return localStorage.getItem(K.access); }
  get refreshToken(): string | null { return localStorage.getItem(K.refresh); }

  login(phone: string, password: string): Observable<ApiResponse<AuthResult>> {
    return this.http.post<ApiResponse<AuthResult>>(`${API_URL}/auth/login`, { phone, password })
      .pipe(tap(r => this.store(r.data)));
  }

  register(body: Record<string, unknown>): Observable<ApiResponse<AuthResult>> {
    return this.http.post<ApiResponse<AuthResult>>(`${API_URL}/auth/register`, body)
      .pipe(tap(r => this.store(r.data)));
  }

  refreshCurrentUser(): Observable<ApiResponse<User>> {
    return this.http.get<ApiResponse<User>>(`${API_URL}/auth/me`).pipe(
      tap(r => {
        localStorage.setItem(K.user, JSON.stringify(r.data));
        this.user.set(r.data);
      }),
    );
  }

  refresh(): Observable<ApiResponse<AuthResult>> {
    return this.http.post<ApiResponse<AuthResult>>(`${API_URL}/auth/refresh-token`, { refreshToken: this.refreshToken })
      .pipe(tap(r => this.setTokens(r.data.accessToken, r.data.refreshToken)));
  }

  currentUser(): Observable<ApiResponse<User>> {
    return this.http.get<ApiResponse<User>>(`${API_URL}/auth/me`)
      .pipe(tap(r => {
        localStorage.setItem(K.user, JSON.stringify(r.data));
        this.user.set(r.data);
      }));
  }

  updateProfile(body: Record<string, unknown>): Observable<ApiResponse<User>> {
    return this.http.put<ApiResponse<User>>(`${API_URL}/auth/profile`, body)
      .pipe(tap(r => {
        localStorage.setItem(K.user, JSON.stringify(r.data));
        this.user.set(r.data);
      }));
  }

  revokeAllTokens(): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${API_URL}/auth/revoke-all-tokens`, {});
  }

  setCanCreateOrganization(userId: string, canCreateOrganization: boolean): Observable<ApiResponse<unknown>> {
    return this.http.patch<ApiResponse<unknown>>(`${API_URL}/auth/can-create-org`, { userId, canCreateOrganization });
  }

  logout(): void {
    const refreshToken = this.refreshToken;
    if (refreshToken) {
      this.http.post(`${API_URL}/auth/logout`, { refreshToken }).subscribe({ error: () => {} });
    }
    this.clear();
    this.router.navigateByUrl('/login');
  }

  clear(): void {
    Object.values(K).forEach(k => localStorage.removeItem(k));
    this.user.set(null);
  }

  private store(r: AuthResult): void {
    this.setTokens(r.accessToken, r.refreshToken);
    localStorage.setItem(K.user, JSON.stringify(r.user));
    this.user.set(r.user);
  }

  private setTokens(access: string, refresh: string): void {
    localStorage.setItem(K.access, access);
    localStorage.setItem(K.refresh, refresh);
  }

  private readUser(): User | null {
    try { return JSON.parse(localStorage.getItem(K.user) ?? 'null'); } catch { return null; }
  }
}
