import { execSync } from 'node:child_process';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUri: string;
  }
}

/** Uses a locally installed `mongod` when available to avoid downloading a binary. */
function findSystemMongod(): string | undefined {
  if (process.env.MONGOMS_SYSTEM_BINARY) return process.env.MONGOMS_SYSTEM_BINARY;
  try {
    const cmd = process.platform === 'win32' ? 'where mongod' : 'which mongod';
    return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split(/\r?\n/)[0].trim() || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Starts one throwaway MongoDB server for the whole test run. Each test file
 * then works in its own database on that server (see tests/setup.ts).
 */
export default async function setup(project: TestProject) {
  const systemBinary = findSystemMongod();
  const server = await MongoMemoryServer.create(systemBinary ? { binary: { systemBinary } } : {});
  project.provide('mongoUri', server.getUri());
  return async () => {
    await server.stop();
  };
}
