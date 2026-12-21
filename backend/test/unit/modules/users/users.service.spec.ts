import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthService } from '../../../../src/modules/auth/auth.service';
import { UsersService } from '../../../../src/modules/users/users.service';
import type { PrismaService } from '../../../../src/prisma/prisma.service';

describe('UsersService', () => {
  const createdAt = new Date('2026-12-15T10:00:00.000Z');

  function makeHarness() {
    const tx = {
      users: { update: jest.fn() },
      refresh_tokens: { updateMany: jest.fn() },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
    };

    const prisma = {
      users: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    };

    const auth = {
      ensurePlatformRoles: jest.fn().mockResolvedValue({
        admin: 'role-admin',
        operator: 'role-operator',
        customer: 'role-customer',
      }),
      createUserWithRole: jest.fn(),
    };

    const service = new UsersService(
      prisma as unknown as PrismaService,
      auth as unknown as AuthService,
    );

    return { service, prisma, tx, auth };
  }

  it('lists managed users with normalized role and wedding counts', async () => {
    const { service, prisma } = makeHarness();
    prisma.users.findMany.mockResolvedValue([
      {
        id: 'u-1',
        full_name: 'Dawit Bekele',
        email: 'dawit@wedora.et',
        phone: '+251911000111',
        status: 'active',
        created_at: createdAt,
        user_roles: [{ roles: { code: 'operator' } }],
        _count: { wedding_members: 1, weddings: 2 },
      },
    ]);

    const result = await service.listUsers('Dawit');
    expect(result).toEqual([
      {
        id: 'u-1',
        fullName: 'Dawit Bekele',
        email: 'dawit@wedora.et',
        phone: '+251911000111',
        status: 'active',
        platformRoles: ['operator'],
        weddingCount: 3,
        createdAt: createdAt.toISOString(),
      },
    ]);
  });

  it('prevents an admin from suspending themselves or removing the last active admin', async () => {
    const { service, prisma } = makeHarness();
    prisma.users.findFirst.mockResolvedValue({
      id: 'admin-1',
      status: 'active',
      user_roles: [{ roles: { code: 'admin' } }],
    });

    await expect(
      service.updateUser('admin-1', 'admin-1', { status: 'suspended' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.users.count.mockResolvedValue(0);
    await expect(
      service.updateUser('admin-1', 'other-admin', { platformRole: 'customer' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws NotFoundException when updating a non-existent user', async () => {
    const { service, prisma } = makeHarness();
    prisma.users.findFirst.mockResolvedValue(null);

    await expect(
      service.updateUser('missing-id', 'admin-1', { status: 'suspended' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('revokes refresh tokens and updates role when suspending a user', async () => {
    const { service, prisma, tx } = makeHarness();
    prisma.users.findFirst.mockResolvedValue({
      id: 'user-2',
      status: 'active',
      user_roles: [{ roles: { code: 'customer' } }],
    });
    prisma.users.findUniqueOrThrow.mockResolvedValue({
      id: 'user-2',
      full_name: 'Hanna Tesfaye',
      email: 'hanna@wedora.et',
      phone: null,
      status: 'suspended',
      created_at: createdAt,
      user_roles: [{ roles: { code: 'operator' } }],
      _count: { wedding_members: 0, weddings: 0 },
    });

    const updated = await service.updateUser('user-2', 'admin-1', {
      status: 'suspended',
      platformRole: 'operator',
    });

    expect(tx.refresh_tokens.updateMany).toHaveBeenCalled();
    expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({ where: { user_id: 'user-2' } });
    expect(tx.user_roles.create).toHaveBeenCalledWith({
      data: { user_id: 'user-2', role_id: 'role-operator' },
    });
    expect(updated.status).toBe('suspended');
    expect(updated.platformRoles).toEqual(['operator']);
  });
});
