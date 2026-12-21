import { TestBed } from '@angular/core/testing';
import { CanActivateFn, provideRouter, Router, UrlTree } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { authGuard, guestGuard } from './guards';

describe('route guards', () => {
  let router: Router;
  let loggedIn: boolean;

  beforeEach(() => {
    loggedIn = false;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: () => loggedIn } },
      ],
    });
    router = TestBed.inject(Router);
  });

  const runGuard = (guard: CanActivateFn) =>
    TestBed.runInInjectionContext(() =>
      guard(router.routerState.snapshot.root, router.routerState.snapshot),
    );

  it('allows authenticated users through the auth guard', () => {
    loggedIn = true;

    expect(runGuard(authGuard)).toBe(true);
  });

  it('redirects unauthenticated users to login', () => {
    const result = runGuard(authGuard);

    expect(result).toBeInstanceOf(UrlTree);
    if (!(result instanceof UrlTree)) throw new Error('Expected a login UrlTree');
    expect(router.serializeUrl(result)).toBe('/login');
  });

  it('redirects authenticated guests to organizations', () => {
    loggedIn = true;
    const result = runGuard(guestGuard);

    expect(result).toBeInstanceOf(UrlTree);
    if (!(result instanceof UrlTree)) throw new Error('Expected an organizations UrlTree');
    expect(router.serializeUrl(result)).toBe('/organisations');
  });

  it('allows logged-out guests through the guest guard', () => {
    expect(runGuard(guestGuard)).toBe(true);
  });
});
