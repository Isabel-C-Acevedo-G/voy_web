import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
  host: { class: 'block w-full min-h-screen' },
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  @ViewChild('usernameInput') private usernameInput?: ElementRef<HTMLInputElement>;
  @ViewChild('passwordInput') private passwordInput?: ElementRef<HTMLInputElement>;

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly flash = this.auth.flash;

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  submit(): void {
    this.error.set(null);
    // Chrome autofill a menudo pinta el DOM sin disparar input → el FormControl queda vacío.
    this.syncFromDom();

    const username = this.form.controls.username.getRawValue().trim();
    const password = this.form.controls.password.getRawValue();

    if (!username || !password) {
      this.form.markAllAsTouched();
      this.error.set('Escribe tu correo (o documento) y tu clave');
      return;
    }

    this.loading.set(true);

    this.auth.login(username, password).subscribe({
      next: (res) => {
        this.auth.clearFlash();
        this.auth.me().subscribe({ error: () => undefined });
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const dest = returnUrl || this.auth.homeForRole(res.rol);
        void this.router.navigateByUrl(dest);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        if (err.status === 401) {
          this.error.set(
            'Credenciales inválidas. Revisa que el correo sea exactamente el del registro (sin typos) y la clave.',
          );
          return;
        }
        const detail = err.error?.detail;
        this.error.set(
          typeof detail === 'string' ? detail : 'Credenciales inválidas o usuario inactivo',
        );
      },
    });
  }

  /** Copia valores reales del input (incl. autofill) al FormGroup. */
  private syncFromDom(): void {
    const domUser = this.usernameInput?.nativeElement.value ?? '';
    const domPass = this.passwordInput?.nativeElement.value ?? '';
    const user = (domUser || this.form.controls.username.value || '').trim();
    const pass = domPass || this.form.controls.password.value || '';
    this.form.patchValue({ username: user, password: pass }, { emitEvent: false });
  }
}
