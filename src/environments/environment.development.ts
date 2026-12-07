/** Desarrollo local (`ng serve` / `npm start`). */
export const environment = {
  production: false,
  /** Relativo: el proxy de ng serve reenvía `/api` → `http://127.0.0.1:8000`. */
  apiUrl: '/api',
  apiHostLabel: 'local → 127.0.0.1:8000 (proxy /api)',
};
