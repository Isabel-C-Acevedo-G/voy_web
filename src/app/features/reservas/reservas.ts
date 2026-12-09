import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { Espacio } from '../../core/models/espacio.model';
import { Reserva } from '../../core/models/reserva.model';
import { AlertService } from '../../core/services/alert.service';
import { AuthService } from '../../core/services/auth.service';
import { EspacioService } from '../../core/services/espacio.service';
import { ReservaService } from '../../core/services/reserva.service';
import { minutosRestantesHasta, parseApiDateTime } from '../../core/utils/api-datetime';
import { DEFAULT_PAGE_SIZE, Pagination, pageSlice } from '../../shared/pagination/pagination';
import { FormListPage } from '../../shared/form-list-page/form-list-page';
import { Loading } from '../../shared/loading/loading';

@Component({
  selector: 'app-reservas',
  imports: [ReactiveFormsModule, DatePipe, Pagination, FormListPage, Loading],
  templateUrl: './reservas.html',
  styleUrl: './reservas.css',
  host: { class: 'block h-full min-h-0' },
})
export class Reservas implements OnInit {
  private readonly reservasApi = inject(ReservaService);
  private readonly espaciosApi = inject(EspacioService);
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Reserva[]>([]);
  readonly page = signal(1);
  readonly pageSize = DEFAULT_PAGE_SIZE;
  readonly pageItems = computed(() => pageSlice(this.items(), this.page(), this.pageSize));
  readonly libres = signal<Espacio[]>([]);
  readonly libresListos = signal(false);
  readonly espacios = signal<Espacio[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly now = signal(Date.now());

  readonly isAdmin = computed(() => this.auth.rol() === 'administrador');

  readonly form = this.fb.nonNullable.group({
    idEspacio: ['', Validators.required],
  });

  ngOnInit(): void {
    this.espaciosApi.list().subscribe({
      next: (list) => this.espacios.set(list),
      error: () => this.espacios.set([]),
    });
    this.reload();
    // refresca “vence en…” cada 30s
    setInterval(() => this.now.set(Date.now()), 30_000);
  }

  labelEspacio(id: number): string {
    return this.espacios().find((e) => e.idEspacio === id)?.codigo ?? `#${id}`;
  }

  reload(): void {
    this.loading.set(true);
    this.libresListos.set(false);
    this.error.set(null);

    const apply = (list: Reserva[]) => {
      this.items.set(list);
      this.page.set(1);
      this.loading.set(false);
    };

    const onError = (err: HttpErrorResponse) => {
      this.loading.set(false);
      this.error.set(this.errMsg(err));
    };

    this.espaciosApi.list({ estado: 'libre', activo: true }).subscribe({
      next: (list) => {
        this.libres.set(list);
        this.libresListos.set(true);
      },
      error: () => {
        this.libres.set([]);
        this.libresListos.set(true);
      },
    });

    // Admin: la API devuelve todas. No se vuelve a filtrar en el cliente.
    if (this.isAdmin()) {
      this.reservasApi.list().subscribe({ next: apply, error: onError });
      return;
    }

    const run = (idUsuario: number) => {
      this.reservasApi.list({ idUsuario }).subscribe({ next: apply, error: onError });
    };

    const user = this.auth.user();
    if (user) {
      run(user.idUsuario);
      return;
    }

    this.auth.me().subscribe({
      next: (u) => run(u.idUsuario),
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el usuario');
      },
    });
  }

  /** Normaliza ISO naive del API como UTC (para DatePipe y “Quedan”). */
  asDate(iso: string): Date {
    return parseApiDateTime(iso);
  }

  minutosRestantes(expiraIso: string): number {
    // Lee this.now() para re-evaluar cuando el tick de 30s actualiza la señal.
    return minutosRestantesHasta(expiraIso, this.now());
  }

  estaPorVencer(r: Reserva): boolean {
    return r.estado === 'activa' && this.minutosRestantes(r.fechaExpiracion) <= 5;
  }

  campoError(control: AbstractControl, vacio: string): string | null {
    if (!control.touched || !control.invalid) {
      return null;
    }
    return vacio;
  }

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const user = this.auth.user();
    if (!user) {
      this.error.set('Sesión no cargada');
      return;
    }

    const idEspacio = Number(this.form.controls.idEspacio.value);
    if (!idEspacio) {
      this.error.set('Selecciona un espacio');
      return;
    }

    this.saving.set(true);
    this.reservasApi.create(idEspacio, user.idUsuario).subscribe({
      next: () => {
        this.saving.set(false);
        this.alerts.success('Reserva registrada.');
        this.form.reset({ idEspacio: '' });
        this.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(this.errMsg(err));
      },
    });
  }

  cancelar(r: Reserva): void {
    if (r.estado !== 'activa') {
      return;
    }
    const confirmar = window.confirm('¿Cancelar esta reserva? Dejará de estar activa.');
    if (!confirmar) {
      return;
    }
    this.reservasApi.cancelar(r.idReserva).subscribe({
      next: () => {
        this.alerts.success('Reserva cancelada.');
        this.reload();
      },
      error: (err: HttpErrorResponse) => this.error.set(this.errMsg(err)),
    });
  }

  private errMsg(err: HttpErrorResponse): string {
    const detail = err.error?.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (Array.isArray(detail)) {
      return detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(' · ');
    }
    return 'No se pudo guardar la reserva. Elige un espacio libre e inténtalo de nuevo.';
  }
}
