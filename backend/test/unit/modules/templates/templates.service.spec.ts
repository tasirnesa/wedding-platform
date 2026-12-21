import { Prisma } from '@prisma/client';
import { TemplatesService } from '../../../../src/modules/templates/templates.service';
import { PrismaService } from '../../../../src/prisma/prisma.service';

describe('TemplatesService', () => {
  let tx: {
    template_categories: { upsert: jest.Mock };
    templates: { create: jest.Mock };
    template_versions: { create: jest.Mock };
  };
  let prisma: { template_versions: { findFirst: jest.Mock }; $transaction: jest.Mock };
  let service: TemplatesService;

  beforeEach(() => {
    tx = {
      template_categories: { upsert: jest.fn().mockResolvedValue({ id: 'cat-1' }) },
      templates: { create: jest.fn().mockResolvedValue({ id: 'tpl-1' }) },
      template_versions: { create: jest.fn().mockResolvedValue({ id: 'ver-1' }) },
    };
    prisma = {
      template_versions: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (work: (tables: typeof tx) => Promise<unknown>) =>
      work(tx),
    );
    service = new TemplatesService(prisma as unknown as PrismaService);
  });

  describe('ensureDefaultVersion', () => {
    it('reuses the existing default template version without writing', async () => {
      prisma.template_versions.findFirst.mockResolvedValue({ id: 'ver-1' });

      await expect(service.ensureDefaultVersion()).resolves.toEqual({ id: 'ver-1' });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates category, published free template and version 1 together the first time', async () => {
      prisma.template_versions.findFirst.mockResolvedValue(null);

      await expect(service.ensureDefaultVersion()).resolves.toEqual({ id: 'ver-1' });
      expect(tx.template_categories.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'classic' },
          create: expect.objectContaining({ slug: 'classic', status: 'active' }),
        }),
      );
      expect(tx.templates.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            category_id: 'cat-1',
            slug: 'classic-ceremony-card',
            price_type: 'free',
            status: 'published',
          }),
        }),
      );
      expect(tx.template_versions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            template_id: 'tpl-1',
            version_number: 1,
          }),
        }),
      );
    });

    it('reuses the winning version when two first writes race', async () => {
      prisma.template_versions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'ver-winner' });
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '6.19.3',
        }),
      );

      await expect(service.ensureDefaultVersion()).resolves.toEqual({ id: 'ver-winner' });
    });

    it('rethrows other database errors', async () => {
      prisma.template_versions.findFirst.mockResolvedValue(null);
      const failure = new Error('connection lost');
      prisma.$transaction.mockRejectedValueOnce(failure);

      await expect(service.ensureDefaultVersion()).rejects.toBe(failure);
    });
  });
});
