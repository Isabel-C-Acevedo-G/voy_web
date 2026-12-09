import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of } from 'rxjs';

import { Bicicleta } from '../../core/models/bicicleta.model';
import { Espacio } from '../../core/models/espacio.model';
import { Ingreso } from '../../core/models/ingreso.model';
import { Salida } from '../../core/models/salida.model';
import { AuthService } from '../../core/services/auth.service';
import { BicicletaService } from '../../core/services/bicicleta.service';
import { EspacioService } from '../../core/services/espacio.service';
import { IngresoService } from '../../core/services/ingreso.service';
import { SalidaService } from '../../core/services/salida.service';
import { codigoEspacio } from '../../core/utils/espacio-codigo';
import { FechaPipe } from '../../core/utils/fecha';
import { DEFAULT_PAGE_SIZE, Pagination, pageSlice } from '../../shared/pagination/pagination';
import { FormListPage } from '../../shared/form-list-page/form-list-page';
import { Loading } from '../../shared/loading/loading';
import { Vacio } from '../../shared/vacio/vacio';

@Component({
  selector: 'app-salidas',
  imports: [ReactiveFormsModule, FechaPipe, Pagination, FormListPage, Loading, Vacio],
  templateUrl: './salidas.html',
  styleUrl: './salidas.css',
  host: { class: 'block h-full min-h-0' },
})
export class Salidas implements OnInit {
  private readonly salidasApi = inject(SalidaService);
  private readonly ingresosApi = inject(IngresoService);
  private readonly bicicletasApi = inject(BicicletaService);
  private readonly espaciosApi = inject(EspacioService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Salida[]>([]);
  readonly page = signal(1);
  readonly pageSize = DEFAULT_PAGE_SIZE;
  readonly pageItems = computed(() => pageSlice(this.items(), this.page(), this.pageSize));
  readonly activos = signal<Ingreso[]>([]);
  readonly ingresosAll = signal<Ingreso[]>([]);
  readonly bicicletas = signal<Bicicleta[]>([]);
  readonly espacios = signal<Espacio[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly ok = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    idIngreso: ['', Validators.required],
    verificacionMarca: [false, Validators.requiredTrue],
    verificacionColor: [false, Validators.requiredTrue],
    verificacionSerie: [false, Validators.requiredTrue],
    nota: [''],
  });

  ngOnInit(): void {
    this.bicicletasApi
      .list()
      .pipe(catchError(() => of([])))
      .subscribe((list) => this.bicicletas.set(list));
    this.espaciosApi
      .list()
      .pipe(catchError(() => of([])))
      .subscribe((list) => this.espacios.set(list));
    this.reload();
  }

  labelIngreso(i: Ingreso): string {
    const b = this.bicicletas().find((x) => x.idBicicleta === i.idBicicleta);
    const e = this.espacios().find((x) => x.idEspacio === i.idEspacio);
    const bici = b ? `${b.marca} · ${b.numeroSerie}` : 'Bicicleta';
    const esp = e ? codigoEspacio(e.codigo) : 'Espacio';
    return `${bici} · ${esp}`;
  }

  ingresoFuera(i: Ingreso): boolean {
    const espacio = this.espacios().find((x) => x.idEspacio === i.idEspacio);
    return !!espacio && !espacio.activo;
  }

  labelIngresoId(id: number): string {
    const i = this.ingresoDe(id);
    if (i) {
      return this.labelIngreso(i);
    }
    return 'Ingreso';
  }

  espacioSalidaInactivo(s: Salida): boolean {
    const ingreso = this.ingresoDe(s.idIngreso);
    if (!ingreso) {
      return false;
    }
    const espacio = this.espacios().find((x) => x.idEspacio === ingreso.idEspacio);
    return !!espacio && !espacio.activo;
  }

  /** Marca, color y serie de la bicicleta del ingreso. Sin texto fijo. */
  biciDeSalida(s: Salida): Bicicleta | undefined {
    const ingreso = this.ingresoDe(s.idIngreso);
    if (!ingreso) {
      return undefined;
    }
    return this.bicicletas().find((b) => b.idBicicleta === ingreso.idBicicleta);
  }

  private ingresoDe(id: number): Ingreso | undefined {
    return (
      this.ingresosAll().find((x) => x.idIngreso === id) ??
      this.activos().find((x) => x.idIngreso === id)
    );
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.salidasApi.list().subscribe({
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
    this.ingresosApi.list({ estado: 'activo' }).subscribe({
      next: (list) => this.activos.set(list),
      error: () => this.activos.set([]),
    });
    this.ingresosApi
      .list()
      .pipe(catchError(() => of([])))
      .subscribe((list) => this.ingresosAll.set(list));
  }

  submit(): void {
    this.error.set(null);
    this.ok.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Debes confirmar las tres verificaciones (marca, color y serie)');
      return;
    }
    const user = this.auth.user();
    if (!user) {
      this.error.set('Sesión no cargada');
      return;
    }

    const raw = this.form.getRawValue();
    this.saving.set(true);

    this.salidasApi
      .create({
        idIngreso: Number(raw.idIngreso),
        idVigilante: user.idUsuario,
        verificacionMarca: raw.verificacionMarca,
        verificacionColor: raw.verificacionColor,
        verificacionSerie: raw.verificacionSerie,
        nota: raw.nota || null,
      })
      .subscribe({
        next: (s) => {
          this.saving.set(false);
          this.ok.set(
            `Salida ${s.idSalida} registrada.` +
              (s.duracionMinutos != null ? ` · ${s.duracionMinutos} min` : ''),
          );
          this.form.reset({
            idIngreso: '',
            verificacionMarca: false,
            verificacionColor: false,
            verificacionSerie: false,
            nota: '',
          });
          this.reload();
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
    return 'No se pudo registrar la salida. Revisa el ingreso y las tres casillas.';
  }
}
