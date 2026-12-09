import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AlertService } from '../services/alert.service';
import { AuthService } from '../services/auth.service';

function detailMessage(err: HttpErrorResponse): string {
  const detail = err.error?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail.map((item: { msg?: string }) => item.msg ?? '').filter(Boolean).join(' · ');
  }
  return err.message || 'Error de red';
}

function isAuthPublic(url: string): boolean {
  return (
    url.startsWith(`${environment.apiUrl}/auth/login`) ||
    url.startsWith(`${environment.apiUrl}/auth/register`)
  );
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const alerts = inject(AlertService);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) {
        return throwError(() => err);
      }

      const message = detailMessage(err);

      if (err.status === 401 && !isAuthPublic(req.url)) {
        auth.logout('Sesión expirada o no autenticado');
        return throwError(() => err);
      }

      if (err.status === 403) {
        if (message.toLowerCase().includes('inactivo')) {
          auth.logout('Usuario inactivo');
        } else if (!isAuthPublic(req.url)) {
          // La pantalla Sin permiso la decide el roleGuard. Un 403 de un
          // listado auxiliar (p. ej. usuarios al abrir Incidentes) no saca al vigilante.
          const text = message || 'No tienes permiso para esta operación';
          alerts.warning(text);
        }
        return throwError(() => err);
      }

      return throwError(() => err);
    }),
  );
};
