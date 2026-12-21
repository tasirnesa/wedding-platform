import { BadRequestException } from '@nestjs/common';

/** The body of every 400 that is about the request's content: one entry per invalid field. */
export function validationFailed(errors: { path: string; message: string }[]): BadRequestException {
  return new BadRequestException({ message: 'Validation failed', errors });
}
