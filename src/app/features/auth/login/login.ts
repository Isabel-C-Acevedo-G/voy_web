import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
  host: { class: 'block w-full min-h-screen' },
})
export class Login implements AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  @ViewChild('usernameInput') private usernameInput?: ElementRef<HTMLInputElement>;
  @ViewChild('passwordInput') private passwordInput?: ElementRef<HTMLInputElement>;

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly flash = this.auth.flash;
  readonly isProd = environment.production;
  readonly apiHostLabel = environment.apiHostLabel;
  /** Nombres no estándar: Chrome ignora menos el autofill de login. */
  readonly fieldUser = `voy_u_${Date.now().toString(36)}`;
  readonly fieldPass = `voy_p_${Date.now().toString(36)}`;

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  private userEdited = false;
  private clearTimers: ReturnType<typeof setTimeout>[] = [];
  private readonly onAutofillAnim = (ev: AnimationEvent) => {
    if (ev.animationName === 'voyAutofillStart' && !this.userEdited) {
      this.clearCredentials();
    }
  };

  ngAfterViewInit(): void {
    this.clearCredentials();
    const userEl = this.usernameInput?.nativeElement;
    const passEl = this.passwordInput?.nativeElement;
    userEl?.addEventListener('animationstart', this.onAutofillAnim);
    passEl?.addEventListener('animationstart', this.onAutofillAnim);
    // Autofill tardío de Chrome: limpiar unos instantes si el usuario aún no escribió.
    for (const ms of [0, 50, 150, 400, 800]) {
      this.clearTimers.push(
        setTimeout(() => {
          if (!this.userEdited) {
            this.clearCredentials();
          }
        }, ms),
      );
    }
  }

  ngOnDestroy(): void {
    for (const t of this.clearTimers) {
      clearTimeout(t);
    }
    this.usernameInput?.nativeElement.removeEventListener('animationstart', this.onAutofillAnim);
    this.passwordInput?.nativeElement.removeEventListener('animationstart', this.onAutofillAnim);
  }

  markEdited(): void {
    this.userEdited = true;
  }

  submit(): void {
    this.error.set(null);
    this.userEdited = true;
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
          const localHint = this.isProd
            ? ''
            : ' En local solo existen usuarios de la BD SQLite (no los de producción/Neon).';
          this.error.set(
            `Credenciales inválidas. Revisa correo y clave.${localHint}`,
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

  private clearCredentials(): void {
    this.form.reset({ username: '', password: '' }, { emitEvent: false });
    const userEl = this.usernameInput?.nativeElement;
    const passEl = this.passwordInput?.nativeElement;
    if (userEl) {
      userEl.value = '';
    }
    if (passEl) {
      passEl.value = '';
    }
  }
}
