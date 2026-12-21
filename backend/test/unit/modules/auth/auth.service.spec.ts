import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../../../../src/config/env.config';
import { AuthService } from '../../../../src/modules/auth/auth.service';
import { hashPassword } from '../../../../src/modules/auth/password';
import type { PrismaService } from '../../../../src/prisma/prisma.service';

describe('AuthService', () => {
  const now = new Date('2026-12-15T10:00:00.000Z');
  const config = {
    get: jest.fn((key: keyof AppEnv) =>
      key === 'AUTH_SECRET' ? 'test-auth-secret-key-minimum-16' : undefined,
    ),
  } as unknown as ConfigService<AppEnv, true>;

  function createPrismaMock() {
    const tx = {
      roles: {
        upsert: jest
          .fn()
          .mockImplementation(({ create }: { create: { code: string } }) =>
            Promise.resolve({ id: `role-${create.code}`, code: create.code }),
          ),
      },
      users: {
        create: jest.fn().mockResolvedValue({ id: 'user-1' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'user-1',
          full_name: 'Selamawit Tadesse',
          email: 'selam@wedora.et',
          phone: '+251911223344',
          status: 'active',
          created_at: now,
          user_roles: [{ roles: { code: 'customer' } }],
          organization_members: [
            {
              role: 'owner',
              organizations: {
                id: 'org-1',
                name: 'Selam Celebrations',
                slug: 'selam-celebrations-123456',
                organization_type: 'individual',
                deleted_at: null,
              },
            },
          ],
        }),
      },
      organizations: {
        create: jest.fn().mockResolvedValue({ id: 'org-1' }),
      },
      organization_members: {
        create: jest.fn().mockResolvedValue({ id: 'om-1' }),
      },
    };

    const prisma = {
      users: {
        count: jest.fn(),
        findFirst: jest.fn(),
      },
      refresh_tokens: {
        create: jest.fn().mockResolvedValue({ id: 'rt-1' }),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((arg: unknown) => {
        if (typeof arg === 'function') {
          return arg(tx);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    return { prisma, tx };
  }

  it('reports hasAdmin = false when no active admin exists', async () => {
    const { prisma } = createPrismaMock();
    prisma.users.count.mockResolvedValue(0);
    const service = new AuthService(prisma as unknown as PrismaService, config);

    await expect(service.getSetupStatus()).resolves.toEqual({ hasAdmin: false });
  });

  it('blocks setupAdmin once an active admin exists', async () => {
    const { prisma } = createPrismaMock();
    prisma.users.count.mockResolvedValue(1);
    const service = new AuthService(prisma as unknown as PrismaService, config);

    await expect(
      service.setupAdmin({
        fullName: 'Admin One',
        email: 'admin@wedora.et',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('registers a customer with an organization and returns tokens', async () => {
    const { prisma, tx } = createPrismaMock();
    prisma.users.findFirst.mockResolvedValue(null);
    const service = new AuthService(prisma as unknown as PrismaService, config);

    const session = await service.register({
      fullName: 'Selamawit Tadesse',
      email: 'selam@wedora.et',
      phone: '0911223344',
      password: 'password123',
      organizationName: 'Selam Celebrations',
      organizationType: 'individual',
    });

    expect(tx.users.create).toHaveBeenCalled();
    expect(tx.organizations.create).toHaveBeenCalled();
    expect(prisma.refresh_tokens.create).toHaveBeenCalled();
    expect(session.accessToken).toBeTruthy();
    expect(session.refreshToken).toBeTruthy();
    expect(session.user.platformRoles).toEqual(['customer']);
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    const { prisma } = createPrismaMock();
    prisma.users.findFirst.mockResolvedValue({ email: 'selam@wedora.et', phone: null });
    const service = new AuthService(prisma as unknown as PrismaService, config);

    await expect(
      service.register({
        fullName: 'Selamawit Tadesse',
        email: 'selam@wedora.et',
        password: 'password123',
        organizationType: 'individual',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects invalid password on login and suspended users', async () => {
    const { prisma } = createPrismaMock();
    const passwordHash = await hashPassword('correct-pass-1');
    prisma.users.findFirst.mockResolvedValue({
      id: 'user-1',
      full_name: 'Selam',
      email: 'selam@wedora.et',
      phone: null,
      status: 'active',
      password_hash: passwordHash,
      created_at: now,
      user_roles: [{ roles: { code: 'customer' } }],
      organization_members: [],
    });

    const service = new AuthService(prisma as unknown as PrismaService, config);

    await expect(
      service.login({ identifier: 'selam@wedora.et', password: 'wrong-pass-1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    prisma.users.findFirst.mockResolvedValue({
      id: 'user-2',
      full_name: 'Suspended',
      email: 'sus@wedora.et',
      phone: null,
      status: 'suspended',
      password_hash: passwordHash,
      created_at: now,
      user_roles: [{ roles: { code: 'customer' } }],
      organization_members: [],
    });

    await expect(
      service.login({ identifier: 'sus@wedora.et', password: 'correct-pass-1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('signs and verifies access tokens cleanly', async () => {
    const { prisma } = createPrismaMock();
    const passwordHash = await hashPassword('secret1234');
    const row = {
      id: 'user-1',
      full_name: 'Admin User',
      email: 'admin@wedora.et',
      phone: null,
      status: 'active',
      password_hash: passwordHash,
      created_at: now,
      user_roles: [{ roles: { code: 'admin' } }],
      organization_members: [],
    };
    prisma.users.findFirst.mockResolvedValue(row);

    const service = new AuthService(prisma as unknown as PrismaService, config);
    const session = await service.login({ identifier: 'admin@wedora.et', password: 'secret1234' });
    const verified = await service.verifyBearerToken(session.accessToken);

    expect(verified.id).toBe('user-1');
    expect(verified.platformRoles).toEqual(['admin']);
  });
});
