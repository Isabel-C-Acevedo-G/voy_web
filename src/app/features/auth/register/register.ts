import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { AlertService } from '../../../core/services/alert.service';
import { TipoDocumento } from '../../../core/models/usuario.model';
import { registerErrorMessage } from '../../../core/utils/email-errors';
import {
  PASSWORD_RULES_HINT,
  passwordErrorMessage,
  strongPasswordValidator,
} from '../../../core/utils/password.validators';
import { TELEFONO_ERROR, dejarSoloDigitos, telefonoValidator } from '../../../core/utils/telefono';

function correosIgualesValidator(group: AbstractControl): ValidationErrors | null {
  const correo = String(group.get('correo')?.value ?? '')
    .trim()
    .toLowerCase();
  const confirmacion = String(group.get('correoConfirmacion')?.value ?? '')
    .trim()
    .toLowerCase();
  if (!correo || !confirmacion) {
    return null;
  }
  return correo === confirmacion ? null : { correosDistintos: true };
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
  host: { class: 'block w-full min-h-screen' },
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  constructor() {
    if (!environment.production) {
      console.info(`[VOY] register API → ${environment.apiHostLabel}`);
    }
  }

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly tipos: TipoDocumento[] = ['CC', 'TI', 'CE', 'PA'];
  readonly passwordHint = PASSWORD_RULES_HINT;

  readonly form = this.fb.nonNullable.group(
    {
      nombre: ['', [Validators.required, Validators.maxLength(100)]],
      tipoDocumento: ['CC' as TipoDocumento, Validators.required],
      documento: ['', [Validators.required, Validators.maxLength(20)]],
      correo: ['', [Validators.required, Validators.email]],
      correoConfirmacion: ['', [Validators.required, Validators.email]],
      telefono: ['', [telefonoValidator()]],
      clave: ['', [Validators.required, strongPasswordValidator()]],
      aceptaTratamientoDatos: [false, Validators.requiredTrue],
    },
    { validators: [correosIgualesValidator] },
  );

  claveError(): string | null {
    const control = this.form.controls.clave;
    if (!control.touched || !control.invalid) {
      return null;
    }
    return passwordErrorMessage(control.errors);
  }

  campoError(control: AbstractControl, vacio: string): string | null {
    if (!control.touched || !control.invalid) {
      return null;
    }
    if (control.hasError('telefono')) {
      return TELEFONO_ERROR;
    }
    if (control.hasError('required') || control.hasError('requiredTrue')) {
      return vacio;
    }
    if (control.hasError('email')) {
      return 'Este correo no es válido. Escribe otro correo.';
    }
    return vacio;
  }

  correoConfirmError(): string | null {
    const confirm = this.form.controls.correoConfirmacion;
    if (!confirm.touched && !this.form.touched) {
      return null;
    }
    if (this.form.hasError('correosDistintos')) {
      return 'Los correos no coinciden';
    }
    if (confirm.touched && confirm.hasError('required')) {
      return 'Confirma el correo';
    }
    if (confirm.touched && confirm.hasError('email')) {
      return 'Correo inválido';
    }
    return null;
  }

  soloTelefono(event: Event): void {
    dejarSoloDigitos(this.form.controls.telefono, event);
  }

  private enterApp(token: string, rol: string): void {
    this.auth.refreshSession(token, rol);
    this.auth.me().subscribe({ error: () => undefined });
    this.alerts.success('Cuenta creada. Ya estás en VOY.');
    void this.router.navigateByUrl(this.auth.homeForRole(rol));
  }

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const claveMsg = passwordErrorMessage(this.form.controls.clave.errors);
      if (claveMsg) {
        this.error.set(claveMsg);
      } else if (this.form.hasError('correosDistintos')) {
        this.error.set('Los correos no coinciden');
      }
      return;
    }

    const raw = this.form.getRawValue();
    const correo = raw.correo.trim().toLowerCase();
    this.loading.set(true);

    this.auth
      .register({
        nombre: raw.nombre.trim(),
        tipoDocumento: raw.tipoDocumento,
        documento: raw.documento.trim(),
        correo,
        telefono: raw.telefono.trim(),
        clave: raw.clave,
        aceptaTratamientoDatos: raw.aceptaTratamientoDatos,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          const token = res.access_token;
          const rol = res.rol || 'ciclista';
          if (token) {
            this.enterApp(token, rol);
            return;
          }
          this.auth.login(correo, raw.clave).subscribe({
            next: (session) => this.enterApp(session.access_token, session.rol),
            error: () => {
              this.auth.setFlash(
                `Cuenta de ciclista creada para ${correo}. Inicia sesión con ese mismo correo.`,
              );
              void this.router.navigate(['/login'], { state: { fromRegister: true } });
            },
          });
        },
        error: (err: unknown) => {
          this.loading.set(false);
          try {
            const httpErr =
              err instanceof HttpErrorResponse
                ? err
                : new HttpErrorResponse({ status: 0, statusText: 'Unknown', url: '', error: err });
            const msg = registerErrorMessage(httpErr);
            this.error.set(msg);
            this.alerts.error(msg);
          } catch {
            const fallback = 'No se pudo registrar';
            this.error.set(fallback);
            this.alerts.error(fallback);
          }
        },
      });
  }
}
