import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from './env';
import { AuthService } from './auth.service';
import { AuthResult, User } from './models';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  const user: User = {
    id: 'user-1',
    prenom: 'Awa',
    nom: 'Diop',
    phone: '+221700000001',
    canCreateOrganization: true,
  };
  const authResult: AuthResult = {
    user,
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
  };

  const stubLocalStorage = () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      clear: () => values.clear(),
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, String(value)),
      removeItem: (key: string) => values.delete(key),
    });
  };

  beforeEach(() => {
    stubLocalStorage();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('stores the user and both tokens after login', () => {
    service.login(user.phone, 'password').subscribe();

    const request = http.expectOne(`${API_URL}/auth/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ phone: user.phone, password: 'password' });
    request.flush({ success: true, data: authResult });

    expect(service.user()).toEqual(user);
    expect(service.isLoggedIn()).toBe(true);
    expect(service.accessToken).toBe('access-1');
    expect(service.refreshToken).toBe('refresh-1');
    expect(localStorage.getItem('pw_user')).toBe(JSON.stringify(user));
  });

  it('replaces stored tokens after a refresh response', () => {
    localStorage.setItem('pw_access', 'expired-access');
    localStorage.setItem('pw_refresh', 'refresh-old');

    service.refresh().subscribe();

    const request = http.expectOne(`${API_URL}/auth/refresh-token`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ refreshToken: 'refresh-old' });
    request.flush({
      success: true,
      data: { ...authResult, accessToken: 'access-2', refreshToken: 'refresh-2' },
    });

    expect(service.accessToken).toBe('access-2');
    expect(service.refreshToken).toBe('refresh-2');
  });

  it('clears local auth state and navigates to login on logout', () => {
    localStorage.setItem('pw_access', 'access-1');
    localStorage.setItem('pw_refresh', 'refresh-1');
    localStorage.setItem('pw_user', JSON.stringify(user));
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    service.logout();

    const request = http.expectOne(`${API_URL}/auth/logout`);
    expect(request.request.body).toEqual({ refreshToken: 'refresh-1' });
    request.flush({ success: true });

    expect(service.user()).toBeNull();
    expect(service.accessToken).toBeNull();
    expect(service.refreshToken).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
