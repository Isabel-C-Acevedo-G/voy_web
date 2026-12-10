import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';

import { Bicicleta, TipoBicicleta } from '../../core/models/bicicleta.model';
import { TipoDocumento, Usuario } from '../../core/models/usuario.model';
import { AlertService } from '../../core/services/alert.service';
import { AuthService } from '../../core/services/auth.service';
import { BicicletaService } from '../../core/services/bicicleta.service';
import { RolService } from '../../core/services/rol.service';
import { UsuarioService } from '../../core/services/usuario.service';
import { DEFAULT_PAGE_SIZE, Pagination, pageSlice } from '../../shared/pagination/pagination';
import { registerErrorMessage } from '../../core/utils/email-errors';
import { etiqueta } from '../../core/utils/etiquetas';
import { FechaPipe } from '../../core/utils/fecha';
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

function textoPresente(control: AbstractControl): { required: true } | null {
  return String(control.value ?? '').trim() ? null : { required: true };
}

@Component({
  selector: 'app-bicicletas',
  imports: [ReactiveFormsModule, FechaPipe, Pagination, FormListPage, Loading, Estado, Vacio],
  templateUrl: './bicicletas.html',
  styleUrl: './bicicletas.css',
  host: { class: 'block' },
})
export class Bicicletas implements OnInit {
  private readonly bicicletasApi = inject(BicicletaService);
  private readonly rolesApi = inject(RolService);
  private readonly usuariosApi = inject(UsuarioService);
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Bicicleta[]>([]);
  readonly page = signal(1);
  readonly pageSize = DEFAULT_PAGE_SIZE;
  readonly pageItems = computed(() => pageSlice(this.items(), this.page(), this.pageSize));
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly editingId = signal<number | null>(null);
  readonly editingMarca = signal('');
  readonly saving = signal(false);
  readonly isAdmin = computed(() => this.auth.rol() === 'administrador');
  readonly isVigilante = computed(() => this.auth.rol() === 'vigilante');
  readonly ciclistas = signal<Usuario[]>([]);
  readonly duenoAbierto = signal(false);
  readonly altaAbierta = signal(false);
  readonly creandoCiclista = signal(false);
  readonly altaError = signal<string | null>(null);
  readonly passwordHint = PASSWORD_RULES_HINT;
  readonly tiposDocumento: TipoDocumento[] = ['CC', 'TI', 'CE', 'PA'];

  readonly tipos: TipoBicicleta[] = ['urbana', 'montaña', 'ruta', 'eléctrica', 'otra'];
  readonly etiqueta = etiqueta;

  readonly form = this.fb.nonNullable.group({
    idPropietario: [''],
    marca: ['', [Validators.required, Validators.maxLength(50)]],
    color: ['', [Validators.required, Validators.maxLength(50)]],
    tipo: ['' as TipoBicicleta | ''],
    tipoCual: [''],
    numeroSerie: ['', [Validators.required, Validators.maxLength(40)]],
  });

