import { HttpErrorResponse } from '@angular/common/http';

import { cleanApiDetail } from './password.validators';

/** Mensaje exacto pedido para registro con correo inválido / dominio inexistente. */
export const EMAIL_INVALID_REGISTER_MSG =
  'No se puede registrar con este correo electrónico porque es inválido o no existe';

export const EMAIL_INVALID_CODE = 'EMAIL_INVALID';

function detailPayload(err: HttpErrorResponse): unknown {
  return err.error?.detail ?? err.error;
}

/** True si el API respondió con code EMAIL_INVALID (u hint de correo inválido). */
export function isEmailInvalidError(err: HttpErrorResponse): boolean {
  const detail = detailPayload(err);
  if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
    const code = (detail as { code?: string }).code;
    if (code === EMAIL_INVALID_CODE) {
      return true;
    }
  }
  if (typeof detail === 'string') {
    const lower = detail.toLowerCase();
    return lower.includes('correo') && (lower.includes('inválid') || lower.includes('invalid') || lower.includes('existe'));
  }
  if (Array.isArray(detail)) {
    return detail.some((d: { loc?: unknown[]; type?: string; msg?: string }) => {
      const loc = Array.isArray(d.loc) ? d.loc.join('.') : '';
      return loc.includes('correo') || (d.msg ?? '').toLowerCase().includes('email');
    });
  }
  return false;
}

/** Mensaje de error de registro: EMAIL_INVALID → texto exacto; resto limpio. */
export function registerErrorMessage(err: HttpErrorResponse): string {
  if (isEmailInvalidError(err)) {
    return EMAIL_INVALID_REGISTER_MSG;
  }
  const detail = detailPayload(err);
  if (typeof detail === 'string') {
    return cleanApiDetail(detail) || 'No se pudo registrar';
  }
  if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
    const message = (detail as { message?: string }).message;
    if (typeof message === 'string' && message.trim()) {
      return cleanApiDetail(message);
    }
  }
  if (Array.isArray(detail)) {
    const joined = detail
      .map((d: { msg?: string }) => (d.msg ? cleanApiDetail(d.msg) : ''))
      .filter(Boolean)
      .join(' · ');
    if (joined) {
      return joined;
    }
  }
  if (err.status === 0) {
    return 'No hay conexión con el servidor. Intenta de nuevo.';
  }
  return 'No se pudo registrar';
}

/** Mensaje para PATCH perfil cuando el correo es inválido. */
export function profileEmailErrorMessage(err: HttpErrorResponse): string | null {
  if (isEmailInvalidError(err)) {
    return EMAIL_INVALID_REGISTER_MSG;
  }
  return null;
}
