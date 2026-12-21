import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '@wedora/shared';

/** Extracts the authenticated user attached by JwtAuthGuard or OptionalAuthGuard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    return request.user;
  },
);
