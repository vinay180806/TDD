/** Loads ./.env when present (Node 20.12+ built-in, no dotenv dependency). */
export function loadDotEnv(file = '.env'): void {
  try {
    process.loadEnvFile(file);
  } catch {
    // No .env file - rely on real environment variables and defaults.
  }
}
