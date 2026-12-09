import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { AlertService } from '../../../core/services/alert.service';
import {
  PASSWORD_RULES_HINT,
  cleanApiDetail,
  passwordErrorMessage,
  strongPasswordValidator,
} from '../../../core/utils/password.validators';

function clavesIgualesValidator(group: AbstractControl): ValidationErrors | null {
  const a = String(group.get('clave')?.value ?? '');
  const b = String(group.get('claveConfirmacion')?.value ?? '');
  if (!a || !b) {
    return null;
  }
  return a === b ? null : { clavesDistintas: true };
}

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
  host: { class: 'block h-full min-h-0 w-full overflow-y-auto' },
})
export class ResetPassword implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly passwordHint = PASSWORD_RULES_HINT;
  private token = '';

  readonly form = this.fb.nonNullable.group(
    {
      clave: ['', [Validators.required, strongPasswordValidator()]],
      claveConfirmacion: ['', [Validators.required]],
    },
    { validators: [clavesIgualesValidator] },
  );

  ngOnInit(): void {
    this.token = String(this.route.snapshot.queryParamMap.get('token') ?? '').trim();
    if (!this.token) {
      this.error.set('Falta el enlace de restablecimiento. Solicita uno nuevo.');
      this.alerts.error('Falta el enlace de restablecimiento. Solicita uno nuevo.');
    }
  }

  claveError(): string | null {
    const control = this.form.controls.clave;
    if (!control.touched || !control.invalid) {
      return null;
    }
    return passwordErrorMessage(control.errors);
  }

  confirmError(): string | null {
    const confirm = this.form.controls.claveConfirmacion;
    if (!confirm.touched && !this.form.touched) {
      return null;
    }
    if (this.form.hasError('clavesDistintas')) {
      return 'Las contraseñas no coinciden';
    }
    return null;
  }

  submit(): void {
    this.error.set(null);
    if (!this.token) {
      this.error.set('El enlace no es válido. Solicita uno nuevo.');
      this.alerts.error('El enlace no es válido. Solicita uno nuevo.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const claveMsg = passwordErrorMessage(this.form.controls.clave.errors);
      if (claveMsg) {
        this.error.set(claveMsg);
      } else if (this.form.hasError('clavesDistintas')) {
        this.error.set('Las contraseñas no coinciden');
      }
      return;
    }

    const raw = this.form.getRawValue();
    this.loading.set(true);
    this.auth
      .resetPassword({
        token: this.token,
        clave: raw.clave,
        claveConfirmacion: raw.claveConfirmacion,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          const msg = res.message || 'Contraseña actualizada. Ya puedes iniciar sesión.';
          this.auth.setFlash(msg);
          this.alerts.success(msg);
          void this.router.navigate(['/login']);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          try {
            const httpErr =
              err instanceof HttpErrorResponse
                ? err
                : new HttpErrorResponse({ status: 0, error: err });
            const detail = httpErr.error?.detail;
            let msg = 'No se pudo restablecer la contraseña. Solicita un enlace nuevo.';
            if (typeof detail === 'string') {
              msg = cleanApiDetail(detail);
            } else if (Array.isArray(detail)) {
              msg =
                detail
                  .map((d: { msg?: string }) => (d.msg ? cleanApiDetail(d.msg) : ''))
                  .filter(Boolean)
                  .join(' · ') || msg;
            }
            this.error.set(msg);
            this.alerts.error(msg);
          } catch {
            const fallback = 'No se pudo restablecer la contraseña. Intenta de nuevo.';
            this.error.set(fallback);
            this.alerts.error(fallback);
          }
        },
      });
  }
}
