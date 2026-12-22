import { useEffect, useMemo, useRef, useState } from 'react';
import { downloadCalendarFile } from '../../../lib/calendar-links';
import type {
  CeremonyGuestMessage,
  CeremonyInvitation,
  CeremonyRsvpInput,
  CeremonyRsvpReceipt,
  CreateGuestMessageInput,
} from '@wedora/shared';
import { dictionaryFor } from '../../../i18n/locale';
import { SiteCover } from './SiteCover';
import { SiteMusicButton, type SiteMusic } from './SiteMusicButton';
import { SiteNav } from './SiteNav';
import { sectionsKey, useActiveSection, useReveal, useScrolledPast } from './site-hooks';
import { cx, siteOf, siteStyleVariables, visibleSections } from './site-helpers';
import { SitePreviewContext } from './site-context';
import { GallerySection, SiteLightbox } from './sections/GallerySection';
import { HeroSection } from './sections/HeroSection';
import { IntroSection } from './sections/IntroSection';
import { WhenSection } from './sections/WhenSection';
import { CoupleSection, StorySection } from './sections/StorySection';
import { ScheduleSection, VenueSection } from './sections/DaySections';
import { DressCodeSection, GiftsSection, StaySection } from './sections/DetailsSections';
import { ContactSection, FaqSection } from './sections/CommunitySections';
import { RsvpSection, WishesSection } from './sections/FormsSections';
import { FooterSection } from './sections/FooterSection';
import './InvitationSite.css';

export interface InvitationSiteProps {
  invitation: CeremonyInvitation;
  /**
   * Shown in the studio as the couple fills in the invitation: everything is displayed at once,
   * no map is loaded, and nothing is sent.
   */
  preview?: boolean;
  /** The wishes guests have left so far. */
  messages?: CeremonyGuestMessage[];
  /** Adds a wish to the ceremony book. Left out where nothing may be sent. */
  sendWish?: (input: CreateGuestMessageInput) => Promise<CeremonyGuestMessage>;
  /** Sends a guest's RSVP. Left out where nothing may be sent. */
  sendRsvp?: (input: CeremonyRsvpInput) => Promise<CeremonyRsvpReceipt>;
  /** The ceremony music and its controls, when the couple chose music. */
  music?: SiteMusic | null;
}

/**
 * The living backdrop behind the invitation: a soft, slowly breathing field of the couple's
 * colors with petals drifting down across it, the way a printed wedding invitation is framed
 * by its paper and ornaments. Decoration only: nothing here takes a pointer or a landmark.
 */
function SiteBackdrop() {
  return (
    <div className="site-backdrop" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <i key={index} />
      ))}
    </div>
  );
}

/**
 * The invitation as a website: an opening screen, then one section for each part of the day in
 * the order a guest reads them, with the parts the couple left out left off.
 */
