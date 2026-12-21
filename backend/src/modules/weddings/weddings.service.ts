import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CEREMONY_MUSIC_PRESET_IDS,
  DEFAULT_INVITATION_COLORS,
  DEFAULT_INVITATION_SITE,
  extractCoordinatesFromGoogleMapsUrl,
  findMusicPreset,
  normalizePhoneNumber,
  resolveVenueMapsLink,
  type AddWeddingMemberInput,
  type AuthUser,
  type CeremonyAudioUploadResponse,
  type CeremonyEventInput,
  type CeremonyGuestMessage,
  type CeremonyInvitation,
  type CeremonyMusic,
  type CeremonyPhotoUploadResponse,
  type CeremonyRsvpReceipt,
  type CreateCeremonyInvitationInput,
  type CreateGuestMessageInput,
  type CreatePublicRsvpInput,
  type UpdateCeremonyInvitationInput,
  type UpdateWeddingMemberInput,
  type WeddingMemberSummary,
  type WeddingRole,
} from '@wedora/shared';
import { randomUUID } from 'node:crypto';
import { validationFailed } from '../../common/utils/validation-failed';
import { zonedTimeToUtc } from '../../common/utils/zoned-time';
import { PrismaService } from '../../prisma/prisma.service';
import { PhotoStorage, type StoredPhoto } from '../media/photo-storage.service';
import { OrganizationsService, type OrganizationRef } from '../organizations/organizations.service';
import { TemplatesService, type TemplateVersionRef } from '../templates/templates.service';
import {
  CEREMONY_EVENT_TYPE,
  CEREMONY_NAME,
  GALLERY_FOLDER,
  INVITATION_PAGE_SELECT,
  pickCeremony,
  PORTRAITS_FOLDER,
  PUBLISHED,
  PUBLISHED_WEDDING_WHERE,
  readSite,
  toInvitation,
  WEDDING_SELECT,
} from './weddings.mapper';
import {
  checkCeremonyAudio,
  checkCouplePhoto,
  type AcceptedPhoto,
  type UploadedFile,
} from './weddings.photo';
import { resolveActorWeddingRole } from './weddings.access';
import { invitationSlug } from './weddings.slug';

/** The weddings.title column holds at most 200 characters. */
const MAX_TITLE_LENGTH = 200;
const MAX_LISTED_INVITATIONS = 50;
/** How often to draw a new slug when another wedding in the organization already has it. */
const SLUG_ATTEMPTS = 3;

