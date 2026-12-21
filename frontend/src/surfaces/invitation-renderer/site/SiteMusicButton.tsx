import { Music, Pause, Volume2 } from 'lucide-react';
import type { Dictionary } from '../../../i18n/locale';

/** What the site needs to know about the ceremony music, and how to start or stop it. */
export interface SiteMusic {
  /** The song's name, or a few words saying what is playing. */
  label: string;
  playing: boolean;
  /** True when the browser waited for a tap before it would start the music. */
  needsTap: boolean;
  onToggle: () => void;
}

interface SiteMusicButtonProps {
  music: SiteMusic;
  t: Dictionary;
}

/**
 * The music of the invitation, always within reach at the corner of the screen. The disc turns
 * while the music plays.
 */
export function SiteMusicButton({ music, t }: SiteMusicButtonProps) {
  const name = music.playing ? t.invitation.musicPause : t.invitation.musicPlay;

  return (
    <button
      type="button"
      className={music.playing ? 'site-music site-music--playing' : 'site-music'}
      aria-label={`${name} · ${music.label}`}
      title={`${name} · ${music.label}`}
      onClick={music.onToggle}
    >
      <span className="site-music__disc" aria-hidden="true">
        {music.playing ? <Pause size={18} /> : <Music size={18} />}
      </span>
      <span className="site-music__text">
        {music.needsTap && !music.playing ? (
          <>
            <Volume2 size={14} aria-hidden="true" />
            {t.invitation.musicTapToPlay}
          </>
        ) : (
          music.label
        )}
      </span>
    </button>
  );
}
