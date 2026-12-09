import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const TELEFONO_DIGITOS = 10;
export const TELEFONO_ERROR = 'El teléfono debe tener exactamente 10 dígitos.';

export function telefonoValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = String(control.value ?? '').trim();
    return /^\d{10}$/.test(raw) ? null : { telefono: true };
  };
}

export function dejarSoloDigitos(control: AbstractControl, event: Event): void {
  const input = event.target as HTMLInputElement;
  const digits = input.value.replace(/\D/g, '').slice(0, TELEFONO_DIGITOS);
  if (input.value === digits) {
    return;
  }
  control.setValue(digits);
  input.value = digits;
}
