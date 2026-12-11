import { describe, expect, it } from 'vitest';
import { validateLogin, validateRegister } from './auth-validation.js';

describe('validateLogin', () => {
  it('accepts valid input', () => {
    expect(validateLogin({ email: 'asha@example.com', password: 'x' })).toEqual({});
  });

  it('requires both fields', () => {
    expect(validateLogin({ email: '  ', password: '' })).toEqual({
      email: 'Enter your email address',
      password: 'Enter your password',
    });
  });

  it('rejects a malformed email', () => {
    expect(validateLogin({ email: 'not-an-email', password: 'x' }).email).toBe('Enter a valid email address');
  });
});

describe('validateRegister', () => {
  const valid = { name: 'Asha Rao', email: 'asha@example.com', password: 'Password123' };

  it('accepts valid input', () => {
    expect(validateRegister(valid)).toEqual({});
  });

  it('requires name, email and password', () => {
    expect(validateRegister({ name: '', email: '', password: '' })).toEqual({
      name: 'Enter your name',
      email: 'Enter your email address',
      password: 'Choose a password',
    });
  });

  it('enforces the password length the API enforces (8 to 72)', () => {
    expect(validateRegister({ ...valid, password: 'short' }).password).toBe('Use at least 8 characters');
    expect(validateRegister({ ...valid, password: 'x'.repeat(73) }).password).toBe('Use at most 72 characters');
    expect(validateRegister({ ...valid, password: 'x'.repeat(72) }).password).toBeUndefined();
  });

  it('limits the name to 100 characters', () => {
    expect(validateRegister({ ...valid, name: 'a'.repeat(101) }).name).toBe('Name must be 100 characters or fewer');
  });

  it('rejects a malformed email', () => {
    expect(validateRegister({ ...valid, email: 'nope@' }).email).toBe('Enter a valid email address');
  });
});
