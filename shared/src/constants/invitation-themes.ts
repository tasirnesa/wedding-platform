import type { InvitationCardColors } from '../types/ceremony-invitation';

export interface InvitationColorTheme {
  id: string;
  cardColor: string;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  pageBackground: string;
}

export const CUSTOM_INVITATION_COLOR_PRESET = 'custom';

/**
 * Curated wedding invitation color palettes. Each preset specifies high-contrast card,
 * accent, text, muted text, and backdrop colors suitable for both Latin and Ethiopic scripts.
 */
export const INVITATION_COLOR_THEMES: readonly InvitationColorTheme[] = [
  {
    id: 'classic-ivory',
    cardColor: '#ffffff',
    accentColor: '#8a5a3b',
    textColor: '#241d19',
    mutedColor: '#6d635b',
    pageBackground: '#fbf8f3',
  },
  {
    id: 'emerald-gold',
    cardColor: '#0f3d2e',
    accentColor: '#d4af37',
    textColor: '#f8f4e8',
    mutedColor: '#c7d6cd',
    pageBackground: '#edf3ef',
  },
  {
    id: 'royal-navy',
    cardColor: '#14243b',
    accentColor: '#d9b56c',
    textColor: '#f7f5f0',
    mutedColor: '#c3cdd9',
    pageBackground: '#edf1f6',
  },
  {
    id: 'rose-blush',
    cardColor: '#fff7f8',
    accentColor: '#a84b60',
    textColor: '#331e24',
    mutedColor: '#7a5a63',
    pageBackground: '#faeff1',
  },
  {
    id: 'burgundy-wine',
    cardColor: '#4a1420',
    accentColor: '#e0b088',
    textColor: '#fbf4ef',
    mutedColor: '#dfc6c2',
    pageBackground: '#f5ebed',
  },
  {
    id: 'sage-garden',
    cardColor: '#f6faf6',
    accentColor: '#4a6b53',
    textColor: '#1f2922',
    mutedColor: '#5c6e61',
    pageBackground: '#eaf1eb',
  },
  {
    id: 'golden-sun',
    cardColor: '#fffdf7',
    accentColor: '#b3741e',
    textColor: '#2c1f10',
    mutedColor: '#786650',
    pageBackground: '#faf3e2',
  },
  {
    id: 'plum-velvet',
    cardColor: '#2d1936',
    accentColor: '#d8b4e2',
    textColor: '#f9f5fb',
    mutedColor: '#d2c2da',
    pageBackground: '#f2ebf5',
  },
  {
    id: 'obsidian-gold',
    cardColor: '#1a1a1c',
    accentColor: '#d6b36a',
    textColor: '#f5f2eb',
    mutedColor: '#c4bfb4',
    pageBackground: '#eceae6',
  },
  {
    id: 'terracotta-clay',
    cardColor: '#fdf8f4',
    accentColor: '#b45338',
    textColor: '#2c1d18',
    mutedColor: '#776159',
    pageBackground: '#f6ebe3',
  },
] as const;

const CLASSIC_IVORY = INVITATION_COLOR_THEMES[0]!;

export const DEFAULT_INVITATION_COLORS: InvitationCardColors = {
  preset: CLASSIC_IVORY.id,
  cardColor: CLASSIC_IVORY.cardColor,
  accentColor: CLASSIC_IVORY.accentColor,
  textColor: CLASSIC_IVORY.textColor,
};

export function findInvitationColorTheme(presetId: string): InvitationColorTheme | undefined {
  return INVITATION_COLOR_THEMES.find((theme) => theme.id === presetId);
}

export function colorsForTheme(theme: InvitationColorTheme): InvitationCardColors {
  return {
    preset: theme.id,
    cardColor: theme.cardColor,
    accentColor: theme.accentColor,
    textColor: theme.textColor,
  };
}

/** Normalizes #RGB or #RRGGBB into lowercase #rrggbb, or returns null when invalid. */
export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) {
    return trimmed;
  }
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(trimmed);
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) ?? '#000000';
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

