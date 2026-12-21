import { PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { validationFailed } from '../utils/validation-failed';

/**
 * Validates a request value against a Zod schema and hands the parsed result to the handler.
 * On failure the response is 400 with one entry per invalid field.
 */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw validationFailed(
        result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      );
    }
    return result.data;
  }
}
