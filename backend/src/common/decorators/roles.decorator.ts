import { SetMetadata } from '@nestjs/common';
import type { PlatformRole } from '@wedora/shared';

export const PLATFORM_ROLES_KEY = 'platform_roles';

/** Restricts an endpoint to users who hold at least one of the specified platform roles. */
export const RequirePlatformRoles = (...roles: PlatformRole[]) =>
  SetMetadata(PLATFORM_ROLES_KEY, roles);
