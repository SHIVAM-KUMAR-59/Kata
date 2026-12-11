import type { Request, Response } from 'express';
import { parseOrThrow } from '../../lib/validate.js';
import { loginUser, registerUser } from './auth.service.js';
import { loginSchema, registerSchema } from './auth.validation.js';

export async function registerController(request: Request, response: Response): Promise<void> {
  const input = parseOrThrow(registerSchema, request.body);
  const user = await registerUser(input);
  response.status(201).json({ user });
}

export async function loginController(request: Request, response: Response): Promise<void> {
  const input = parseOrThrow(loginSchema, request.body);
  const result = await loginUser(input);
  response.status(200).json(result);
}