  readonly alta = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    tipoDocumento: ['CC' as TipoDocumento, Validators.required],
    documento: ['', [Validators.required, Validators.maxLength(20)]],
    correo: ['', [Validators.required, Validators.email]],
    telefono: ['', [telefonoValidator()]],
    clave: ['', [Validators.required, strongPasswordValidator()]],
    aceptaTratamientoDatos: [false, Validators.requiredTrue],
  });

  ngOnInit(): void {
    this.form.controls.tipo.valueChanges.subscribe((tipo) => this.syncCual(tipo));
    this.syncCual(this.form.controls.tipo.value);
    if (this.isVigilante()) {
      this.form.controls.idPropietario.setValidators([Validators.required]);
      this.form.controls.idPropietario.updateValueAndValidity();
      this.cargarCiclistas();
    }
    this.reload();
  }

  nombreDueno(id: number): string {
    return this.ciclistas().find((u) => u.idUsuario === id)?.nombre ?? '';
  }

  etiquetaDueno(): string {
    const id = Number(this.form.controls.idPropietario.value);
    if (!Number.isFinite(id) || id <= 0) {
      return 'Selecciona…';
    }
    return this.nombreDueno(id) || 'Selecciona…';
  }

  toggleDueno(): void {
    this.duenoAbierto.update((abierto) => !abierto);
  }

  elegirDueno(id: number): void {
    this.form.controls.idPropietario.setValue(String(id));
    this.form.controls.idPropietario.markAsTouched();
    this.duenoAbierto.set(false);
  }

  mostrarAlta(): void {
    this.altaError.set(null);
    this.duenoAbierto.set(false);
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

  crearCiclista(): void {
    this.altaError.set(null);
    if (this.alta.invalid) {
      this.alta.markAllAsTouched();
      return;
    }
    const raw = this.alta.getRawValue();
    this.creandoCiclista.set(true);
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
      .subscribe({
        next: (creado) => {
          this.creandoCiclista.set(false);
          this.ciclistas.update((lista) =>
            lista.some((u) => u.idUsuario === creado.idUsuario) ? lista : [...lista, creado],
          );
          this.form.controls.idPropietario.setValue(String(creado.idUsuario));
          this.alta.reset({
            nombre: '',
            tipoDocumento: 'CC',
            documento: '',
            correo: '',
            telefono: '',
            clave: '',
            aceptaTratamientoDatos: false,
          });
          this.altaAbierta.set(false);
          this.duenoAbierto.set(false);
          this.alerts.success('Usuario creado. Quedó elegido como dueño.');
        },
        error: (err: HttpErrorResponse) => {
          this.creandoCiclista.set(false);
          this.altaError.set(registerErrorMessage(err));
        },
      });
  }

  private cargarCiclistas(): void {
    forkJoin({
      roles: this.rolesApi.list().pipe(catchError(() => of([]))),
      usuarios: this.usuariosApi.list({ estado: 'activo' }).pipe(catchError(() => of([]))),
    }).subscribe(({ roles, usuarios }) => {
      const idRol = roles.find((rol) => rol.nombre.trim().toLowerCase() === 'ciclista')?.idRol;
      this.ciclistas.set(idRol == null ? [] : usuarios.filter((u) => u.idRol === idRol));
    });
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);

    const loadList = (idPropietario?: number) => {
      this.bicicletasApi.list(idPropietario != null ? { idPropietario } : undefined).subscribe({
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
    };

    if (this.isAdmin() || this.isVigilante()) {
      loadList();
      return;
    }

    const user = this.auth.user();
    if (user) {
      loadList(user.idUsuario);
      return;
    }

    this.auth.me().subscribe({
      next: (u) => loadList(u.idUsuario),
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el usuario');
      },
    });
  }

  toggleEstado(b: Bicicleta): void {
    if (!this.isAdmin()) {
      return;
    }
    const next = b.estado === 'activa' ? 'inactiva' : 'activa';
    this.bicicletasApi.updateEstado(b.idBicicleta, next).subscribe({
      next: () => this.reload(),
      error: (err: HttpErrorResponse) => this.error.set(this.errMsg(err)),
    });
  }

  startCreate(): void {
    this.editingId.set(null);
    this.editingMarca.set('');
    this.form.reset({
      idPropietario: '',
      marca: '',
      color: '',
      tipo: '',
      tipoCual: '',
      numeroSerie: '',
    });
  }

  startEdit(b: Bicicleta): void {
    this.editingId.set(b.idBicicleta);
    this.editingMarca.set(b.marca);
    this.form.patchValue({
      marca: b.marca,
      color: b.color,
      tipo: b.tipo ?? '',
      tipoCual: b.tipo === 'otra' ? (b.tipoOtro ?? '') : '',
      numeroSerie: b.numeroSerie,
    });
    this.form.controls.numeroSerie.disable();
  }

  cancelForm(): void {
    this.editingId.set(null);
    this.editingMarca.set('');
    this.duenoAbierto.set(false);
    this.form.controls.numeroSerie.enable();
    this.form.reset({
      idPropietario: '',
      marca: '',
      color: '',
      tipo: '',
      tipoCual: '',
      numeroSerie: '',
    });
  }

  etiquetaTipo(b: Bicicleta): string {
    if (b.tipo === 'otra') {
      const cual = b.tipoOtro?.trim();
      return cual ? etiqueta(cual) : 'Otra';
    }
    return b.tipo ? etiqueta(b.tipo) : 'Sin tipo';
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
      this.error.set('Tu sesión no está lista. Vuelve a iniciar sesión.');
      return;
    }

    const raw = this.form.getRawValue();
    const tipo = raw.tipo || null;
    const cual = raw.tipoCual.trim();
    this.saving.set(true);

    const editId = this.editingId();
    if (editId == null) {
      const dueno = this.isVigilante() ? Number(raw.idPropietario) : user.idUsuario;
      this.bicicletasApi
        .create({
          idPropietario: dueno,
          marca: raw.marca,
          color: raw.color,
          tipo,
          numeroSerie: raw.numeroSerie,
          ...(tipo === 'otra' ? { tipoOtro: cual } : {}),
        })
        .subscribe({
          next: () => {
            this.saving.set(false);
            this.alerts.success('Bicicleta registrada.');
            this.cancelForm();
            this.reload();
          },
          error: (err: HttpErrorResponse) => {
            this.saving.set(false);
            this.error.set(this.errMsg(err));
          },
        });
      return;
    }

    this.bicicletasApi
      .update(editId, {
        marca: raw.marca,
        color: raw.color,
        tipo,
        tipoOtro: tipo === 'otra' ? cual : null,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.alerts.success('Bicicleta actualizada.');
          this.cancelForm();
          this.reload();
        },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.error.set(this.errMsg(err));
        },
      });
  }

  private syncCual(tipo: string): void {
    const cual = this.form.controls.tipoCual;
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
    return 'No se pudo guardar la bicicleta. Revisa los datos e inténtalo de nuevo.';
  }
}
