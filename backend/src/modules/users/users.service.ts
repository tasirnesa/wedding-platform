import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CreateUserAdminInput,
  ManagedUserSummary,
  PlatformRole,
  UpdateUserAdminInput,
  UserStatus,
} from '@wedora/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';

const SYSTEM_DEMO_EMAIL = 'demo@wedora.local';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async listUsers(search?: string): Promise<ManagedUserSummary[]> {
    const trimmed = search?.trim();
    const users = await this.prisma.users.findMany({
      where: {
        deleted_at: null,
        email: { not: SYSTEM_DEMO_EMAIL },
        ...(trimmed
          ? {
              OR: [
                { full_name: { contains: trimmed, mode: 'insensitive' } },
                { email: { contains: trimmed, mode: 'insensitive' } },
                { phone: { contains: trimmed } },
              ],
            }
          : {}),
      },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        full_name: true,
        email: true,
        phone: true,
        status: true,
        created_at: true,
        user_roles: {
          select: { roles: { select: { code: true } } },
        },
        _count: {
          select: { wedding_members: true, weddings: true },
        },
      },
    });

    return users.map((u) => {
      const roles = u.user_roles.map((ur) => ur.roles.code as PlatformRole);
      return {
        id: u.id,
        fullName: u.full_name,
        email: u.email,
        phone: u.phone,
        status: u.status as UserStatus,
        platformRoles: roles.length > 0 ? roles : ['customer'],
        weddingCount: u._count.wedding_members + u._count.weddings,
        createdAt: u.created_at.toISOString(),
      };
    });
  }

  async createUser(input: CreateUserAdminInput): Promise<ManagedUserSummary> {
    const session = await this.auth.createUserWithRole({
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      password: input.password,
      role: input.platformRole,
      organizationName: `${input.fullName} Celebrations`,
      organizationType: 'individual',
    });

    return {
      id: session.user.id,
      fullName: session.user.fullName,
      email: session.user.email,
      phone: session.user.phone,
      status: session.user.status,
      platformRoles: session.user.platformRoles,
      weddingCount: 0,
      createdAt: session.user.createdAt,
    };
  }

  async updateUser(
    targetUserId: string,
    actingUserId: string,
    input: UpdateUserAdminInput,
  ): Promise<ManagedUserSummary> {
    const target = await this.prisma.users.findFirst({
      where: { id: targetUserId, deleted_at: null },
      select: {
        id: true,
        status: true,
        user_roles: { select: { roles: { select: { code: true } } } },
      },
    });

    if (!target) {
      throw new NotFoundException('User not found');
    }

    if (input.status === 'suspended' && targetUserId === actingUserId) {
      throw new BadRequestException('You cannot suspend your own account');
    }

    const wasAdmin = target.user_roles.some((ur) => ur.roles.code === 'admin');
    const willRemoveAdmin = input.platformRole && input.platformRole !== 'admin';
    const willSuspendAdmin = input.status === 'suspended';

    if (wasAdmin && (willRemoveAdmin || willSuspendAdmin)) {
      const otherActiveAdmins = await this.prisma.users.count({
        where: {
          id: { not: targetUserId },
          deleted_at: null,
          status: 'active',
          user_roles: { some: { roles: { code: 'admin' } } },
        },
      });
      if (otherActiveAdmins === 0) {
        throw new BadRequestException('At least one active admin account must remain');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      if (input.status) {
        await tx.users.update({
          where: { id: targetUserId },
          data: { status: input.status, updated_at: new Date() },
        });
        if (input.status === 'suspended') {
          await tx.refresh_tokens.updateMany({
            where: { user_id: targetUserId, revoked_at: null },
            data: { revoked_at: new Date() },
          });
        }
      }

      if (input.platformRole) {
        const roleIds = await this.auth.ensurePlatformRoles(tx);
        await tx.user_roles.deleteMany({ where: { user_id: targetUserId } });
        await tx.user_roles.create({
          data: { user_id: targetUserId, role_id: roleIds[input.platformRole] },
        });
      }
    });

    const refreshed = await this.prisma.users.findUniqueOrThrow({
      where: { id: targetUserId },
      select: {
        id: true,
        full_name: true,
        email: true,
        phone: true,
        status: true,
        created_at: true,
        user_roles: { select: { roles: { select: { code: true } } } },
        _count: { select: { wedding_members: true, weddings: true } },
      },
    });

    return {
      id: refreshed.id,
      fullName: refreshed.full_name,
      email: refreshed.email,
      phone: refreshed.phone,
      status: refreshed.status as UserStatus,
      platformRoles: refreshed.user_roles.map((ur) => ur.roles.code as PlatformRole),
      weddingCount: refreshed._count.wedding_members + refreshed._count.weddings,
      createdAt: refreshed.created_at.toISOString(),
    };
  }
}
