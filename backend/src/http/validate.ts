import type { z } from 'zod';
import { ValidationError } from '../errors';

/**
 * Parses untrusted input against a zod schema, converting failures into a
 * ValidationError whose message names the first offending field.
 */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const issues = result.error.issues.map((issue) => ({
    field: issue.path.join('.') || undefined,
    message: issue.message,
  }));
  const first = issues[0];
  const message = first.field ? `${first.field}: ${first.message}` : first.message;
  throw new ValidationError(message, issues);
}
