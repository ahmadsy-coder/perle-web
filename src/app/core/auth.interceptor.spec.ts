import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from './env';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { AuthResult } from './models';

describe('authInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let auth: AuthService;
  let router: Router;

  const refreshedAuth: AuthResult = {
    user: { id: 'u1', prenom: 'Awa', nom: 'Diop', phone: '+221700000001', canCreateOrganization: true },
    accessToken: 'access-new',
    refreshToken: 'refresh-new',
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
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('adds the access token to protected requests but not auth requests', () => {
    localStorage.setItem('pw_access', 'access-current');

    client.get(`${API_URL}/organizations`).subscribe();
    const protectedRequest = http.expectOne(`${API_URL}/organizations`);
    expect(protectedRequest.request.headers.get('Authorization')).toBe('Bearer access-current');
    protectedRequest.flush({ success: true, data: [] });

    client.post(`${API_URL}/auth/login`, {}).subscribe();
    const loginRequest = http.expectOne(`${API_URL}/auth/login`);
    expect(loginRequest.request.headers.has('Authorization')).toBe(false);
    loginRequest.flush({ success: true, data: refreshedAuth });
  });

  it('refreshes once after a 401 and retries with the new token', async () => {
    localStorage.setItem('pw_access', 'access-expired');
    localStorage.setItem('pw_refresh', 'refresh-current');
    let response: unknown;
    client.get(`${API_URL}/organizations`).subscribe((value) => (response = value));

    http.expectOne(`${API_URL}/organizations`).flush(
      { message: 'Expired' },
      { status: 401, statusText: 'Unauthorized' },
    );
    const refreshRequest = http.expectOne(`${API_URL}/auth/refresh-token`);
    expect(refreshRequest.request.body).toEqual({ refreshToken: 'refresh-current' });
    refreshRequest.flush({ success: true, data: refreshedAuth });

    const retry = http.expectOne(`${API_URL}/organizations`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-new');
    retry.flush({ success: true, data: [{ id: 'org-1' }] });

    expect(response).toEqual({ success: true, data: [{ id: 'org-1' }] });
    expect(auth.accessToken).toBe('access-new');
    expect(auth.refreshToken).toBe('refresh-new');
  });

  it('clears auth and redirects when token refresh fails', () => {
    localStorage.setItem('pw_access', 'access-expired');
    localStorage.setItem('pw_refresh', 'refresh-invalid');
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    let errorStatus: number | undefined;

    client.get(`${API_URL}/organizations`).subscribe({
      error: (error) => (errorStatus = error.status),
    });
    http.expectOne(`${API_URL}/organizations`).flush(
      {},
      { status: 401, statusText: 'Unauthorized' },
    );
    http.expectOne(`${API_URL}/auth/refresh-token`).flush(
      {},
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(errorStatus).toBe(401);
    expect(auth.accessToken).toBeNull();
    expect(auth.refreshToken).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
