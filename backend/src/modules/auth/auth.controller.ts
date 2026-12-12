import type { Request, Response } from 'express';
import type { AuthService } from './auth.service';
import { loginSchema, registerSchema } from './auth.schemas';

/** HTTP only: parse input, call the service, shape the response. Express 5 forwards async errors. */
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const input = registerSchema.parse(req.body);
    res.status(201).json(await this.auth.register(input));
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const input = loginSchema.parse(req.body);
    res.json(await this.auth.login(input));
  };
}