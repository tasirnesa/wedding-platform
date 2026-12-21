import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export const DEFAULT_TEMPLATE_CATEGORY_SLUG = 'classic';
export const DEFAULT_TEMPLATE_SLUG = 'classic-ceremony-card';

export interface TemplateVersionRef {
  id: string;
}

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns the default ceremony card template version, or null if not yet created. */
  findDefaultVersion(): Promise<TemplateVersionRef | null> {
    return this.prisma.template_versions.findFirst({
      where: {
        version_number: 1,
        templates: { slug: DEFAULT_TEMPLATE_SLUG, deleted_at: null },
      },
      select: { id: true },
    });
  }

  /**
   * Ensures a default published template version exists so every invitation page can store its
   * custom_css_tokens against an existing template version without manual database seeding.
   */
  async ensureDefaultVersion(): Promise<TemplateVersionRef> {
    const existing = await this.findDefaultVersion();
    if (existing) {
      return existing;
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await tx.template_categories.upsert({
          where: { slug: DEFAULT_TEMPLATE_CATEGORY_SLUG },
          update: {},
          create: {
            name: 'Classic',
            slug: DEFAULT_TEMPLATE_CATEGORY_SLUG,
            status: 'active',
          },
          select: { id: true },
        });
        const template = await tx.templates.create({
          data: {
            category_id: category.id,
            name: 'Classic Ceremony Card',
            slug: DEFAULT_TEMPLATE_SLUG,
            price_type: 'free',
            status: 'published',
          },
          select: { id: true },
        });
        return tx.template_versions.create({
          data: {
            template_id: template.id,
            version_number: 1,
            configuration: { layout: 'classic-card' },
            published_at: new Date(),
          },
          select: { id: true },
        });
      });
    } catch (error) {
      // Two concurrent first writes can race on the unique template slug; reuse the winner's row.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const winner = await this.findDefaultVersion();
        if (winner) {
          return winner;
        }
      }
      throw error;
    }
  }
}
