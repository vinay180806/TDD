import type { RequestHandler } from 'express';
import type { AuthPrincipal } from '../domain/types';
import type { TokenService } from '../services/tokenService';
import { ForbiddenError, UnauthorizedError } from '../errors';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Populated by `authenticate` for protected routes. */
      principal?: AuthPrincipal;
    }
  }
}

/** Requires a valid `Authorization: Bearer <jwt>` header. */
export const authenticate =
  (tokens: TokenService): RequestHandler =>
  (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedError();
    req.principal = tokens.verify(token);
    next();
  };

/** Must run after `authenticate`; restricts the route to administrators. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.principal?.role !== 'admin') throw new ForbiddenError('Admin privileges are required');
  next();
};

/** Returns the authenticated principal, asserting that `authenticate` ran. */
export function principalOf(req: { principal?: AuthPrincipal }): AuthPrincipal {
  if (!req.principal) throw new UnauthorizedError();
  return req.principal;
}