function mixHex(first: string, second: string, firstWeight: number): string {
  const [r1, g1, b1] = hexToRgb(first);
  const [r2, g2, b2] = hexToRgb(second);
  const secondWeight = 1 - firstWeight;
  const toHex = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r1 * firstWeight + r2 * secondWeight)}${toHex(
    g1 * firstWeight + g2 * secondWeight,
  )}${toHex(b1 * firstWeight + b2 * secondWeight)}`;
}

function relativeLuminance(hex: string): number {
  const channels = hexToRgb(hex).map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

/** WCAG contrast ratio between two hex colors (1 to 21). */
export function contrastRatio(firstHex: string, secondHex: string): number {
  const l1 = relativeLuminance(firstHex);
  const l2 = relativeLuminance(secondHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** True when foreground text may be difficult to read against the background (< 3:1). */
export function hasLowContrast(foregroundHex: string, backgroundHex: string): boolean {
  return contrastRatio(foregroundHex, backgroundHex) < 3;
}

export interface ResolvedInvitationPalette {
  cardColor: string;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  pageBackground: string;
}

/**
 * Resolves the full set of CSS palette values for an invitation card, using the curated preset
 * values when unchanged or deriving readable muted/backdrop colors for custom palettes.
 */
export function resolveInvitationPalette(
  colors?: InvitationCardColors | null,
): ResolvedInvitationPalette {
  if (!colors) {
    return {
      cardColor: CLASSIC_IVORY.cardColor,
      accentColor: CLASSIC_IVORY.accentColor,
      textColor: CLASSIC_IVORY.textColor,
      mutedColor: CLASSIC_IVORY.mutedColor,
      pageBackground: CLASSIC_IVORY.pageBackground,
    };
  }

  const preset = findInvitationColorTheme(colors.preset);
  if (
    preset &&
    preset.cardColor === colors.cardColor.toLowerCase() &&
    preset.accentColor === colors.accentColor.toLowerCase() &&
    preset.textColor === colors.textColor.toLowerCase()
  ) {
    return {
      cardColor: preset.cardColor,
      accentColor: preset.accentColor,
      textColor: preset.textColor,
      mutedColor: preset.mutedColor,
      pageBackground: preset.pageBackground,
    };
  }

  return {
    cardColor: colors.cardColor,
    accentColor: colors.accentColor,
    textColor: colors.textColor,
    mutedColor: mixHex(colors.textColor, colors.cardColor, 0.72),
    pageBackground: mixHex(colors.accentColor, '#fbf8f3', 0.1),
  };
}

/** The colors the full invitation site needs, on top of the card's. */
export interface ResolvedInvitationSitePalette extends ResolvedInvitationPalette {
  /** Text that reads on the accent color: the card or the text color, whichever contrasts more. */
  onAccent: string;
  /** The accent color laid lightly over the card, for tinted panels and buttons. */
  softAccent: string;
  /** A border: the accent color laid over the card. */
  lineColor: string;
  /** A section that stands out from the page, and the text that reads on it. */
  bandColor: string;
  onBand: string;
  /** A shade of the text color, for the curtain that keeps words readable over a photo. */
  shadeColor: string;
}

/**
 * Resolves the palette of the whole invitation site: the card's colors, plus the few an entire
 * page needs that a single card does not.
 */
export function resolveInvitationSitePalette(
  colors?: InvitationCardColors | null,
): ResolvedInvitationSitePalette {
  const palette = resolveInvitationPalette(colors);
  const onAccent =
    contrastRatio(palette.cardColor, palette.accentColor) >=
    contrastRatio(palette.textColor, palette.accentColor)
      ? palette.cardColor
      : palette.textColor;

  return {
    ...palette,
    onAccent,
    softAccent: mixHex(palette.cardColor, palette.accentColor, 0.9),
    lineColor: mixHex(palette.cardColor, palette.accentColor, 0.7),
    bandColor: palette.textColor,
    onBand: palette.cardColor,
    shadeColor: mixHex(palette.textColor, '#000000', 0.6),
  };
}
