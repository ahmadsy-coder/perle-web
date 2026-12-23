import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Organization, User } from '../../core/models';
import { OrgList } from './org-list';

describe('OrgList', () => {
  const user: User = {
    id: 'user-1',
    prenom: 'Awa',
    nom: 'Diop',
    phone: '+221700000001',
    canCreateOrganization: true,
  };
  const organization: Organization = {
    id: 'org-1',
    name: 'Dahira Perle',
    type: 'DAHIRA',
    currency: 'XOF',
    userRole: 'ADMIN',
    _count: { members: 8 },
    wallet: { currentBalance: 25000 },
  };
  const api = { organizations: vi.fn(() => of([organization])) };
  const auth = { user: signal<User | null>(user), logout: vi.fn() };

  beforeEach(() => {
    api.organizations.mockReturnValue(of([organization]));
    TestBed.configureTestingModule({
      imports: [OrgList],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: auth },
      ],
    });
  });

  it('loads and displays organizations from the mocked API service', () => {
    const fixture = TestBed.createComponent(OrgList);
    fixture.detectChanges();

    expect(api.organizations).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.orgs()).toEqual([organization]);
    expect(fixture.nativeElement.textContent).toContain('Mes organisations');
    expect(fixture.nativeElement.textContent).toContain('Dahira Perle');
    expect(fixture.nativeElement.textContent).toContain('Awa Diop');
  });
});
