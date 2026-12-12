import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { AuthService } from '../services/authService';
import { parse } from '../http/validate';
import { principalOf } from '../http/auth';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'must be a valid email address' }));

const registerSchema = z.object({
  name: z.string().trim().min(1, 'is required').max(100),
  email,
  password: z.string().min(8, 'must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'is required'),
});

/** POST /register, POST /login, GET /me */
export function authRoutes(auth: AuthService, authenticate: RequestHandler): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    res.status(201).json(await auth.register(parse(registerSchema, req.body)));
  });

  router.post('/login', async (req, res) => {
    res.json(await auth.login(parse(loginSchema, req.body)));
  });

  router.get('/me', authenticate, async (req, res) => {
    res.json({ user: await auth.getProfile(principalOf(req).id) });
  });

  return router;
}
