import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Misma política que `UsuarioRegister.password_segura` en voy_api. */
export const PASSWORD_RULES_HINT =
  'Mín. 8 · mayúscula · minúscula · número · sin espacios';

export function strongPasswordValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '');
    if (!value) {
      return null;
    }
    if (value.includes(' ')) {
      return { passwordSpaces: true };
    }
    if (value.length < 8) {
      return { minlength: { requiredLength: 8, actualLength: value.length } };
    }
    if (!/[A-Z]/.test(value)) {
      return { passwordUppercase: true };
    }
    if (!/[a-z]/.test(value)) {
      return { passwordLowercase: true };
    }
    if (!/\d/.test(value)) {
      return { passwordDigit: true };
    }
    return null;
  };
}

export function passwordErrorMessage(errors: ValidationErrors | null | undefined): string | null {
  if (!errors) {
    return null;
  }
  if (errors['required']) {
    return 'La clave es obligatoria';
  }
  if (errors['passwordSpaces']) {
    return 'La contraseña no puede contener espacios';
  }
  if (errors['minlength']) {
    return 'La contraseña debe tener al menos 8 caracteres';
  }
  if (errors['passwordUppercase']) {
    return 'La contraseña debe incluir una mayúscula';
  }
  if (errors['passwordLowercase']) {
    return 'La contraseña debe incluir una minúscula';
  }
  if (errors['passwordDigit']) {
    return 'La contraseña debe incluir un número';
  }
  return null;
}

/** Limpia el prefijo "Value error, " que Pydantic/FastAPI agrega a 422. */
export function cleanApiDetail(detail: string): string {
  return detail.replace(/^Value error,\s*/i, '').trim();
}
