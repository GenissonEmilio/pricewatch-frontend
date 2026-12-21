import type { RegisterInput } from '../../api/contract.generated';

export type RegistrationFields = RegisterInput & { confirmation: string };
export type RegistrationErrors = Partial<Record<keyof RegistrationFields, string>>;

type ValidationResult =
  | { ok: true; body: RegisterInput }
  | { ok: false; errors: RegistrationErrors };

export function validateRegistration(fields: RegistrationFields): ValidationResult {
  const name = fields.name.trim();
  const email = fields.email.trim().toLowerCase();
  const { password, confirmation } = fields;
  const errors: RegistrationErrors = {};

  const nameLength = Array.from(name).length;
  if (nameLength < 2 || nameLength > 120) {
    errors.name = 'Informe um nome de 2 a 120 caracteres.';
  }

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Informe um e-mail válido.';
  }

  const passwordLength = Array.from(password).length;
  if (passwordLength < 12 || passwordLength > 128) {
    errors.password = 'Use uma senha de 12 a 128 caracteres.';
  }

  if (!confirmation) {
    errors.confirmation = 'Confirme a senha.';
  } else if (confirmation !== password) {
    errors.confirmation = 'As senhas precisam ser iguais.';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, body: { name, email, password } };
}