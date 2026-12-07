/** Espejo de app/schemas/usuario_schema.py */

export type TipoDocumento = 'CC' | 'TI' | 'CE' | 'PA';
export type EstadoUsuario = 'activo' | 'inactivo';

export interface Usuario {
  idUsuario: number;
  nombre: string;
  tipoDocumento: TipoDocumento;
  documento: string;
  correo: string;
  telefono: string | null;
  idRol: number;
  estado: EstadoUsuario;
  aceptaTratamientoDatos: boolean;
  creadoEn: string;
  actualizadoEn: string | null;
  creadoPor: number | null;
}

export interface UsuarioUpdate {
  nombre?: string;
  telefono?: string | null;
  correo?: string;
  claveActual?: string;
}

/** Respuesta de PATCH /usuarios/{id}: puede traer token nuevo si cambió el correo. */
export interface UsuarioUpdateResponse extends Usuario {
  accessToken?: string | null;
  tokenType?: string | null;
  rol?: string | null;
}
