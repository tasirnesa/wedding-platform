import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import {
  normalizePhoneNumber,
  type AuthSession,
  type AuthSetupStatus,
  type AuthUser,
  type LoginInput,
  type OrganizationType,
  type PlatformRole,
  type RegisterInput,
  type SetupAdminInput,
  type UserStatus,
} from '@wedora/shared';
import type { AppEnv } from '../../config/env.config';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, verifyPassword } from './password';
import { generateRefreshToken, hashOpaqueToken, signAccessToken, verifyAccessToken } from './token';

const REFRESH_TTL_DAYS = 14;

const ROLE_DEFINITIONS: { code: PlatformRole; name: string; description: string }[] = [
  { code: 'admin', name: 'Platform Admin', description: 'Full platform operations access' },
  { code: 'operator', name: 'Platform Operator', description: 'Operations and support access' },
  { code: 'customer', name: 'Customer', description: 'Couple or wedding planner account' },
];

const AUTH_USER_SELECT = {
  id: true,
  full_name: true,
  email: true,
  phone: true,
  status: true,
  created_at: true,
  user_roles: {
    select: {
      roles: { select: { code: true } },
    },
  },
  organization_members: {
    where: { status: 'active' },
    select: {
      role: true,
      organizations: {
        select: {
          id: true,
          name: true,
          slug: true,
          organization_type: true,
          deleted_at: true,
        },
      },
    },
  },
} satisfies Prisma.usersSelect;

type AuthUserRow = Prisma.usersGetPayload<{ select: typeof AUTH_USER_SELECT }>;

function toAuthUser(row: AuthUserRow): AuthUser {
  const platformRoles = row.user_roles.map((ur) => ur.roles.code as PlatformRole);
  const organizations = row.organization_members
    .filter((om) => om.organizations.deleted_at === null)
    .map((om) => ({
      id: om.organizations.id,
      name: om.organizations.name,
      slug: om.organizations.slug,
      organizationType: om.organizations.organization_type as OrganizationType,
      role: om.role,
    }));

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    status: row.status as UserStatus,
    platformRoles: platformRoles.length > 0 ? platformRoles : ['customer'],
    organizations,
    createdAt: row.created_at.toISOString(),
  };
}

