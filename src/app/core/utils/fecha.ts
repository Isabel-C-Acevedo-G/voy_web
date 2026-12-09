import { Pipe, PipeTransform } from '@angular/core';

import { parseApiDateTime } from './api-datetime';

export function formatoFecha(value: string | Date | null | undefined): string {
  const date = parseApiDateTime(value ?? null);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const parts = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const leer = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const periodo = leer('dayPeriod').replace(/[\u00a0\u202f\u2009]/g, ' ');
  return `${leer('day')} ${leer('month')} ${leer('year')}, ${leer('hour')}:${leer('minute')} ${periodo}`;
}

@Pipe({ name: 'fecha' })
export class FechaPipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return formatoFecha(value);
  }
}
