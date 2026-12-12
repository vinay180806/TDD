/** Core domain types shared across repositories, services and routes. */

export type Role = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
}

/** The safe-to-expose subset of a user. */
export type PublicUser = Pick<User, 'id' | 'name' | 'email' | 'role'>;

/** Claims carried inside the JWT and attached to authenticated requests. */
export interface AuthPrincipal {
  id: number;
  role: Role;
}

export const toPublicUser = ({ id, name, email, role }: User): PublicUser => ({ id, name, email, role });
