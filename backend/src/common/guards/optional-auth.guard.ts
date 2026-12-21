import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthUser } from '@wedora/shared';
import { AuthService } from '../../modules/auth/auth.service';

/** Attaches `request.user` when a Bearer token is supplied, without rejecting anonymous callers. */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      user?: AuthUser;
    }>();
    const header = request.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return true;
    }
    const token = header.slice('Bearer '.length).trim();
    if (token) {
      request.user = await this.auth.verifyBearerToken(token);
    }
    return true;
  }
}
