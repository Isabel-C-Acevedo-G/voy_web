import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { AlertService } from '../../../core/services/alert.service';

/** Misma respuesta siempre (anti-enumeración), coincidente con la API. */
export const FORGOT_PASSWORD_MESSAGE =
  'Si el correo está registrado en nuestro sistema, recibirás un enlace para restablecer tu contraseña';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
  host: { class: 'block h-full min-h-0 w-full overflow-y-auto' },
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
  });

  submit(): void {
    this.error.set(null);
    this.info.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Ingresa un correo válido');
      return;
    }

    const correo = this.form.controls.correo.value.trim().toLowerCase();
    this.loading.set(true);
    this.auth.forgotPassword(correo).subscribe({
      next: (res) => {
        this.loading.set(false);
        const msg = res.message || FORGOT_PASSWORD_MESSAGE;
        this.info.set(msg);
        this.alerts.success(msg);
        this.form.reset({ correo: '' });
      },
      error: (err: unknown) => {
        this.loading.set(false);
        // Incluso ante fallo de red mostramos el mensaje genérico (no filtrar existencia).
        try {
          const httpErr = err instanceof HttpErrorResponse ? err : null;
          if (httpErr && httpErr.status >= 400 && httpErr.status < 500 && httpErr.status !== 0) {
            const detail = httpErr.error?.detail;
            if (typeof detail === 'string') {
              this.error.set(detail);
              this.alerts.error(detail);
              return;
            }
            if (Array.isArray(detail)) {
              this.error.set('Revisa el correo e intenta de nuevo');
              this.alerts.error('Revisa el correo e intenta de nuevo');
              return;
            }
          }
        } catch {
          /* ignore */
        }
        this.info.set(FORGOT_PASSWORD_MESSAGE);
        this.alerts.success(FORGOT_PASSWORD_MESSAGE);
      },
    });
  }
}
