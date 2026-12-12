import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Slug of the organization that owns everything created before accounts exist. */
export const DEMO_ORGANIZATION_SLUG = 'demo';
const DEMO_ORGANIZATION_NAME = 'WEDORA Demo';
const DEMO_OWNER_NAME = 'WEDORA Demo';
// .local is reserved and can never receive mail, so this address cannot belong to a real person.
const DEMO_OWNER_EMAIL = 'demo@wedora.local';

export interface OrganizationRef {
  id: string;
  slug: string;
}

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The demo organization, or null if it has not been created yet. Never creates it. */
  findDemo(): Promise<OrganizationRef | null> {
    return this.prisma.organizations.findUnique({
      where: { slug: DEMO_ORGANIZATION_SLUG },
      select: { id: true, slug: true },
    });
  }

  /**
   * Until sign-up and login exist the app has no signed-in user to own what it creates, so
   * everything belongs to one demo organization. It is created the first time it is needed and
   * can be deleted once real accounts take over.
   */
  async ensureDemoOrganization(): Promise<OrganizationRef> {
    const existing = await this.findDemo();
    if (existing) {
      return existing;
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const owner = await tx.users.create({
          data: { full_name: DEMO_OWNER_NAME, email: DEMO_OWNER_EMAIL },
          select: { id: true },
        });
        return tx.organizations.create({
          data: {
            name: DEMO_ORGANIZATION_NAME,
            slug: DEMO_ORGANIZATION_SLUG,
            owner_user_id: owner.id,
            organization_type: 'individual',
            status: 'active',
          },
          select: { id: true, slug: true },
        });
      });
    } catch (error) {
      // Two first requests can race. The unique email and slug mean the loser must reuse the winner's rows.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const winner = await this.findDemo();
        if (winner) {
          return winner;
        }
      }
      throw error;
    }
  }
}