function buildOrgSlug(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = randomBytes(3).toString('hex');
  return `${base || 'wedora-org'}-${suffix}`;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async ensurePlatformRoles(
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<Record<PlatformRole, string>> {
    const map = {} as Record<PlatformRole, string>;
    for (const def of ROLE_DEFINITIONS) {
      const row = await tx.roles.upsert({
        where: { code: def.code },
        update: {},
        create: { code: def.code, name: def.name, description: def.description },
        select: { id: true, code: true },
      });
      map[row.code as PlatformRole] = row.id;
    }
    return map;
  }

  async getSetupStatus(): Promise<AuthSetupStatus> {
    const count = await this.prisma.users.count({
      where: {
        deleted_at: null,
        status: 'active',
        user_roles: { some: { roles: { code: 'admin' } } },
      },
    });
    return { hasAdmin: count > 0 };
  }

  async setupAdmin(input: SetupAdminInput): Promise<AuthSession> {
    const status = await this.getSetupStatus();
    if (status.hasAdmin) {
      throw new ForbiddenException('An admin account already exists');
    }
    return this.createUserWithRole({
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      password: input.password,
      role: 'admin',
      organizationName: `${input.fullName} Admin`,
      organizationType: 'individual',
    });
  }

  async register(input: RegisterInput): Promise<AuthSession> {
    return this.createUserWithRole({
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      password: input.password,
      role: 'customer',
      organizationName: input.organizationName?.trim() || `${input.fullName} Celebrations`,
      organizationType: input.organizationType,
    });
  }

  async login(input: LoginInput): Promise<AuthSession> {
    const rawIdentifier = input.identifier.trim();
    const isEmail = rawIdentifier.includes('@');
    const normalizedPhone = isEmail ? null : normalizePhoneNumber(rawIdentifier);

    const userRow = await this.prisma.users.findFirst({
      where: {
        deleted_at: null,
        ...(isEmail
          ? { email: rawIdentifier.toLowerCase() }
          : { phone: normalizedPhone ?? rawIdentifier }),
      },
      select: {
        ...AUTH_USER_SELECT,
        password_hash: true,
      },
    });

    if (!userRow || !userRow.password_hash) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }

    const passwordValid = await verifyPassword(input.password, userRow.password_hash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }

    if (userRow.status !== 'active') {
      throw new ForbiddenException('Your account is suspended');
    }

    const user = toAuthUser(userRow);
    return this.issueSession(user);
  }

  async refresh(rawRefreshToken: string): Promise<AuthSession> {
    const tokenHash = hashOpaqueToken(rawRefreshToken);
    const existing = await this.prisma.refresh_tokens.findUnique({
      where: { token_hash: tokenHash },
      select: {
        id: true,
        user_id: true,
        expires_at: true,
        revoked_at: true,
      },
    });

    if (!existing || existing.revoked_at !== null || existing.expires_at <= new Date()) {
      throw new UnauthorizedException('Session expired; please sign in again');
    }

    const userRow = await this.prisma.users.findFirst({
      where: { id: existing.user_id, deleted_at: null },
      select: AUTH_USER_SELECT,
    });
    if (!userRow || userRow.status !== 'active') {
      throw new UnauthorizedException('Account is no longer active');
    }

    const newRefresh = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await this.prisma.$transaction([
      this.prisma.refresh_tokens.update({
        where: { id: existing.id },
        data: { revoked_at: new Date() },
      }),
      this.prisma.refresh_tokens.create({
        data: {
          user_id: userRow.id,
          token_hash: hashOpaqueToken(newRefresh),
          expires_at: expiresAt,
        },
      }),
    ]);

    const user = toAuthUser(userRow);
    const accessToken = signAccessToken(
      user.id,
      user.platformRoles,
      this.config.get('AUTH_SECRET'),
    );
    return { accessToken, refreshToken: newRefresh, user };
  }

  async logout(rawRefreshToken: string): Promise<void> {
    if (!rawRefreshToken.trim()) return;
    await this.prisma.refresh_tokens.updateMany({
      where: { token_hash: hashOpaqueToken(rawRefreshToken), revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }

  async getMe(userId: string): Promise<AuthUser> {
    const row = await this.prisma.users.findFirst({
      where: { id: userId, deleted_at: null },
      select: AUTH_USER_SELECT,
    });
    if (!row || row.status !== 'active') {
      throw new UnauthorizedException('User account not found or suspended');
    }
    return toAuthUser(row);
  }

  async verifyBearerToken(token: string): Promise<AuthUser> {
    const payload = verifyAccessToken(token, this.config.get('AUTH_SECRET'));
    if (!payload) {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    return this.getMe(payload.sub);
  }

  async createUserWithRole(params: {
    fullName: string;
    email: string | null;
    phone: string | null;
    password: string;
    role: PlatformRole;
    organizationName: string;
    organizationType: OrganizationType;
  }): Promise<AuthSession> {
    const duplicate = await this.prisma.users.findFirst({
      where: {
        deleted_at: null,
        OR: [
          ...(params.email ? [{ email: params.email }] : []),
          ...(params.phone ? [{ phone: params.phone }] : []),
        ],
      },
      select: { email: true, phone: true },
    });

    if (duplicate) {
      if (params.email && duplicate.email?.toLowerCase() === params.email.toLowerCase()) {
        throw new ConflictException('An account with this email already exists');
      }
      throw new ConflictException('An account with this phone number already exists');
    }

    const passwordHash = await hashPassword(params.password);
    const userRow = await this.prisma.$transaction(async (tx) => {
      const roleIds = await this.ensurePlatformRoles(tx);
      const createdUser = await tx.users.create({
        data: {
          full_name: params.fullName,
          email: params.email,
          phone: params.phone,
          password_hash: passwordHash,
          status: 'active',
          user_roles: {
            create: { role_id: roleIds[params.role] },
          },
        },
        select: { id: true },
      });

      const org = await tx.organizations.create({
        data: {
          name: params.organizationName,
          slug: buildOrgSlug(params.organizationName),
          owner_user_id: createdUser.id,
          organization_type: params.organizationType,
          status: 'active',
        },
        select: { id: true },
      });

      await tx.organization_members.create({
        data: {
          organization_id: org.id,
          user_id: createdUser.id,
          role: 'owner',
          status: 'active',
        },
      });

      return tx.users.findUniqueOrThrow({
        where: { id: createdUser.id },
        select: AUTH_USER_SELECT,
      });
    });

    const user = toAuthUser(userRow);
    return this.issueSession(user);
  }

  private async issueSession(user: AuthUser): Promise<AuthSession> {
    const accessToken = signAccessToken(
      user.id,
      user.platformRoles,
      this.config.get('AUTH_SECRET'),
    );
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await this.prisma.refresh_tokens.create({
      data: {
        user_id: user.id,
        token_hash: hashOpaqueToken(refreshToken),
        expires_at: expiresAt,
      },
    });

    return { accessToken, refreshToken, user };
  }
}