@Injectable()
export class WeddingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly templates: TemplatesService,
    private readonly photos: PhotoStorage,
  ) {}

  /**
   * Creates a published wedding together with its ceremony, and returns the live invitation.
   * A photo, when one is sent, is saved and recorded with the wedding.
   */
  async create(
    input: CreateCeremonyInvitationInput,
    uploadedPhoto?: UploadedFile,
    actor?: AuthUser,
  ): Promise<CeremonyInvitation> {
    const startsAt = parseCeremonyStart(input.ceremonyDate, input.ceremonyTime, input.timeZone);
    const photo = validatePhotoUpload(uploadedPhoto);
    const content = await this.siteContent(input);

    const organization = actor?.organizations[0]
      ? { id: actor.organizations[0].id, slug: actor.organizations[0].slug }
      : await this.organizations.ensureDemoOrganization();
    const templateVersion = await this.templates.ensureDefaultVersion();

    // The photo is written to disk once. If the wedding then cannot be created, it is removed
    // again, so the folder never collects photos that belong to nothing.
    const stored = photo && (await this.photos.save(photo));
    try {
      return await this.insert(
        input,
        startsAt,
        organization,
        templateVersion,
        photo,
        stored || undefined,
        actor?.id,
        content,
      );
    } catch (error) {
      if (stored) {
        await this.photos.discard(stored);
      }
      throw error;
    }
  }

  /**
   * Updates an existing published invitation (keeping its public slug intact) and returns the
   * updated invitation, or null if no matching published invitation exists.
   * The celebrations besides the ceremony, the gallery and the rest of the site are each replaced
   * by what the couple saved; a list the request leaves out is left as it is.
   */
  async update(
    organizationSlug: string,
    weddingSlug: string,
    input: UpdateCeremonyInvitationInput,
    uploadedPhoto?: UploadedFile,
    actor?: AuthUser,
  ): Promise<CeremonyInvitation | null> {
    const startsAt = parseCeremonyStart(input.ceremonyDate, input.ceremonyTime, input.timeZone);
    const photo = validatePhotoUpload(uploadedPhoto);

    const existing = await this.prisma.weddings.findFirst({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        slug: weddingSlug,
        organizations: { slug: organizationSlug, deleted_at: null },
      },
      select: {
        id: true,
        organizations: { select: { owner_user_id: true } },
        wedding_members: {
          where: { status: 'active' },
          select: { user_id: true, role: true },
        },
        wedding_events: {
          where: { event_type: CEREMONY_EVENT_TYPE, is_public: true, deleted_at: null },
          orderBy: { start_at: 'asc' },
          take: 1,
          select: { id: true },
        },
        invitation_pages: {
          where: { deleted_at: null },
          orderBy: { created_at: 'desc' },
          take: 1,
          select: { id: true, content: true },
        },
      },
    });

    const existingCeremony = existing?.wedding_events[0];
    if (!existing || !existingCeremony) {
      return null;
    }

    if (actor) {
      const role = resolveActorWeddingRole(actor, existing);
      if (role !== 'owner' && role !== 'editor') {
        throw new ForbiddenException('You do not have edit permission for this wedding');
      }
    }

    const existingPage = existing.invitation_pages[0];
    const templateVersion = existingPage ? null : await this.templates.ensureDefaultVersion();
    const content = await this.siteContent(input);

    const stored = photo && (await this.photos.save(photo));
    const title = truncate(`${input.groomName} & ${input.brideName}`, MAX_TITLE_LENGTH);
    const colors = input.colors ?? DEFAULT_INVITATION_COLORS;
    const now = new Date();

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.weddings.update({
          where: { id: existing.id },
          data: {
            title,
            groom_name: input.groomName,
            bride_name: input.brideName,
            description: input.message || null,
            wedding_date: new Date(`${input.ceremonyDate}T00:00:00Z`),
            timezone: input.timeZone,
            primary_language: input.language,
            updated_at: now,
            wedding_events: {
              update: {
                where: { id: existingCeremony.id },
                data: {
                  event_name: CEREMONY_NAME[input.language],
                  start_at: startsAt,
                  venue_name: input.venueName,
                  address: input.venueAddress || null,
                  ...resolveVenueLocation(input.venueMapsUrl, input.venueName, input.venueAddress),
                  updated_at: now,
                },
              },
            },
            invitation_pages: existingPage
              ? {
                  update: {
                    where: { id: existingPage.id },
                    data: {
                      title,
                      custom_css_tokens: { ...colors },
                      content: mergeInvitationPageContent(
                        existingPage.content,
                        input,
                      ) as Prisma.InputJsonValue,
                      updated_at: now,
                    },
                  },
                }
              : {
                  create: {
                    template_version_id: templateVersion!.id,
                    title,
                    custom_css_tokens: { ...colors },
                    content: buildInitialPageContent(input) as Prisma.InputJsonValue,
                    status: PUBLISHED,
                    published_at: now,
                  },
                },
            design_assets:
              photo && stored
                ? {
                    updateMany: {
                      where: {
                        deleted_at: null,
                        folder_id: null,
                        file_type: { startsWith: 'image/' },
                      },
                      data: { deleted_at: now },
                    },
                    create: {
                      file_name: photo.fileName,
                      file_url: stored.url,
                      file_type: photo.contentType,
                      file_size: photo.data.length,
                    },
                  }
                : input.removePhoto
                  ? {
                      updateMany: {
                        where: {
                          deleted_at: null,
                          folder_id: null,
                          file_type: { startsWith: 'image/' },
                        },
                        data: { deleted_at: now },
                      },
                    }
                  : undefined,
          },
          select: WEDDING_SELECT,
        });

        // These follow the update, in the same transaction. The row was read before them, so it
        // is read again for the answer when any of them ran.
        const eventChanges = input.events === undefined ? undefined : content.events;
        const followed = Boolean(eventChanges || content.gallery || content.portraits);
        if (eventChanges) {
          await this.syncEvents(tx, existing.id, eventChanges, now);
        }
        if (content.gallery) {
          await this.syncPhotoFolder(tx, existing.id, GALLERY_FOLDER, content.gallery, now);
        }
        if (content.portraits) {
          await this.syncPhotoFolder(tx, existing.id, PORTRAITS_FOLDER, content.portraits, now);
        }
        return followed
          ? tx.weddings.findUniqueOrThrow({ where: { id: existing.id }, select: WEDDING_SELECT })
          : saved;
      });

      const invitation = toInvitation(
        updated,
        pickCeremony(updated.wedding_events),
        organizationSlug,
      );
      if (!invitation) {
        throw new Error('An updated wedding came back without its ceremony');
      }
      return invitation;
    } catch (error) {
      if (stored) {
        await this.photos.discard(stored);
      }
      throw error;
    }
  }

  private async insert(
    input: CreateCeremonyInvitationInput,
    startsAt: Date,
    organization: OrganizationRef,
    templateVersion: TemplateVersionRef,
    photo: AcceptedPhoto | undefined,
    stored: StoredPhoto | undefined,
    actorUserId: string | undefined,
    content: SiteContent,
  ): Promise<CeremonyInvitation> {
    const title = truncate(`${input.groomName} & ${input.brideName}`, MAX_TITLE_LENGTH);
    const colors = input.colors ?? DEFAULT_INVITATION_COLORS;
    const now = new Date();
    const ceremony = {
      event_name: CEREMONY_NAME[input.language],
      event_type: CEREMONY_EVENT_TYPE,
      start_at: startsAt,
      venue_name: input.venueName,
      address: input.venueAddress || null,
      ...resolveVenueLocation(input.venueMapsUrl, input.venueName, input.venueAddress),
      is_public: true,
    };

    for (let attempt = 1; ; attempt += 1) {
      try {
        // One transaction: the wedding, its celebrations, its card colors, the photo's record
        // and the folders of the site's photos are created together or not at all.
        const wedding = await this.prisma.$transaction(async (tx) => {
          const created = await tx.weddings.create({
            data: {
              organization_id: organization.id,
              slug: invitationSlug(input.groomName, input.brideName),
              title,
              groom_name: input.groomName,
              bride_name: input.brideName,
              description: input.message || null,
              wedding_date: new Date(`${input.ceremonyDate}T00:00:00Z`),
              calendar_type: 'gregorian',
              timezone: input.timeZone,
              primary_language: input.language,
              status: PUBLISHED,
              published_at: now,
              created_by: actorUserId ?? null,
              wedding_members: actorUserId
                ? {
                    create: {
                      user_id: actorUserId,
                      role: 'owner',
                      status: 'active',
                    },
                  }
                : undefined,
              wedding_events: {
                create:
                  content.events.length > 0
                    ? [ceremony, ...content.events.map((event) => event.record)]
                    : ceremony,
              },
              invitation_pages: {
                create: {
                  template_version_id: templateVersion.id,
                  title,
                  custom_css_tokens: { ...colors },
                  content: buildInitialPageContent(input) as Prisma.InputJsonValue,
                  status: PUBLISHED,
                  published_at: now,
                },
              },
              design_assets:
                photo && stored
                  ? {
                      create: {
                        file_name: photo.fileName,
                        file_url: stored.url,
                        file_type: photo.contentType,
                        file_size: photo.data.length,
                      },
                    }
                  : undefined,
            },
            select: WEDDING_SELECT,
          });

          // The folders follow the wedding, which they need to exist. The row was read before
          // them, so it is read again for the answer.
          if (content.folders.length === 0) {
            return created;
          }
          for (const folder of content.folders) {
            await this.syncPhotoFolder(tx, created.id, folder.name, folder.photos, now);
          }
          return tx.weddings.findUniqueOrThrow({
            where: { id: created.id },
            select: WEDDING_SELECT,
          });
        });

        const invitation = toInvitation(
          wedding,
          pickCeremony(wedding.wedding_events),
          organization.slug,
        );
        if (!invitation) {
          throw new Error('A wedding created with a ceremony came back without one');
        }
        return invitation;
      } catch (error) {
        const slugAlreadyTaken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!slugAlreadyTaken || attempt >= SLUG_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  /** Invitations created so far, newest first. Scoped by user when authenticated. */
  async list(actor?: AuthUser): Promise<CeremonyInvitation[]> {
    if (actor) {
      const isPlatformOperator =
        actor.platformRoles.includes('admin') || actor.platformRoles.includes('operator');
      const orgIds = actor.organizations.map((org) => org.id);

      const weddings = await this.prisma.weddings.findMany({
        where: {
          ...PUBLISHED_WEDDING_WHERE,
          wedding_events: { some: { event_type: CEREMONY_EVENT_TYPE, deleted_at: null } },
          ...(isPlatformOperator
            ? {}
            : {
                OR: [
                  ...(orgIds.length > 0 ? [{ organization_id: { in: orgIds } }] : []),
                  { wedding_members: { some: { user_id: actor.id, status: 'active' } } },
                ],
              }),
        },
        orderBy: { created_at: 'desc' },
        take: MAX_LISTED_INVITATIONS,
        select: {
          ...WEDDING_SELECT,
          organizations: { select: { slug: true } },
        },
      });
      return weddings.flatMap(
        (wedding) =>
          toInvitation(wedding, pickCeremony(wedding.wedding_events), wedding.organizations.slug) ??
          [],
      );
    }

    const organization = await this.organizations.findDemo();
    if (!organization) {
      return [];
    }

    const weddings = await this.prisma.weddings.findMany({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        organization_id: organization.id,
        wedding_events: { some: { event_type: CEREMONY_EVENT_TYPE, deleted_at: null } },
      },
      orderBy: { created_at: 'desc' },
      take: MAX_LISTED_INVITATIONS,
      select: WEDDING_SELECT,
    });
    return weddings.flatMap(
      (wedding) =>
        toInvitation(wedding, pickCeremony(wedding.wedding_events), organization.slug) ?? [],
    );
  }

  async listMembers(
    organizationSlug: string,
    weddingSlug: string,
    actor: AuthUser,
  ): Promise<WeddingMemberSummary[]> {
    const wedding = await this.requireWeddingForMembers(organizationSlug, weddingSlug, actor, [
      'owner',
      'editor',
      'viewer',
    ]);

    const rows = await this.prisma.wedding_members.findMany({
      where: { wedding_id: wedding.id, status: 'active' },
      orderBy: { created_at: 'asc' },
      select: {
        id: true,
        wedding_id: true,
        user_id: true,
        role: true,
        status: true,
        created_at: true,
        users: {
          select: { full_name: true, email: true, phone: true },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      weddingId: row.wedding_id,
      userId: row.user_id,
      fullName: row.users.full_name,
      email: row.users.email,
      phone: row.users.phone,
      role: row.role as WeddingRole,
      status: row.status,
      createdAt: row.created_at.toISOString(),
    }));
  }

  async addMember(
    organizationSlug: string,
    weddingSlug: string,
    input: AddWeddingMemberInput,
    actor: AuthUser,
  ): Promise<WeddingMemberSummary> {
    const wedding = await this.requireWeddingForMembers(organizationSlug, weddingSlug, actor, [
      'owner',
    ]);

    const raw = input.identifier.trim();
    const isEmail = raw.includes('@');
    const normalizedPhone = isEmail ? null : normalizePhoneNumber(raw);

    let targetUser = await this.prisma.users.findFirst({
      where: {
        deleted_at: null,
        ...(isEmail ? { email: raw.toLowerCase() } : { phone: normalizedPhone ?? raw }),
      },
      select: { id: true, full_name: true, email: true, phone: true },
    });

    if (!targetUser) {
      if (!input.fullName?.trim()) {
        throw new NotFoundException('No user found with that email or phone');
      }
      targetUser = await this.prisma.users.create({
        data: {
          full_name: input.fullName.trim(),
          email: isEmail ? raw.toLowerCase() : null,
          phone: normalizedPhone ?? (isEmail ? null : raw),
          status: 'active',
        },
        select: { id: true, full_name: true, email: true, phone: true },
      });
    }

    const existingMember = await this.prisma.wedding_members.findUnique({
      where: { wedding_id_user_id: { wedding_id: wedding.id, user_id: targetUser.id } },
      select: { id: true },
    });
    if (existingMember) {
      throw new ConflictException('This user is already a member of the wedding');
    }

    const created = await this.prisma.wedding_members.create({
      data: {
        wedding_id: wedding.id,
        user_id: targetUser.id,
        role: input.role,
        status: 'active',
      },
      select: {
        id: true,
        wedding_id: true,
        user_id: true,
        role: true,
        status: true,
        created_at: true,
      },
    });

    return {
      id: created.id,
      weddingId: created.wedding_id,
      userId: created.user_id,
      fullName: targetUser.full_name,
      email: targetUser.email,
      phone: targetUser.phone,
      role: created.role as WeddingRole,
      status: created.status,
      createdAt: created.created_at.toISOString(),
    };
  }

  async updateMember(
    organizationSlug: string,
    weddingSlug: string,
    memberId: string,
    input: UpdateWeddingMemberInput,
    actor: AuthUser,
  ): Promise<WeddingMemberSummary> {
    const wedding = await this.requireWeddingForMembers(organizationSlug, weddingSlug, actor, [
      'owner',
    ]);

    const member = await this.prisma.wedding_members.findFirst({
      where: { id: memberId, wedding_id: wedding.id },
      select: { id: true, user_id: true },
    });
    if (!member) {
      throw new NotFoundException('Wedding member not found');
    }

    const updated = await this.prisma.wedding_members.update({
      where: { id: member.id },
      data: { role: input.role },
      select: {
        id: true,
        wedding_id: true,
        user_id: true,
        role: true,
        status: true,
        created_at: true,
        users: { select: { full_name: true, email: true, phone: true } },
      },
    });

    return {
      id: updated.id,
      weddingId: updated.wedding_id,
      userId: updated.user_id,
      fullName: updated.users.full_name,
      email: updated.users.email,
      phone: updated.users.phone,
      role: updated.role as WeddingRole,
      status: updated.status,
      createdAt: updated.created_at.toISOString(),
    };
  }

  async removeMember(
    organizationSlug: string,
    weddingSlug: string,
    memberId: string,
    actor: AuthUser,
  ): Promise<void> {
    const wedding = await this.requireWeddingForMembers(organizationSlug, weddingSlug, actor, [
      'owner',
    ]);

    const member = await this.prisma.wedding_members.findFirst({
      where: { id: memberId, wedding_id: wedding.id },
      select: { id: true, user_id: true },
    });
    if (!member) {
      throw new NotFoundException('Wedding member not found');
    }
    if (member.user_id === wedding.organizations.owner_user_id) {
      throw new BadRequestException('Cannot remove the primary organization owner');
    }

    await this.prisma.wedding_members.delete({ where: { id: member.id } });
  }

  private async requireWeddingForMembers(
    organizationSlug: string,
    weddingSlug: string,
    actor: AuthUser,
    allowedRoles: WeddingRole[],
  ) {
    const wedding = await this.prisma.weddings.findFirst({
      where: {
        deleted_at: null,
        slug: weddingSlug,
        organizations: { slug: organizationSlug, deleted_at: null },
      },
      select: {
        id: true,
        organizations: { select: { owner_user_id: true } },
        wedding_members: {
          where: { status: 'active' },
          select: { user_id: true, role: true },
        },
      },
    });
    if (!wedding) {
      throw new NotFoundException('Wedding not found');
    }
    const role = resolveActorWeddingRole(actor, wedding);
    if (!role || !allowedRoles.includes(role)) {
      throw new ForbiddenException('You do not have permission for this wedding');
    }
    return wedding;
  }

  /** Saves an uploaded ceremony background audio file and returns its media URL. */
  async uploadAudio(uploadedAudio: UploadedFile | undefined): Promise<CeremonyAudioUploadResponse> {
    if (!uploadedAudio) {
      throw validationFailed([{ path: 'audio', message: 'Please choose an audio file to upload' }]);
    }
    const check = checkCeremonyAudio(uploadedAudio);
    if (!check.accepted) {
      throw validationFailed([{ path: 'audio', message: check.reason }]);
    }
    const stored = await this.photos.save(check.audio);
    return { url: stored.url, title: check.audio.fileName };
  }

  /**
   * Works out what the request means for the parts of the site beyond the ceremony, and checks
   * it before anything is written: the celebrations besides the ceremony, and the photos of the
   * gallery and of the couple, which must be photos the API really saved.
   */
  private async siteContent(input: CreateCeremonyInvitationInput): Promise<SiteContent> {
    const events = input.events?.map((event) => ceremonyEventRecord(event, input.timeZone)) ?? [];
    const gallery = input.gallery
      ? await this.describePhotos(
          input.gallery.map((photo, index) => ({ url: photo.url, path: `gallery.${index}.url` })),
        )
      : undefined;
    const portraits = input.site
      ? await this.describePhotos(
          // The same photo as both portraits is kept once.
          [
            { url: input.site.groom.photoUrl, path: 'site.groom.photoUrl' },
            { url: input.site.bride.photoUrl, path: 'site.bride.photoUrl' },
          ].flatMap((photo) => (photo.url ? [{ url: photo.url, path: photo.path }] : [])),
          true,
        )
      : undefined;

    return {
      events,
      gallery,
      portraits,
      folders: [
        ...(gallery?.length ? [{ name: GALLERY_FOLDER, photos: gallery }] : []),
        ...(portraits?.length ? [{ name: PORTRAITS_FOLDER, photos: portraits }] : []),
      ],
    };
  }

  /** Describes photos the API saved, in the shape design_assets records them. */
  private describePhotos(
    photos: { url: string; path: string }[],
    once = false,
  ): Promise<PhotoRecord[]> {
    const seen = new Set<string>();
    const described = photos.flatMap(({ url, path }) => {
      if (once && seen.has(url)) {
        return [];
      }
      seen.add(url);
      return [
        this.photos.sizeOf(url).then((size) => {
          if (size === null) {
            throw validationFailed([{ path, message: 'Choose a photo that was uploaded' }]);
          }
          return {
            file_name: url.slice('/media/'.length),
            file_url: url,
            file_type: IMAGE_TYPES[url.slice(url.lastIndexOf('.') + 1)] ?? 'image/jpeg',
            file_size: size,
          } satisfies PhotoRecord;
        }),
      ];
    });
    return Promise.all(described);
  }

  /** Brings the celebrations besides the ceremony in line with the saved list. */
  private async syncEvents(
    db: Prisma.TransactionClient,
    weddingId: string,
    events: EventChange[],
    now: Date,
  ): Promise<void> {
    const current = await db.wedding_events.findMany({
      where: { wedding_id: weddingId, deleted_at: null, event_type: { not: CEREMONY_EVENT_TYPE } },
      select: { id: true },
    });
    const currentIds = new Set(current.map((event) => event.id));
    const keptIds = new Set<string>();

    for (const { id, record } of events) {
      // An id that is not one of this wedding's own events names nothing, so the event is added.
      if (id && currentIds.has(id)) {
        keptIds.add(id);
        await db.wedding_events.update({ where: { id }, data: { ...record, updated_at: now } });
      } else {
        await db.wedding_events.create({ data: { wedding_id: weddingId, ...record } });
      }
    }

    const removed = current.filter((event) => !keptIds.has(event.id)).map((event) => event.id);
    if (removed.length > 0) {
      await db.wedding_events.updateMany({
        where: { id: { in: removed } },
        data: { deleted_at: now },
      });
    }
  }

  /**
   * Brings one folder of the wedding's photos in line with the saved list: photos that are not
   * in it any more are marked removed, and the ones that are new are recorded.
   */
  private async syncPhotoFolder(
    db: Prisma.TransactionClient,
    weddingId: string,
    folderName: string,
    photos: PhotoRecord[],
    now: Date,
  ): Promise<void> {
    const folder = await db.media_folders.findFirst({
      where: { wedding_id: weddingId, name: folderName },
      select: { id: true },
    });
    if (!folder) {
      if (photos.length === 0) {
        return;
      }
      const created = await db.media_folders.create({
        data: { wedding_id: weddingId, name: folderName },
        select: { id: true },
      });
      await db.design_assets.createMany({
        data: photos.map((photo) => ({ ...photo, wedding_id: weddingId, folder_id: created.id })),
      });
      return;
    }

    const current = await db.design_assets.findMany({
      where: { wedding_id: weddingId, folder_id: folder.id, deleted_at: null },
      select: { id: true, file_url: true },
    });
    const wanted = new Set(photos.map((photo) => photo.file_url));
    const removed = current.filter((photo) => !wanted.has(photo.file_url)).map((photo) => photo.id);
    if (removed.length > 0) {
      await db.design_assets.updateMany({
        where: { id: { in: removed } },
        data: { deleted_at: now },
      });
    }

    const recorded = new Set(current.map((photo) => photo.file_url));
    const added = photos.filter((photo) => !recorded.has(photo.file_url));
    if (added.length > 0) {
      await db.design_assets.createMany({
        data: added.map((photo) => ({ ...photo, wedding_id: weddingId, folder_id: folder.id })),
      });
    }
  }

  /** A code no invitation on the platform is using yet. */
  private async unusedInvitationCode(): Promise<string> {
    for (;;) {
      const code = randomUUID().replace(/-/g, '').slice(0, 24);
      const taken = await this.prisma.invitations.findUnique({
        where: { invitation_code: code },
        select: { id: true },
      });
      if (!taken) {
        return code;
      }
    }
  }

  /** Lists guest wishes/messages left on a published wedding invitation. */
  async listGuestMessages(
    organizationSlug: string,
    weddingSlug: string,
  ): Promise<CeremonyGuestMessage[] | null> {
    const wedding = await this.prisma.weddings.findFirst({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        slug: weddingSlug,
        organizations: { slug: organizationSlug, deleted_at: null },
      },
      select: { id: true },
    });
    if (!wedding) {
      return null;
    }

    const rows = await this.prisma.notifications.findMany({
      where: {
        wedding_id: wedding.id,
        notification_type: 'guest_wish',
        channel: 'in_app',
      },
      orderBy: { created_at: 'desc' },
      take: 50,
      select: {
        id: true,
        title: true,
        message: true,
        created_at: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      guestName: row.title ?? 'Guest',
      message: row.message,
      createdAt: row.created_at.toISOString(),
    }));
  }

  /** Saves a blessing/message from an invited guest for a published wedding. */
  async createGuestMessage(
    organizationSlug: string,
    weddingSlug: string,
    input: CreateGuestMessageInput,
  ): Promise<CeremonyGuestMessage | null> {
    const wedding = await this.prisma.weddings.findFirst({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        slug: weddingSlug,
        organizations: { slug: organizationSlug, deleted_at: null },
      },
      select: { id: true },
    });
    if (!wedding) {
      return null;
    }

    const created = await this.prisma.notifications.create({
      data: {
        wedding_id: wedding.id,
        notification_type: 'guest_wish',
        title: input.guestName,
        message: input.message,
        channel: 'in_app',
        status: 'pending',
      },
      select: {
        id: true,
        title: true,
        message: true,
        created_at: true,
      },
    });

    return {
      id: created.id,
      guestName: created.title ?? input.guestName,
      message: created.message,
      createdAt: created.created_at.toISOString(),
    };
  }

  /** The public invitation for a published wedding, or null when there is nothing to show. */
  async findPublished(
    organizationSlug: string,
    weddingSlug: string,
  ): Promise<CeremonyInvitation | null> {
    const wedding = await this.prisma.weddings.findFirst({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        slug: weddingSlug,
        organizations: { slug: organizationSlug, deleted_at: null },
      },
      select: WEDDING_SELECT,
    });
    return wedding
      ? toInvitation(wedding, pickCeremony(wedding.wedding_events), organizationSlug)
      : null;
  }

  /**
   * Saves a photo the couple chose for the invitation site, such as a portrait or a gallery
   * photo, and returns where it can be reached. It is recorded with the wedding only once the
   * couple saves the invitation and names this address.
   */
  async uploadPhoto(uploadedPhoto: UploadedFile | undefined): Promise<CeremonyPhotoUploadResponse> {
    if (!uploadedPhoto) {
      throw validationFailed([{ path: 'photo', message: 'Please choose a photo to upload' }]);
    }
    const check = checkCouplePhoto(uploadedPhoto);
    if (!check.accepted) {
      throw validationFailed([{ path: 'photo', message: check.reason }]);
    }
    const stored = await this.photos.save(check.photo);
    return { url: stored.url };
  }

  /**
   * Records a guest's answer to the RSVP form: the guest goes on the couple's guest list, and
   * the answer is kept as their response. A guest who answers again with the same email or phone
   * keeps the entry they already had. Returns null when there is no such invitation.
   */
  async submitRsvp(
    organizationSlug: string,
    weddingSlug: string,
    input: CreatePublicRsvpInput,
  ): Promise<CeremonyRsvpReceipt | null> {
    const wedding = await this.prisma.weddings.findFirst({
      where: {
        ...PUBLISHED_WEDDING_WHERE,
        slug: weddingSlug,
        organizations: { slug: organizationSlug, deleted_at: null },
      },
      select: { id: true, timezone: true, invitation_pages: INVITATION_PAGE_SELECT },
    });
    if (!wedding) {
      return null;
    }

    // The site shows the form only while the couple asks for replies, until the end of the day
    // they named. The same line is held here, so a request sent by hand adds nothing to their list.
    const { rsvp } = readSite(wedding.invitation_pages[0]?.content) ?? DEFAULT_INVITATION_SITE;
    if (!rsvp.enabled) {
      throw new ForbiddenException('This invitation does not take replies');
    }
    // The deadline is a day for the couple, so it is over when that day is over where they are.
    if (rsvp.deadline && zonedInstant(rsvp.deadline, '23:59:59', wedding.timezone) < new Date()) {
      throw new ForbiddenException('The time to reply to this invitation has passed');
    }

    // Only this wedding's own public events may be answered, whatever ids the request names. An
    // id that is not shaped like one is dropped here: the database would refuse to even look for it.
    const namedIds = input.eventIds.filter(isUuid);
    const chosen = namedIds.length
      ? await this.prisma.wedding_events.findMany({
          where: {
            id: { in: namedIds },
            wedding_id: wedding.id,
            is_public: true,
            deleted_at: null,
          },
          select: { id: true },
        })
      : [];
    const eventIds = chosen.map((event) => event.id);

    const email = input.email ? input.email.toLowerCase() : null;
    const phone = input.phone || null;
    // A guest who cannot come takes no seats.
    const partySize = input.attendance === 'declined' ? 0 : input.partySize;
    const respondedAt = new Date();

    const invitationId = await this.prisma.$transaction(async (tx) => {
      let existingId: string | undefined;
      if (email || phone) {
        existingId = (
          await tx.invitations.findFirst({
            where: {
              wedding_id: wedding.id,
              status: 'active',
              guests: {
                deleted_at: null,
                OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])],
              },
            },
            select: { id: true },
          })
        )?.id;
      }

      if (!existingId) {
        existingId = (
          await tx.invitations.create({
            data: {
              invitation_code: await this.unusedInvitationCode(),
              delivery_channel: 'link',
              delivery_status: 'pending',
              max_party_size: Math.max(1, partySize),
              status: 'active',
              weddings: { connect: { id: wedding.id } },
              guests: {
                create: {
                  weddings: { connect: { id: wedding.id } },
                  full_name: input.guestName,
                  email,
                  phone,
                  // Says where this guest came from, when the couple reads their list.
                  guest_category: 'rsvp',
                },
              },
            },
            select: { id: true },
          })
        ).id;
      }

      // One answer per chosen event; one for the whole wedding when no event was chosen. The
      // database keeps one answer per invitation and celebration, so a guest who answers again
      // changes the answer that is there instead of adding one beside it.
      const answer = {
        attendance_status: input.attendance,
        party_size: partySize,
        guest_message: input.message || null,
        responded_at: respondedAt,
        updated_at: respondedAt,
      };
      for (const eventId of eventIds.length > 0 ? eventIds : [null]) {
        const given = await tx.rsvp_responses.findFirst({
          where: { invitation_id: existingId, event_id: eventId },
          select: { id: true },
        });
        if (given) {
          await tx.rsvp_responses.update({ where: { id: given.id }, data: answer });
        } else {
          await tx.rsvp_responses.create({
            data: { ...answer, invitation_id: existingId, event_id: eventId },
          });
        }
      }
      return existingId!;
    });

    return {
      invitationId,
      attendance: input.attendance,
      partySize,
      eventIds,
      respondedAt: respondedAt.toISOString(),
    };
  }
}

