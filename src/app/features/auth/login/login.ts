import { HttpErrorResponse } from '@angular/common/http';
import { AfterViewInit, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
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
export class Login implements OnInit, AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  /** Capturado en construcción: getCurrentNavigation() ya no está en ngOnInit. */
  private readonly fromRegisterNav = !!(
    this.router.getCurrentNavigation()?.extras.state as { fromRegister?: boolean } | undefined
  )?.fromRegister;

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly flash = this.auth.flash;

  /** Desbloquea inputs tras el primer focus (mitiga autofill del navegador). */
  readonly unlockUsername = signal(false);
  readonly unlockPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  private clearTimers: ReturnType<typeof setTimeout>[] = [];
  private fromRegister = false;

  ngOnInit(): void {
    const hist = (history.state ?? {}) as { fromRegister?: boolean };
    this.fromRegister = this.fromRegisterNav || !!hist.fromRegister || !!this.auth.flash();
    this.clearCredentials();
  }

  ngAfterViewInit(): void {
    // El gestor de contraseñas pinta valores después del primer render (fondo azul típico).
    this.clearCredentials();
    this.clearTimers.push(setTimeout(() => this.clearCredentials(), 0));
    this.clearTimers.push(setTimeout(() => this.clearCredentials(), 50));
    this.clearTimers.push(setTimeout(() => this.clearCredentials(), 200));
    if (this.fromRegister) {
      this.clearTimers.push(setTimeout(() => this.clearCredentials(), 500));
    }
  }

  ngOnDestroy(): void {
    for (const t of this.clearTimers) {
      clearTimeout(t);
    }
  }

  onUsernameFocus(): void {
    this.unlockUsername.set(true);
  }

  onPasswordFocus(): void {
    this.unlockPassword.set(true);
  }

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const username = this.form.controls.username.getRawValue().trim();
    const password = this.form.controls.password.getRawValue();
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
        const detail = err.error?.detail;
        this.error.set(
          typeof detail === 'string' ? detail : 'Credenciales inválidas o usuario inactivo',
        );
      },
    });
  }

  private clearCredentials(): void {
    this.form.reset({ username: '', password: '' }, { emitEvent: false });
  }
}
