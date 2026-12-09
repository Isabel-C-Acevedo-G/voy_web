import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { Espacio } from '../../core/models/espacio.model';
import { AlertService } from '../../core/services/alert.service';
import { AuthService } from '../../core/services/auth.service';
import { EspacioService } from '../../core/services/espacio.service';
import { codigoEspacio } from '../../core/utils/espacio-codigo';
import { FechaPipe } from '../../core/utils/fecha';
import { Estado } from '../../shared/estado/estado';
import { Vacio } from '../../shared/vacio/vacio';
import { DEFAULT_PAGE_SIZE, Pagination, pageSlice } from '../../shared/pagination/pagination';
import { FormListPage } from '../../shared/form-list-page/form-list-page';
import { ListPage } from '../../shared/list-page/list-page';
import { Loading } from '../../shared/loading/loading';

@Component({
  selector: 'app-espacios',
  imports: [ReactiveFormsModule, FechaPipe, Pagination, FormListPage, ListPage, Loading, Estado, Vacio],
  templateUrl: './espacios.html',
  styleUrl: './espacios.css',
  host: { class: 'block' },
})
export class Espacios implements OnInit {
  private readonly espaciosApi = inject(EspacioService);
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Espacio[]>([]);
  readonly page = signal(1);
  readonly pageSize = DEFAULT_PAGE_SIZE;
  readonly pageItems = computed(() => pageSlice(this.items(), this.page(), this.pageSize));
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly editingId = signal<number | null>(null);
  readonly isAdmin = computed(() => this.auth.rol() === 'administrador');
  readonly codigoDe = codigoEspacio;

  readonly form = this.fb.nonNullable.group({
    codigo: ['', [Validators.required, Validators.maxLength(20)]],
    activo: [true],
  });

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.espaciosApi.list().subscribe({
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

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ codigo: '', activo: true });
  }

  startEdit(e: Espacio): void {
    this.editingId.set(e.idEspacio);
    this.form.patchValue({ codigo: codigoEspacio(e.codigo), activo: e.activo });
  }

  campoError(control: AbstractControl, vacio: string): string | null {
    if (!control.touched || !control.invalid) {
      return null;
    }
    if (control.hasError('duplicado')) {
      return 'Ese código ya existe.';
    }
    return vacio;
  }

  mayusculasCodigo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const upper = input.value.toUpperCase();
    if (input.value === upper) {
      return;
    }
    this.form.controls.codigo.setValue(upper);
    input.value = upper;
  }

  submit(): void {
    if (!this.isAdmin()) {
      return;
    }
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const codigo = codigoEspacio(raw.codigo);
    this.form.controls.codigo.setValue(codigo);
    const id = this.editingId();
    const duplicado =
      codigo.length > 0 &&
      this.items().some((e) => codigoEspacio(e.codigo) === codigo && e.idEspacio !== id);
    if (duplicado) {
      this.form.controls.codigo.setErrors({ duplicado: true });
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const req =
      id == null
        ? this.espaciosApi.create({ codigo, activo: raw.activo })
        : this.espaciosApi.update(id, { codigo, activo: raw.activo });

    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.alerts.success(id == null ? 'Espacio creado.' : 'Espacio actualizado.');
        this.editingId.set(null);
        this.form.reset({ codigo: '', activo: true });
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
    return 'No se pudo guardar el espacio. Revisa el código e inténtalo de nuevo.';
  }
}
