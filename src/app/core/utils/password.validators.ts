import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Misma política que `UsuarioRegister.password_segura` en voy_api. */
export const PASSWORD_RULES_HINT =
  'Usa 8 caracteres o más, con mayúscula, minúscula y número, y sin espacios.';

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
    return 'Escribe una contraseña.';
  }
  if (errors['passwordSpaces']) {
    return 'La contraseña no puede contener espacios';
  }
  if (errors['minlength']) {
    return 'Usa al menos 8 caracteres, con mayúscula, minúscula y número.';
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
