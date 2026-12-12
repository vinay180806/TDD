/**
 * Centralised runtime configuration, read once from environment variables.
 * Sensible defaults keep local development friction-free.
 */
export interface AppConfig {
  port: number;
  mongoUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin: string;
  admin: { email: string; password: string; name: string };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.PORT ?? 4000),
    mongoUri: env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/ticket_booking',
    jwtSecret: env.JWT_SECRET ?? 'dev-only-secret-change-me',
    jwtExpiresIn: env.JWT_EXPIRES_IN ?? '1d',
    corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:5173',
    admin: {
      email: env.ADMIN_EMAIL ?? 'admin@example.com',
      password: env.ADMIN_PASSWORD ?? 'Admin@12345',
      name: env.ADMIN_NAME ?? 'Administrator',
    },
  };
}
