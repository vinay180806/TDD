import jwt, { type SignOptions } from 'jsonwebtoken';
import type { AuthPrincipal, Role } from '../domain/types';
import { UnauthorizedError } from '../errors';

/** Issues and verifies stateless JWT access tokens. */
export class TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  sign(principal: AuthPrincipal): string {
    return jwt.sign({ role: principal.role }, this.secret, {
      subject: String(principal.id),
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    });
  }

  verify(token: string): AuthPrincipal {
    try {
      const payload = jwt.verify(token, this.secret) as jwt.JwtPayload & { role: Role };
      return { id: Number(payload.sub), role: payload.role };
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
  }
}
