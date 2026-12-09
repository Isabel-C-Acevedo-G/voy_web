import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AuthService } from '../../core/services/auth.service';
import { AlertService } from '../../core/services/alert.service';
import { UsuarioService } from '../../core/services/usuario.service';
import { profileEmailErrorMessage } from '../../core/utils/email-errors';
import { TELEFONO_ERROR, dejarSoloDigitos, telefonoValidator } from '../../core/utils/telefono';
import { Loading } from '../../shared/loading/loading';

@Component({
  selector: 'app-perfil',
  imports: [ReactiveFormsModule, Loading],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
  host: { class: 'block' },
})
export class Perfil implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly usuariosApi = inject(UsuarioService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly ok = signal<string | null>(null);
  readonly rol = this.auth.rol;
  readonly correoOriginal = signal('');

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    telefono: ['', [telefonoValidator()]],
    correo: ['', [Validators.required, Validators.email]],
    claveActual: [''],
    documento: [{ value: '', disabled: true }],
    tipoDocumento: [{ value: '', disabled: true }],
  });

  ngOnInit(): void {
    this.load();
  }

  get correoCambio(): boolean {
    const actual = this.form.controls.correo.value.trim().toLowerCase();
    return !!actual && actual !== this.correoOriginal().toLowerCase();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    const apply = (u: {
      nombre: string;
      telefono: string | null;
      correo: string;
      documento: string;
      tipoDocumento: string;
    }) => {
      this.correoOriginal.set(u.correo);
      this.form.patchValue({
        nombre: u.nombre,
        telefono: String(u.telefono ?? '').replace(/\D/g, '').slice(0, 10),
        correo: u.correo,
        claveActual: '',
        documento: u.documento,
        tipoDocumento: u.tipoDocumento,
      });
      this.loading.set(false);
    };

    const user = this.auth.user();
    if (user) {
      apply(user);
      return;
    }

    this.auth.me().subscribe({
      next: (u) => apply(u),
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el perfil. Recarga la página.');
      },
    });
  }

  campoError(control: AbstractControl, vacio: string): string | null {
    if (!control.touched || !control.invalid) {
      return null;
    }
    if (control.hasError('telefono')) {
      return TELEFONO_ERROR;
    }
    if (control.errors?.['email']) {
      return 'Este correo no es válido. Escribe otro correo.';
    }
    return vacio;
  }

  soloTelefono(event: Event): void {
    dejarSoloDigitos(this.form.controls.telefono, event);
  }

  claveActualMensaje(): string | null {
    const control = this.form.controls.claveActual;
    if (!control.touched || !this.correoCambio || control.value.trim()) {
      return null;
    }
    return 'Ingresa tu contraseña actual para confirmar el cambio de correo';
  }

  submit(): void {
    this.error.set(null);
    this.ok.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const user = this.auth.user();
    if (!user) {
      this.error.set('Sesión no cargada');
      return;
    }

    const raw = this.form.getRawValue();
    const correo = raw.correo.trim().toLowerCase();
    const correoCambio = correo !== this.correoOriginal().toLowerCase();

    if (correoCambio && !raw.claveActual.trim()) {
      this.form.controls.claveActual.markAsTouched();
      return;
    }

    const payload: {
      nombre: string;
      telefono: string | null;
      correo?: string;
      claveActual?: string;
    } = {
      nombre: raw.nombre.trim(),
      telefono: raw.telefono.trim(),
    };
    if (correoCambio) {
      payload.correo = correo;
      payload.claveActual = raw.claveActual;
    }

    this.saving.set(true);
    this.usuariosApi.update(user.idUsuario, payload).subscribe({
      next: (updated) => {
        this.saving.set(false);
        if (updated.accessToken && updated.rol) {
          this.auth.refreshSession(updated.accessToken, updated.rol);
        }
        this.auth.setUser(updated);
        this.correoOriginal.set(updated.correo);
        this.form.patchValue({
          nombre: updated.nombre,
          telefono: String(updated.telefono ?? '').replace(/\D/g, '').slice(0, 10),
          correo: updated.correo,
          claveActual: '',
          documento: updated.documento,
          tipoDocumento: updated.tipoDocumento,
        });
        this.ok.set(
          correoCambio ? 'Correo actualizado. Ya puedes iniciar sesión con el nuevo correo.' : 'Perfil actualizado',
        );
      },
      error: (err: unknown) => {
        this.saving.set(false);
        try {
          const httpErr =
            err instanceof HttpErrorResponse
              ? err
              : new HttpErrorResponse({ status: 0, statusText: 'Unknown', url: '', error: err });
          const emailMsg = profileEmailErrorMessage(httpErr);
          if (emailMsg) {
            this.error.set(emailMsg);
            this.alerts.error(emailMsg);
            return;
          }
          const detail = httpErr.error?.detail;
          const msg =
            typeof detail === 'string'
              ? detail
              : detail && typeof detail === 'object' && !Array.isArray(detail) && detail.message
                ? String(detail.message)
                : Array.isArray(detail)
                  ? detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(' · ')
                  : 'No se pudieron guardar los cambios. Revisa los datos e inténtalo de nuevo.';
          this.error.set(msg);
          this.alerts.error(msg);
        } catch {
          const fallback = 'No se pudieron guardar los cambios. Revisa los datos e inténtalo de nuevo.';
          this.error.set(fallback);
          this.alerts.error(fallback);
        }
      },
    });
  }
}
