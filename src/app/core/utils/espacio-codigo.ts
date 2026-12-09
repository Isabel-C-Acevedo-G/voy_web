export function codigoEspacio(codigo: string | null | undefined): string {
  return String(codigo ?? '').trim().toUpperCase();
}
