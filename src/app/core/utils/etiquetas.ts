import { Pipe, PipeTransform } from '@angular/core';

const ETIQUETAS: Record<string, string> = {
  urbana: 'Urbana',
  montaña: 'Montaña',
  ruta: 'Ruta',
  eléctrica: 'Eléctrica',
  otra: 'Otra',
  ciclista: 'Ciclista',
  vigilante: 'Vigilante',
  administrador: 'Administrador',
  libre: 'Libre',
  ocupado: 'Ocupado',
  reservado: 'Reservado',
  activa: 'Activa',
  activo: 'Activo',
  inactiva: 'Inactiva',
  inactivo: 'Inactivo',
  abierto: 'Abierto',
  cerrado: 'Cerrado',
  ingreso: 'Ingreso',
  salida: 'Salida',
};

export function etiqueta(valor: string | null | undefined): string {
  const raw = String(valor ?? '').trim();
  if (!raw) {
    return '';
  }
  const conocida = ETIQUETAS[raw.toLowerCase()];
  if (conocida) {
    return conocida;
  }
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function claseEstado(valor: string | null | undefined, inactivo = false): string {
  if (inactivo) {
    return 'bg-slate-200 text-slate-600';
  }
  const key = String(valor ?? '').trim().toLowerCase();
  if (key === 'reservado') {
    return 'bg-amber-100 text-amber-800';
  }
  if (key === 'inactivo' || key === 'inactiva' || key === 'cerrado') {
    return 'bg-slate-200 text-slate-600';
  }
  if (key === 'ocupado') {
    return 'bg-emerald-200 text-emerald-900';
  }
  return 'bg-emerald-100 text-emerald-800';
}

export function textoEstado(valor: string | null | undefined, inactivo = false): string {
  if (inactivo) {
    return 'Fuera de servicio';
  }
  return etiqueta(valor);
}

@Pipe({ name: 'etiqueta' })
export class EtiquetaPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return etiqueta(value);
  }
}
