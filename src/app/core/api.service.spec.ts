import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from './env';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let service: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps organization responses to their data payload', () => {
    let result: unknown;
    service.organizations().subscribe((value) => (result = value));

    const request = http.expectOne(`${API_URL}/organizations`);
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      data: [{ id: 'org-1', name: 'Perle', type: 'DAHIRA' }],
    });

    expect(result).toEqual([{ id: 'org-1', name: 'Perle', type: 'DAHIRA' }]);
  });

  it('serializes only defined member query parameters', () => {
    service.members('org-1', {
      page: 2,
      limit: 25,
      search: 'Awa Diop',
      status: undefined,
      role: null,
    }).subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url === `${API_URL}/membership/org-1/members`,
    );
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('25');
    expect(request.request.params.get('search')).toBe('Awa Diop');
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('role')).toBe(false);
    request.flush({
      success: true,
      data: { members: [], pagination: { page: 2, limit: 25, total: 0, pages: 0 } },
    });
  });

  it('propagates backend errors to the caller', () => {
    let status: number | undefined;
    service.organizations().subscribe({
      error: (error) => (status = error.status),
    });

    http.expectOne(`${API_URL}/organizations`).flush(
      { message: 'Service indisponible' },
      { status: 503, statusText: 'Service Unavailable' },
    );

    expect(status).toBe(503);
  });
});
