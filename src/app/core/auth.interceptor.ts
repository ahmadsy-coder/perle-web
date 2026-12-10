import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const isAuthUrl = (url: string) => /\/auth\/(login|register|refresh-token|logout)/.test(url);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const withToken = (r: HttpRequest<unknown>) => {
    const t = auth.accessToken;
    return t && !isAuthUrl(r.url) ? r.clone({ setHeaders: { Authorization: `Bearer ${t}` } }) : r;
  };

  return next(withToken(req)).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthUrl(req.url) || !auth.refreshToken) return throwError(() => err);
      return auth.refresh().pipe(
        switchMap(() => next(withToken(req))),
        catchError(e => {
          auth.clear();
          router.navigateByUrl('/login');
          return throwError(() => e);
        }),
      );
    }),
  );
};
