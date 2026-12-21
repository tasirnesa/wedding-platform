export interface CeremonyMusicPreset {
  id: string;
  labelEn: string;
  labelAm: string;
  labelOm: string;
  tempoBpm: number;
  notesHz: readonly number[];
}

export const CEREMONY_MUSIC_PRESETS: readonly CeremonyMusicPreset[] = [
  {
    id: 'tizita-romance',
    labelEn: 'Tizita Romantic Strings (Traditional Instrumental)',
    labelAm: 'ትዝታ የፍቅር ዜማ (ባህላዊ መሣሪያዊ)',
    labelOm: 'Tizita — Muziiqaa Jaalalaa (Qopheessaa Duraa)',
    tempoBpm: 72,
    notesHz: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0],
  },
  {
    id: 'classic-harp',
    labelEn: 'Royal Celebration Harp',
    labelAm: 'ክላሲክ የሰርግ በገና ዜማ',
    labelOm: 'Muziiqa Beganaa Ayyaanaa',
    tempoBpm: 76,
    notesHz: [293.66, 369.99, 440.0, 587.33, 440.0, 369.99, 329.63, 440.0],
  },
  {
    id: 'addis-serenade',
    labelEn: 'Addis Evening Piano',
    labelAm: 'የአዲስ አበባ የምሽት ፒያኖ',
    labelOm: 'Piyannoo Ganama Addis',
    tempoBpm: 68,
    notesHz: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63],
  },
] as const;

export const CEREMONY_MUSIC_PRESET_IDS = [
  'tizita-romance',
  'classic-harp',
  'addis-serenade',
] as const;

export function findMusicPreset(
  presetId: string | null | undefined,
): CeremonyMusicPreset | undefined {
  if (!presetId) return undefined;
  return CEREMONY_MUSIC_PRESETS.find((preset) => preset.id === presetId);
}

/** A preset's display label in the language of the invitation or of the app. */
export function presetLabel(preset: CeremonyMusicPreset, language: string): string {
  if (language === 'am') return preset.labelAm;
  if (language === 'om') return preset.labelOm;
  return preset.labelEn;
}
