import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { TipoDocumento } from '../../../core/models/usuario.model';
import {
  PASSWORD_RULES_HINT,
  cleanApiDetail,
  passwordErrorMessage,
  strongPasswordValidator,
} from '../../../core/utils/password.validators';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
  host: { class: 'block w-full min-h-screen' },
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly tipos: TipoDocumento[] = ['CC', 'TI', 'CE', 'PA'];
  readonly passwordHint = PASSWORD_RULES_HINT;

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    tipoDocumento: ['CC' as TipoDocumento, Validators.required],
    documento: ['', [Validators.required, Validators.maxLength(20)]],
    correo: ['', [Validators.required, Validators.email]],
    telefono: [''],
    clave: ['', [Validators.required, strongPasswordValidator()]],
    aceptaTratamientoDatos: [false, Validators.requiredTrue],
  });

  claveError(): string | null {
    const control = this.form.controls.clave;
    if (!control.touched || !control.invalid) {
      return null;
    }
    return passwordErrorMessage(control.errors);
  }

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const claveMsg = passwordErrorMessage(this.form.controls.clave.errors);
      if (claveMsg) {
        this.error.set(claveMsg);
      }
      return;
    }

    const raw = this.form.getRawValue();
    this.loading.set(true);

    this.auth
      .register({
        nombre: raw.nombre.trim(),
        tipoDocumento: raw.tipoDocumento,
        documento: raw.documento.trim(),
        correo: raw.correo.trim().toLowerCase(),
        telefono: raw.telefono.trim() || null,
        clave: raw.clave,
        aceptaTratamientoDatos: raw.aceptaTratamientoDatos,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.form.reset({
            nombre: '',
            tipoDocumento: 'CC',
            documento: '',
            correo: '',
            telefono: '',
            clave: '',
            aceptaTratamientoDatos: false,
          });
          this.auth.setFlash('Cuenta de ciclista creada. Inicia sesión.');
          void this.router.navigate(['/login'], { state: { fromRegister: true } });
        },
        error: (err: HttpErrorResponse) => {
          this.loading.set(false);
          const detail = err.error?.detail;
          if (typeof detail === 'string') {
            this.error.set(cleanApiDetail(detail));
          } else if (Array.isArray(detail)) {
            this.error.set(
              detail
                .map((d: { msg?: string }) => (d.msg ? cleanApiDetail(d.msg) : ''))
                .filter(Boolean)
                .join(' · '),
            );
          } else {
            this.error.set('No se pudo registrar');
          }
        },
      });
  }
}