function buildInitialPageContent(input: CreateCeremonyInvitationInput): Record<string, unknown> {
  return mergeInvitationPageContent({}, input);
}

function mergeInvitationPageContent(
  existingContent: unknown,
  input: CreateCeremonyInvitationInput | UpdateCeremonyInvitationInput,
): Record<string, unknown> {
  const base =
    existingContent && typeof existingContent === 'object' && !Array.isArray(existingContent)
      ? { ...(existingContent as Record<string, unknown>) }
      : {};

  applyMusic(base, input);
  // The rest of the site is saved as it came, or left as it is when the request leaves it out.
  if (input.site) {
    base.site = input.site as Prisma.InputJsonValue;
  }
  // The order the couple put the gallery in is kept here: the photos' own records carry no order.
  if (input.gallery) {
    base.gallery = input.gallery.map((photo) => photo.url);
  }
  return base;
}

/** Changes the saved music to what the request asks for: a choice, a link, or none. */
function applyMusic(
  base: Record<string, unknown>,
  input: CreateCeremonyInvitationInput | UpdateCeremonyInvitationInput,
): void {
  if ('removeMusic' in input && input.removeMusic) {
    delete base.music;
    return;
  }

  const preset = input.musicPreset?.trim();
  const url = input.musicUrl?.trim();
  const title = input.musicTitle?.trim();

  if (preset === 'none') {
    delete base.music;
    return;
  }

  if (preset === undefined && url === undefined && title === undefined) {
    return;
  }

  if (url) {
    const music: CeremonyMusic = {
      preset: preset && preset !== 'none' ? preset : 'custom',
      title: title || 'Custom ceremony song',
      url,
    };
    base.music = music;
    return;
  }

  if (
    preset &&
    CEREMONY_MUSIC_PRESET_IDS.includes(preset as (typeof CEREMONY_MUSIC_PRESET_IDS)[number])
  ) {
    const matched = findMusicPreset(preset);
    const music: CeremonyMusic = {
      preset,
      title: title || matched?.labelEn || preset,
      url: null,
    };
    base.music = music;
  }
}

