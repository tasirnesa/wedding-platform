import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  findMusicPreset,
  presetLabel,
  resolveInvitationPalette,
  type CeremonyGuestMessage,
  type CeremonyInvitation,
  type CeremonyRsvpInput,
  type CeremonyRsvpReceipt,
} from '@wedora/shared';
import { dictionaryFor, useLocale } from '../../i18n/locale';
import { ApiError } from '../../lib/api/client';
import {
  createGuestMessage,
  getInvitation,
  listGuestMessages,
  submitRsvp,
} from '../../lib/api/ceremony-invitations';
import { startPresetCeremonyMusic, type PresetPlayerHandle } from '../../lib/ceremony-audio';
import { InvitationSite } from './site/InvitationSite';
import './InvitationPage.css';

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; invitation: CeremonyInvitation }
  | { status: 'not-found' }
  | { status: 'failed' };

const LOADING: LoadState = { status: 'loading' };

/** The public ceremony invitation a guest opens from the link the couple shared. */
export function InvitationPage() {
  const { organizationSlug = '', weddingSlug = '' } = useParams();
  const { t: appText } = useLocale();
  // Each result remembers the link and the attempt it belongs to, so a new one shows "loading" at once.
  const [result, setResult] = useState<{ link: string; attempt: number; state: LoadState } | null>(
    null,
  );
  // "Try again" bumps this to repeat the request.
  const [attempt, setAttempt] = useState(0);

  const [messages, setMessages] = useState<CeremonyGuestMessage[]>([]);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [needsMusicTap, setNeedsMusicTap] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const presetPlayerRef = useRef<PresetPlayerHandle | null>(null);

  const link = `${organizationSlug}/${weddingSlug}`;
  const state: LoadState =
    result?.link === link && result.attempt === attempt ? result.state : LOADING;

  useEffect(() => {
    let cancelled = false;
    getInvitation(organizationSlug, weddingSlug).then(
      (invitation) => {
        if (!cancelled) {
          setResult({ link, attempt, state: { status: 'loaded', invitation } });
        }
      },
      (error: unknown) => {
        if (cancelled) {
          return;
        }
        const failed = error instanceof ApiError && error.status === 404 ? 'not-found' : 'failed';
        setResult({ link, attempt, state: { status: failed } });
      },
    );

    listGuestMessages(organizationSlug, weddingSlug).then(
      (rows) => {
        if (!cancelled) {
          setMessages(rows);
        }
      },
      () => {
        // Ignore transient message load failures so the invitation always stays visible.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [link, organizationSlug, weddingSlug, attempt]);

  const loadedInvitation = state.status === 'loaded' ? state.invitation : null;
  const loadedMusic = loadedInvitation?.music ?? null;

  useEffect(() => {
    if (loadedInvitation) {
      document.title = `${loadedInvitation.title} · ${dictionaryFor(loadedInvitation.language).brand}`;
    }
  }, [loadedInvitation]);

  useEffect(() => {
    if (!loadedMusic) {
      return;
    }

    let cancelled = false;

    const tryStartAudio = () => {
      if (cancelled) return;
      if (loadedMusic.url && audioRef.current) {
        const audio = audioRef.current;
        if (typeof audio.play === 'function') {
          void Promise.resolve(audio.play()).then(
            () => {
              if (!cancelled) {
                setMusicPlaying(true);
                setNeedsMusicTap(false);
              }
            },
            () => {
              if (!cancelled) {
                setMusicPlaying(false);
                setNeedsMusicTap(true);
              }
            },
          );
        }
        return;
      }

      if (loadedMusic.preset) {
        presetPlayerRef.current?.stop();
        const handle = startPresetCeremonyMusic(loadedMusic.preset);
        presetPlayerRef.current = handle;
        if (handle) {
          Promise.resolve().then(() => {
            if (!cancelled) {
              setMusicPlaying(true);
              setNeedsMusicTap(false);
            }
          });
        }
      }
    };

    tryStartAudio();

    const unlockOnGesture = () => {
      if (!presetPlayerRef.current && (!audioRef.current || audioRef.current.paused)) {
        tryStartAudio();
      } else if (loadedMusic.url && audioRef.current?.paused) {
        tryStartAudio();
      }
    };

    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      presetPlayerRef.current?.stop();
      presetPlayerRef.current = null;
    };
  }, [loadedMusic]);

  function toggleMusic() {
    if (!loadedMusic) return;
    if (loadedMusic.url && audioRef.current) {
      if (musicPlaying) {
        audioRef.current.pause();
        setMusicPlaying(false);
      } else if (typeof audioRef.current.play === 'function') {
        void Promise.resolve(audioRef.current.play()).then(
          () => {
            setMusicPlaying(true);
            setNeedsMusicTap(false);
          },
          () => {
            setNeedsMusicTap(true);
          },
        );
      }
      return;
    }

    if (loadedMusic.preset) {
      if (musicPlaying) {
        presetPlayerRef.current?.stop();
        presetPlayerRef.current = null;
        setMusicPlaying(false);
      } else {
        presetPlayerRef.current = startPresetCeremonyMusic(loadedMusic.preset);
        setMusicPlaying(true);
        setNeedsMusicTap(false);
      }
    }
  }

  function retry() {
    setAttempt((current) => current + 1);
  }

  /** Adds a wish to the book as soon as the API has it, so the guest sees it without reloading. */
  async function sendWish(input: { guestName: string; message: string }) {
    const created = await createGuestMessage(organizationSlug, weddingSlug, input);
    setMessages((current) => [created, ...current]);
    return created;
  }

  function sendRsvp(input: CeremonyRsvpInput): Promise<CeremonyRsvpReceipt> {
    return submitRsvp({ organizationSlug, slug: weddingSlug }, input);
  }

  if (state.status !== 'loaded') {
    return (
      <main className="invitation-page">
        <div className="invitation-state" role={state.status === 'loading' ? 'status' : undefined}>
          {state.status === 'loading' && <p>{appText.invitation.loading}</p>}
          {state.status === 'not-found' && (
            <>
              <h1 className="invitation-state__title">{appText.invitation.notFound}</h1>
              <Link to="/create" className="button">
                {appText.home.createInvitation}
              </Link>
            </>
          )}
          {state.status === 'failed' && (
            <>
              <h1 className="invitation-state__title">{appText.invitation.loadFailed}</h1>
              <button type="button" className="button" onClick={retry}>
                {appText.invitation.tryAgain}
              </button>
            </>
          )}
        </div>
      </main>
    );
  }

  const { invitation } = state;
  const langDict = dictionaryFor(invitation.language);
  const palette = resolveInvitationPalette(invitation.colors);
  const pageStyle = {
    '--invitation-backdrop': palette.pageBackground,
  } as CSSProperties;

  const musicLabel = (() => {
    if (!invitation.music) return '';
    if (invitation.music.title) return invitation.music.title;
    const preset = findMusicPreset(invitation.music.preset);
    if (!preset) return langDict.invitation.musicPlay;
    return presetLabel(preset, invitation.language);
  })();

  return (
    <div className="invitation-page" style={pageStyle}>
      {invitation.music?.url ? (
        // The song itself. Its play and pause are decided by the button in the corner.
        <audio
          ref={audioRef}
          src={invitation.music.url}
          autoPlay
          loop
          playsInline
          preload="auto"
          onPlay={() => {
            setMusicPlaying(true);
            setNeedsMusicTap(false);
          }}
          onPause={() => setMusicPlaying(false)}
        />
      ) : null}

      <InvitationSite
        invitation={invitation}
        messages={messages}
        sendWish={sendWish}
        sendRsvp={sendRsvp}
        music={
          invitation.music
            ? {
                label: musicLabel,
                playing: musicPlaying,
                needsTap: needsMusicTap,
                onToggle: toggleMusic,
              }
            : null
        }
      />
    </div>
  );
}
