export type LoginValues = Record<'email' | 'password', string>;
export type RegisterValues = Record<'name' | 'email' | 'password', string>;

type Errors<V> = Partial<Record<keyof V, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function emailError(email: string): string | undefined {
  const value = email.trim();
  if (!value) return 'Enter your email address';
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address';
  return undefined;
}

export function validateLogin(values: LoginValues): Errors<LoginValues> {
  const errors: Errors<LoginValues> = {};
  const email = emailError(values.email);
  if (email) errors.email = email;
  if (!values.password) errors.password = 'Enter your password';
  return errors;
}

/** Mirrors the API's rules (name up to 100 characters, password 8 to 72). */
export function validateRegister(values: RegisterValues): Errors<RegisterValues> {
  const errors: Errors<RegisterValues> = {};

  const name = values.name.trim();
  if (!name) errors.name = 'Enter your name';
  else if (name.length > 100) errors.name = 'Name must be 100 characters or fewer';

  const email = emailError(values.email);
  if (email) errors.email = email;

  if (!values.password) errors.password = 'Choose a password';
  else if (values.password.length < 8) errors.password = 'Use at least 8 characters';
  else if (values.password.length > 72) errors.password = 'Use at most 72 characters';

  return errors;
}