/** A celebration besides the ceremony, as the request names it and as it is stored. */
interface EventChange {
  /** The event's id when it already exists and is being changed. */
  id?: string;
  record: EventRecord;
}

/** The columns of a wedding_events row, without the ones that tie it to its wedding. */
type EventRecord = Omit<
  Prisma.wedding_eventsUncheckedCreateInput,
  'wedding_id' | 'rsvp_responses' | 'wedding_event_guests'
>;

/** What design_assets records for a photo of the invitation site. */
interface PhotoRecord {
  file_name: string;
  file_url: string;
  file_type: string;
  file_size: number;
}

/** What a request means for the parts of the site beyond the ceremony. */
interface SiteContent {
  events: EventChange[];
  /** The saved gallery; undefined when the request leaves it alone. */
  gallery?: PhotoRecord[];
  /** The saved portraits of the couple; undefined when the request leaves them alone. */
  portraits?: PhotoRecord[];
  /** The folders holding those photos that still have photos in them. */
  folders: { name: string; photos: PhotoRecord[] }[];
}

const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/** Turns a celebration as the couple saved it into the row that is stored. */
function ceremonyEventRecord(event: CeremonyEventInput, timeZone: string): EventChange {
  return {
    id: event.id,
    record: {
      event_name: event.name,
      event_type: event.type,
      start_at: zonedInstant(event.date, event.startTime, timeZone),
      end_at: event.endTime ? zonedInstant(event.date, event.endTime, timeZone) : null,
      venue_name: event.venueName ?? null,
      address: event.venueAddress ?? null,
      ...resolveVenueLocation(event.venueMapsUrl, event.venueName ?? '', event.venueAddress),
      dress_code: event.dressCode ?? null,
      description: event.note ?? null,
      is_public: true,
    },
  };
}

