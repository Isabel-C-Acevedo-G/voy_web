import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of, switchMap, throwError } from 'rxjs';

import { Bicicleta, TipoBicicleta } from '../../core/models/bicicleta.model';
import { Espacio } from '../../core/models/espacio.model';
import { Ingreso } from '../../core/models/ingreso.model';
import { Reserva } from '../../core/models/reserva.model';
import { TipoDocumento } from '../../core/models/usuario.model';
import { AuthService } from '../../core/services/auth.service';
import { BicicletaService } from '../../core/services/bicicleta.service';
import { EspacioService } from '../../core/services/espacio.service';
import { IngresoService } from '../../core/services/ingreso.service';
import { ReservaService } from '../../core/services/reserva.service';
import { UsuarioService } from '../../core/services/usuario.service';
import { registerErrorMessage } from '../../core/utils/email-errors';
import { codigoEspacio } from '../../core/utils/espacio-codigo';
import { etiqueta, EtiquetaPipe } from '../../core/utils/etiquetas';
import { FechaPipe, formatoFecha } from '../../core/utils/fecha';
import {
  PASSWORD_RULES_HINT,
  passwordErrorMessage,
  strongPasswordValidator,
} from '../../core/utils/password.validators';
import { TELEFONO_ERROR, dejarSoloDigitos, telefonoValidator } from '../../core/utils/telefono';
import { Estado } from '../../shared/estado/estado';
import { FormListPage } from '../../shared/form-list-page/form-list-page';
import { Loading } from '../../shared/loading/loading';
import { Vacio } from '../../shared/vacio/vacio';
import { DEFAULT_PAGE_SIZE, Pagination, pageSlice } from '../../shared/pagination/pagination';

