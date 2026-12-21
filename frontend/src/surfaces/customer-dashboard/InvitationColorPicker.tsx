import { useState } from 'react';
import {
  colorsForTheme,
  CUSTOM_INVITATION_COLOR_PRESET,
  hasLowContrast,
  INVITATION_COLOR_THEMES,
  normalizeHexColor,
  type InvitationCardColors,
} from '@wedora/shared';
import { useLocale } from '../../i18n/locale';
import './InvitationColorPicker.css';

type ColorSlot = 'cardColor' | 'accentColor' | 'textColor';

interface InvitationColorPickerProps {
  value: InvitationCardColors;
  error?: string;
  onChange: (next: InvitationCardColors) => void;
}

/**
 * Lets the couple choose from curated invitation color palettes or pick any custom card,
 * accent, and text colors they want.
 */
export function InvitationColorPicker({ value, error, onChange }: InvitationColorPickerProps) {
  const { t } = useLocale();
  const [editing, setEditing] = useState<{ slot: ColorSlot; text: string } | null>(null);

  const slots: { key: ColorSlot; label: string }[] = [
    { key: 'cardColor', label: t.create.cardColor },
    { key: 'accentColor', label: t.create.accentColor },
    { key: 'textColor', label: t.create.textColor },
  ];

  function selectPreset(themeId: string) {
    setEditing(null);
    if (themeId === CUSTOM_INVITATION_COLOR_PRESET) {
      onChange({ ...value, preset: CUSTOM_INVITATION_COLOR_PRESET });
      return;
    }
    const theme = INVITATION_COLOR_THEMES.find((item) => item.id === themeId);
    if (theme) {
      onChange(colorsForTheme(theme));
    }
  }

  function updateColor(slot: ColorSlot, hex: string) {
    onChange({
      ...value,
      preset: CUSTOM_INVITATION_COLOR_PRESET,
      [slot]: hex.toLowerCase(),
    });
  }

  function handlePickerChange(slot: ColorSlot, hex: string) {
    setEditing(null);
    updateColor(slot, hex);
  }

  function handleHexInput(slot: ColorSlot, raw: string) {
    setEditing({ slot, text: raw });
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      updateColor(slot, normalized);
    }
  }

  const lowContrast = hasLowContrast(value.textColor, value.cardColor);

  return (
    <fieldset className={error ? 'color-picker color-picker--invalid' : 'color-picker'}>
      <legend className="color-picker__legend">{t.create.colors}</legend>
      <p className="color-picker__help">{t.create.colorsHelp}</p>

      <div className="color-picker__presets">
        {INVITATION_COLOR_THEMES.map((theme) => {
          const checked = value.preset === theme.id;
          const label = t.create.colorThemes[theme.id as keyof typeof t.create.colorThemes];
          return (
            <label
              key={theme.id}
              className={
                checked
                  ? 'color-picker__option color-picker__option--active'
                  : 'color-picker__option'
              }
            >
              <input
                type="radio"
                name="colorPreset"
                value={theme.id}
                checked={checked}
                className="color-picker__radio"
                onChange={() => selectPreset(theme.id)}
              />
              <span
                className="color-picker__swatch"
                aria-hidden="true"
                style={{ backgroundColor: theme.cardColor, borderColor: theme.accentColor }}
              >
                <span className="color-picker__dot" style={{ backgroundColor: theme.textColor }} />
              </span>
              <span className="color-picker__name">{label}</span>
            </label>
          );
        })}

        <label
          className={
            value.preset === CUSTOM_INVITATION_COLOR_PRESET
              ? 'color-picker__option color-picker__option--active'
              : 'color-picker__option'
          }
        >
          <input
            type="radio"
            name="colorPreset"
            value={CUSTOM_INVITATION_COLOR_PRESET}
            checked={value.preset === CUSTOM_INVITATION_COLOR_PRESET}
            className="color-picker__radio"
            onChange={() => selectPreset(CUSTOM_INVITATION_COLOR_PRESET)}
          />
          <span
            className="color-picker__swatch color-picker__swatch--custom"
            aria-hidden="true"
            style={{ backgroundColor: value.cardColor, borderColor: value.accentColor }}
          >
            <span className="color-picker__dot" style={{ backgroundColor: value.textColor }} />
          </span>
          <span className="color-picker__name">{t.create.customColor}</span>
        </label>
      </div>

      <div className="color-picker__custom">
        {slots.map(({ key, label }) => {
          const inputId = `color-${key}`;
          const textValue = editing?.slot === key ? editing.text : value[key];
          return (
            <div key={key} className="color-slot">
              <label className="color-slot__label" htmlFor={inputId}>
                {label}
              </label>
              <div className="color-slot__controls">
                <input
                  id={inputId}
                  name={key}
                  type="color"
                  className="color-slot__well"
                  value={value[key]}
                  onChange={(event) => handlePickerChange(key, event.target.value)}
                />
                <input
                  type="text"
                  className="color-slot__hex"
                  aria-label={`${label} hex`}
                  value={textValue}
                  maxLength={7}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => handleHexInput(key, event.target.value)}
                  onBlur={() => setEditing(null)}
                />
              </div>
            </div>
          );
        })}
      </div>

      {lowContrast && (
        <p className="color-picker__warning" role="status">
          {t.create.lowContrast}
        </p>
      )}
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