function parseCeremonyStart(date: string, time: string, timeZone: string): Date {
  try {
    return zonedTimeToUtc(date, time, timeZone);
  } catch (error) {
    throw new BadRequestException(
      error instanceof RangeError ? error.message : 'Invalid ceremony date or time',
    );
  }
}

/** The instant a wall-clock date and time are in the wedding's time zone. */
function zonedInstant(date: string, time: string, timeZone: string): Date {
  try {
    return zonedTimeToUtc(date, time, timeZone);
  } catch (error) {
    throw new BadRequestException(
      error instanceof RangeError ? error.message : 'Invalid event date or time',
    );
  }
}

/** Whether a string is shaped like the ids the database gives its rows. */
function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function validatePhotoUpload(uploadedPhoto: UploadedFile | undefined): AcceptedPhoto | undefined {
  if (!uploadedPhoto) {
    return undefined;
  }
  const check = checkCouplePhoto(uploadedPhoto);
  if (!check.accepted) {
    throw validationFailed([{ path: 'photo', message: check.reason }]);
  }
  return check.photo;
}

function resolveVenueLocation(
  venueMapsUrl: string | undefined,
  venueName: string,
  venueAddress?: string,
) {
  const mapsUrl = resolveVenueMapsLink({
    mapsUrl: venueMapsUrl,
    venueName,
    venueAddress,
  });
  const coords = mapsUrl ? extractCoordinatesFromGoogleMapsUrl(mapsUrl) : null;
  return {
    maps_url: mapsUrl,
    latitude: coords ? coords.latitude : null,
    longitude: coords ? coords.longitude : null,
  };
}

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? text.slice(0, maxLength) : text;
}
