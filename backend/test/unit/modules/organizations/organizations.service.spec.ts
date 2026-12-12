import { Prisma } from '@prisma/client';
import { OrganizationsService } from '../../../../src/modules/organizations/organizations.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

describe('OrganizationsService', () => {
  let tx: { users: { create: jest.Mock }; organizations: { create: jest.Mock } };
  let prisma: { organizations: { findUnique: jest.Mock }; $transaction: jest.Mock };
  let service: OrganizationsService;

  beforeEach(() => {
    tx = {
      users: { create: jest.fn().mockResolvedValue({ id: 'user-1' }) },
      organizations: {
        create: jest.fn().mockResolvedValue({ id: 'org-1', slug: 'demo' }),
      },
    };
    prisma = {
      organizations: { findUnique: jest.fn() },
      $transaction: jest.fn(),
    };
    // Runs the callback against the mocked tables, as a real transaction would.
    prisma.$transaction.mockImplementation(async (work: (tables: typeof tx) => Promise<unknown>) =>
      work(tx),
    );
    service = new OrganizationsService(prisma as unknown as PrismaService);
  });

  describe('findDemo', () => {
    it('returns the demo organization when it exists', async () => {
      prisma.organizations.findUnique.mockResolvedValue({ id: 'org-1', slug: 'demo' });

      await expect(service.findDemo()).resolves.toEqual({ id: 'org-1', slug: 'demo' });
      expect(prisma.organizations.findUnique).toHaveBeenCalledWith({
        where: { slug: 'demo' },
        select: { id: true, slug: true },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('returns null when it does not exist, without creating anything', async () => {
      prisma.organizations.findUnique.mockResolvedValue(null);

      await expect(service.findDemo()).resolves.toBeNull();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('ensureDemoOrganization', () => {
    it('reuses the existing demo organization without writing', async () => {
      prisma.organizations.findUnique.mockResolvedValue({ id: 'org-1', slug: 'demo' });

      await expect(service.ensureDemoOrganization()).resolves.toEqual({
        id: 'org-1',
        slug: 'demo',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates a demo owner and organization together the first time', async () => {
      prisma.organizations.findUnique.mockResolvedValue(null);

      await expect(service.ensureDemoOrganization()).resolves.toEqual({
        id: 'org-1',
        slug: 'demo',
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.users.create).toHaveBeenCalledWith({
        data: { full_name: 'WEDORA Demo', email: 'demo@wedora.local' },
        select: { id: true },
      });
      expect(tx.organizations.create).toHaveBeenCalledWith({
        data: {
          name: 'WEDORA Demo',
          slug: 'demo',
          owner_user_id: 'user-1',
          organization_type: 'individual',
          status: 'active',
        },
        select: { id: true, slug: true },
      });
    });

    it('gives the demo owner an address that cannot belong to a real person', async () => {
      prisma.organizations.findUnique.mockResolvedValue(null);

      await service.ensureDemoOrganization();

      const email: string = tx.users.create.mock.calls[0][0].data.email;
      expect(email.endsWith('.local')).toBe(true);
    });

    it("reuses the other request's rows when two first requests race", async () => {
      const winner = { id: 'org-1', slug: 'demo' };
      prisma.organizations.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(winner);
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '6.19.3',
        }),
      );

      await expect(service.ensureDemoOrganization()).resolves.toEqual(winner);
    });

    it('rethrows a lost race when the other rows cannot be found either', async () => {
      prisma.organizations.findUnique.mockResolvedValue(null);
      const lost = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.19.3',
      });
      prisma.$transaction.mockRejectedValueOnce(lost);

      await expect(service.ensureDemoOrganization()).rejects.toBe(lost);
    });

    it('rethrows any other database error', async () => {
      prisma.organizations.findUnique.mockResolvedValue(null);
      const failure = new Error('connection lost');
      prisma.$transaction.mockRejectedValueOnce(failure);

      await expect(service.ensureDemoOrganization()).rejects.toBe(failure);
      expect(prisma.organizations.findUnique).toHaveBeenCalledTimes(1);
    });
  });
});
