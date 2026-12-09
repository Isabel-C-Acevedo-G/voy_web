import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of } from 'rxjs';

import { Bicicleta } from '../../core/models/bicicleta.model';
import { Espacio } from '../../core/models/espacio.model';
import { Ingreso } from '../../core/models/ingreso.model';
import { Reserva } from '../../core/models/reserva.model';
import { AuthService } from '../../core/services/auth.service';
import { BicicletaService } from '../../core/services/bicicleta.service';
import { EspacioService } from '../../core/services/espacio.service';
import { IngresoService } from '../../core/services/ingreso.service';
import { ReservaService } from '../../core/services/reserva.service';
import { codigoEspacio } from '../../core/utils/espacio-codigo';
import { EtiquetaPipe } from '../../core/utils/etiquetas';
import { FechaPipe, formatoFecha } from '../../core/utils/fecha';
import { Estado } from '../../shared/estado/estado';
import { FormListPage } from '../../shared/form-list-page/form-list-page';
import { Loading } from '../../shared/loading/loading';
import { Vacio } from '../../shared/vacio/vacio';
import { DEFAULT_PAGE_SIZE, Pagination, pageSlice } from '../../shared/pagination/pagination';

@Component({
  selector: 'app-ingresos',
  imports: [ReactiveFormsModule, FechaPipe, Pagination, FormListPage, Loading, EtiquetaPipe, Estado, Vacio],
  templateUrl: './ingresos.html',
  styleUrl: './ingresos.css',
  host: { class: 'block h-full min-h-0' },
})
export class Ingresos implements OnInit {
  private readonly ingresosApi = inject(IngresoService);
  private readonly bicicletasApi = inject(BicicletaService);
  private readonly reservasApi = inject(ReservaService);
  private readonly espaciosApi = inject(EspacioService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Ingreso[]>([]);
  readonly page = signal(1);
  readonly pageSize = DEFAULT_PAGE_SIZE;
  readonly pageItems = computed(() => pageSlice(this.items(), this.page(), this.pageSize));
  readonly bicicletas = signal<Bicicleta[]>([]);
  readonly bicicletasAll = signal<Bicicleta[]>([]);
  readonly reservas = signal<Reserva[]>([]);
  readonly espacios = signal<Espacio[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly lastCreated = signal<Ingreso | null>(null);

  readonly form = this.fb.nonNullable.group({
    idBicicleta: ['', Validators.required],
    idReserva: [''],
    observaciones: [''],
  });

  ngOnInit(): void {
    this.reload();
    this.bicicletasApi.list({ estado: 'activa' }).subscribe({
      next: (list) => this.bicicletas.set(list),
      error: () => this.bicicletas.set([]),
    });
    this.bicicletasApi
      .list()
      .pipe(catchError(() => of([])))
      .subscribe((list) => this.bicicletasAll.set(list));
    this.reservasApi
      .list({ estado: 'activa' })
      .pipe(catchError(() => of([])))
      .subscribe((list) => this.reservas.set(list));
    this.espaciosApi
      .list()
      .pipe(catchError(() => of([])))
      .subscribe((list) => this.espacios.set(list));
  }

  labelBici(b: Bicicleta): string {
    return `${b.marca}${b.modelo ? ' ' + b.modelo : ''} · ${b.numeroSerie}`;
  }

  labelReserva(r: Reserva): string {
    const esp = this.espacios().find((e) => e.idEspacio === r.idEspacio);
    const codigo = esp ? codigoEspacio(esp.codigo) : 'Espacio';
    const fuera = esp && !esp.activo ? ' · Fuera de servicio' : '';
    return `${codigo}${fuera} · ${formatoFecha(r.fechaReserva)}`;
  }

  labelEspacioId(id: number): string {
    const esp = this.espacios().find((e) => e.idEspacio === id);
    return esp ? codigoEspacio(esp.codigo) : 'Espacio';
  }

  espacioInactivo(id: number): boolean {
    const esp = this.espacios().find((e) => e.idEspacio === id);
    return !!esp && !esp.activo;
  }

  labelBiciId(id: number): string {
    const b =
      this.bicicletasAll().find((x) => x.idBicicleta === id) ??
      this.bicicletas().find((x) => x.idBicicleta === id);
    return b ? this.labelBici(b) : 'Bicicleta';
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.ingresosApi.list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.page.set(1);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.errMsg(err));
      },
    });
  }

  campoError(control: AbstractControl, vacio: string): string | null {
    if (!control.touched || !control.invalid) {
      return null;
    }
    return vacio;
  }

  submit(): void {
    this.error.set(null);
    this.lastCreated.set(null);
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
    const idReserva = raw.idReserva ? Number(raw.idReserva) : null;
    this.saving.set(true);

    this.ingresosApi
      .create({
        idBicicleta: Number(raw.idBicicleta),
        idVigilante: user.idUsuario,
        idReserva,
        observaciones: raw.observaciones || null,
      })
      .subscribe({
        next: (ing) => {
          this.saving.set(false);
          this.lastCreated.set(ing);
          this.form.reset({ idBicicleta: '', idReserva: '', observaciones: '' });
          this.reload();
          this.reservasApi
            .list({ estado: 'activa' })
            .pipe(catchError(() => of([])))
            .subscribe((list) => this.reservas.set(list));
        },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.error.set(this.errMsg(err));
        },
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
    return 'No se pudo registrar el ingreso. Revisa la bicicleta e inténtalo de nuevo.';
  }
}
