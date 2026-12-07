import { HttpErrorResponse } from '@angular/common/http';
import { AfterViewInit, Component, OnInit, inject, signal } from '@angular/core';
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
export class Login implements OnInit, AfterViewInit {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly flash = this.auth.flash;

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  ngOnInit(): void {
    this.clearCredentials();
  }

  ngAfterViewInit(): void {
    // Una sola limpieza tras el primer paint para vaciar autofill sin pisar lo que el usuario escribe después.
    queueMicrotask(() => this.clearCredentials());
  }

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const username = this.form.controls.username.getRawValue().trim();
    const password = this.form.controls.password.getRawValue();
    if (!username || !password) {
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

  private clearCredentials(): void {
    this.form.reset({ username: '', password: '' }, { emitEvent: false });
  }
}