function textoPresente(control: AbstractControl): { required: true } | null {
  return String(control.value ?? '').trim() ? null : { required: true };
}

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
  private readonly usuariosApi = inject(UsuarioService);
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
  readonly biciAbierta = signal(false);
  readonly altaAbierta = signal(false);
  readonly creandoNuevo = signal(false);
  readonly altaError = signal<string | null>(null);
  readonly passwordHint = PASSWORD_RULES_HINT;
  readonly tiposDocumento: TipoDocumento[] = ['CC', 'TI', 'CE', 'PA'];
  readonly tipos: TipoBicicleta[] = ['urbana', 'montaña', 'ruta', 'eléctrica', 'otra'];
  readonly etiqueta = etiqueta;

  readonly form = this.fb.nonNullable.group({
    idBicicleta: ['', Validators.required],
    idReserva: [''],
    observaciones: [''],
  });

  readonly alta = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    tipoDocumento: ['CC' as TipoDocumento, Validators.required],
    documento: ['', [Validators.required, Validators.maxLength(20)]],
    correo: ['', [Validators.required, Validators.email]],
    telefono: ['', [telefonoValidator()]],
    clave: ['', [Validators.required, strongPasswordValidator()]],
    aceptaTratamientoDatos: [false, Validators.requiredTrue],
    marca: ['', [Validators.required, Validators.maxLength(50)]],
    color: ['', [Validators.required, Validators.maxLength(50)]],
    tipo: ['' as TipoBicicleta | ''],
    tipoCual: [''],
    numeroSerie: ['', [Validators.required, Validators.maxLength(40)]],
    observaciones: [''],
  });

  ngOnInit(): void {
    this.alta.controls.tipo.valueChanges.subscribe((tipo) => this.syncCual(tipo));
    this.syncCual(this.alta.controls.tipo.value);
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

  etiquetaBici(): string {
    const id = Number(this.form.controls.idBicicleta.value);
    if (!Number.isFinite(id) || id <= 0) {
      return 'Selecciona…';
    }
    const bici = this.bicicletas().find((item) => item.idBicicleta === id);
    return bici ? this.labelBici(bici) : 'Selecciona…';
  }

  toggleBici(): void {
    this.biciAbierta.update((abierta) => !abierta);
  }

  elegirBici(b: Bicicleta): void {
    this.form.controls.idBicicleta.setValue(String(b.idBicicleta));
    this.form.controls.idBicicleta.markAsTouched();
    this.biciAbierta.set(false);
    this.altaAbierta.set(false);
  }

  mostrarAlta(): void {
    this.altaError.set(null);
    this.biciAbierta.set(false);
    this.altaAbierta.set(true);
  }

  cerrarAlta(): void {
    this.altaAbierta.set(false);
    this.altaError.set(null);
  }

  soloTelefono(event: Event): void {
    dejarSoloDigitos(this.alta.controls.telefono, event);
  }

  claveError(): string | null {
    const control = this.alta.controls.clave;
    if (!control.touched || !control.invalid) {
      return null;
    }
    return passwordErrorMessage(control.errors);
  }

  altaCampoError(control: AbstractControl, vacio: string): string | null {
    if (!control.touched || !control.invalid) {
      return null;
    }
    if (control.hasError('telefono')) {
      return TELEFONO_ERROR;
    }
    if (control.hasError('email')) {
      return 'Este correo no es válido. Escribe otro correo.';
    }
    return vacio;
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

  crearIngresoNuevo(): void {
    this.altaError.set(null);
    this.error.set(null);
    if (this.alta.invalid) {
      this.alta.markAllAsTouched();
      return;
    }
    const vigilante = this.auth.user();
    if (!vigilante) {
      this.altaError.set('Tu sesión no está lista. Vuelve a iniciar sesión.');
      return;
    }

    const raw = this.alta.getRawValue();
    const tipo = raw.tipo || null;
    this.creandoNuevo.set(true);
    this.usuariosApi
      .crearCiclista({
        nombre: raw.nombre.trim(),
        tipoDocumento: raw.tipoDocumento,
        documento: raw.documento.trim(),
        correo: raw.correo.trim().toLowerCase(),
        telefono: raw.telefono.trim(),
        clave: raw.clave,
        aceptaTratamientoDatos: true,
      })
      .pipe(
        switchMap((creado) =>
          this.bicicletasApi.create({
            idPropietario: creado.idUsuario,
            marca: raw.marca.trim(),
            color: raw.color.trim(),
            tipo,
            numeroSerie: raw.numeroSerie.trim(),
            ...(tipo === 'otra' ? { tipoOtro: raw.tipoCual.trim() } : {}),
          }),
        ),
        switchMap((bici) =>
          this.ingresosApi
            .create({
              idBicicleta: bici.idBicicleta,
              idVigilante: vigilante.idUsuario,
              idReserva: null,
              observaciones: raw.observaciones.trim() || null,
            })
            .pipe(
              catchError((err: HttpErrorResponse) => {
                this.recordarBici(bici);
                this.form.controls.idBicicleta.setValue(String(bici.idBicicleta));
                this.altaAbierta.set(false);
                return throwError(() => err);
              }),
            ),
        ),
      )
      .subscribe({
        next: (ing) => {
          this.creandoNuevo.set(false);
          this.lastCreated.set(ing);
          this.altaAbierta.set(false);
          this.alta.reset({
            nombre: '',
            tipoDocumento: 'CC',
            documento: '',
            correo: '',
            telefono: '',
            clave: '',
            aceptaTratamientoDatos: false,
            marca: '',
            color: '',
            tipo: '',
            tipoCual: '',
            numeroSerie: '',
            observaciones: '',
          });
          this.bicicletasApi.list({ estado: 'activa' }).subscribe({
            next: (list) => this.bicicletas.set(list),
            error: () => undefined,
          });
          this.reload();
        },
        error: (err: HttpErrorResponse) => {
          this.creandoNuevo.set(false);
          if (this.altaAbierta()) {
            this.altaError.set(registerErrorMessage(err));
            return;
          }
          this.error.set(
            `${this.errMsg(err)} La bicicleta ya quedó registrada: elígela y pulsa Registrar ingreso.`,
          );
        },
      });
  }

  private recordarBici(bici: Bicicleta): void {
    const agregar = (lista: Bicicleta[]) =>
      lista.some((item) => item.idBicicleta === bici.idBicicleta) ? lista : [...lista, bici];
    this.bicicletas.update(agregar);
    this.bicicletasAll.update(agregar);
  }

  private syncCual(tipo: string): void {
    const cual = this.alta.controls.tipoCual;
    if (tipo === 'otra') {
      cual.setValidators([textoPresente, Validators.maxLength(50)]);
    } else {
      cual.setValue('', { emitEvent: false });
      cual.clearValidators();
    }
    cual.updateValueAndValidity({ emitEvent: false });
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
