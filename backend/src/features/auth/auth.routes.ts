import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { loginController, registerController } from './auth.controller.js';

export const authRouter: Router = Router();
authRouter.post('/register', asyncHandler(registerController));
authRouter.post('/login', asyncHandler(loginController));