export function InvitationSite({
  invitation,
  preview = false,
  messages = [],
  sendWish,
  sendRsvp,
  music = null,
}: InvitationSiteProps) {
  const { colors, gallery, language } = invitation;
  const site = siteOf(invitation);
  const t = dictionaryFor(language);
  const root = useRef<HTMLDivElement>(null);
  const openingEnd = useRef<HTMLDivElement>(null);
  const sections = useMemo(() => visibleSections(invitation), [invitation]);
  const shown = useMemo(() => new Set(sections.map((section) => section.id)), [sections]);
  const navSections = useMemo(() => sections.filter((section) => section.inNav), [sections]);
  const [lightbox, setLightbox] = useState<number | null>(null);
  // A cover waits to be opened; without one the invitation is open from the start.
  const [opened, setOpened] = useState(preview || !site.cover.enabled);
  // While the invitation is being opened, two door panels part across the screen and the
  // couple's photo arrives behind them. The doors never block the page: they are decoration.
  const [doorsParting, setDoorsParting] = useState(false);

  function openInvitation() {
    setOpened(true);
    if (!doorsParting) {
      setDoorsParting(true);
      window.setTimeout(() => setDoorsParting(false), 1400);
    }
  }

  useReveal(root, !preview);
  const active = useActiveSection(root, sectionsKey(navSections.map((section) => section.id)));
  const scrolledPastOpening = useScrolledPast(openingEnd);

  // A link may name a section, such as …/#rsvp: the page then opens on it.
  useEffect(() => {
    if (preview) {
      return;
    }
    const id = window.location.hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (target) {
      const frame = window.requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [preview]);

  const style = siteStyleVariables(colors);
  // In the studio the page around the preview has its own landmarks and its title.
  const Body = preview ? 'div' : 'main';
  const siteClass = cx(
    'invitation-site',
    preview && 'invitation-site--preview',
    // A cover was opened to get here: the site arrives gently instead of simply appearing.
    !preview && site.cover.enabled && 'invitation-site--opening',
  );

  if (!opened) {
    return (
      <div
        className={cx('invitation-site', 'invitation-site--covered')}
        lang={language}
        data-style={site.style}
        style={style}
      >
        <SiteBackdrop />
        <SiteCover
          invitation={invitation}
          photoUrl={invitation.photoUrl}
          t={t}
          onOpen={openInvitation}
        />
      </div>
    );
  }

  return (
    <SitePreviewContext.Provider value={preview}>
      <div ref={root} className={siteClass} lang={language} data-style={site.style} style={style}>
        {/* The moving backdrop the invitation sits on, behind everything the guest reads. */}
        <SiteBackdrop />
        {/* Everything that scrolls sits in one frame, which the stylesheet measures the page by. */}
        <div className="site-frame">
          <HeroSection
            invitation={invitation}
            t={t}
            onAddToCalendar={preview ? undefined : () => downloadCalendarFile(invitation)}
          />
          {/* Marks where the opening screen ends, for the bar at the top to know when to appear. */}
          <div ref={openingEnd} className="site-opening-end" aria-hidden="true" />

          <Body className="site-main">
            {shown.has('intro') && <IntroSection invitation={invitation} t={t} />}
            {shown.has('when') && (
              <WhenSection
                invitation={invitation}
                t={t}
                onAddToCalendar={preview ? undefined : () => downloadCalendarFile(invitation)}
              />
            )}
            {shown.has('story') && <StorySection invitation={invitation} t={t} />}
            {shown.has('couple') && <CoupleSection invitation={invitation} t={t} />}
            {shown.has('schedule') && <ScheduleSection invitation={invitation} t={t} />}
            {shown.has('venue') && <VenueSection invitation={invitation} t={t} />}
            {shown.has('gallery') && gallery.length > 0 && (
              <GallerySection photos={gallery} t={t} onOpen={setLightbox} />
            )}
            {shown.has('dress-code') && <DressCodeSection invitation={invitation} t={t} />}
            {shown.has('stay') && <StaySection invitation={invitation} t={t} />}
            {shown.has('gifts') && <GiftsSection invitation={invitation} t={t} />}
            {shown.has('faq') && <FaqSection invitation={invitation} t={t} />}
            {shown.has('rsvp') && <RsvpSection invitation={invitation} t={t} onSend={sendRsvp} />}
            {shown.has('wishes') && <WishesSection t={t} messages={messages} onSend={sendWish} />}
            {shown.has('contact') && <ContactSection invitation={invitation} t={t} />}
          </Body>

          <FooterSection invitation={invitation} t={t} />
        </div>

        {!preview && (
          <SiteNav
            sections={navSections}
            active={active}
            shown={scrolledPastOpening}
            names={{ groomName: invitation.groomName, brideName: invitation.brideName }}
            t={t}
          />
        )}

        {music && !preview && <SiteMusicButton music={music} t={t} />}

        {/* The doors that part as the invitation opens; the couple's photo arrives behind them. */}
        {doorsParting && !preview && (
          <div className="site-doors" aria-hidden="true">
            <span className="site-doors__panel site-doors__panel--left" />
            <span className="site-doors__seam" />
            <span className="site-doors__panel site-doors__panel--right" />
          </div>
        )}
        {lightbox !== null && gallery[lightbox] && (
          <SiteLightbox
            photos={gallery}
            index={lightbox}
            onClose={() => setLightbox(null)}
            onShow={setLightbox}
            t={t}
          />
        )}
      </div>
    </SitePreviewContext.Provider>
  );
}
