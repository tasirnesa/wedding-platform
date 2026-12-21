/**
 * The decoration of the invitation site: lines, leaves and corners drawn in the accent color.
 * The design the couple chose decides which of them is shown; the stylesheet hides the others.
 */
import type { ReactNode } from 'react';

export function SiteOrnament({ className }: { className?: string }) {
  return (
    <span className={`site-ornament${className ? ` ${className}` : ''}`} aria-hidden="true">
      <svg
        className="site-ornament__classic"
        viewBox="0 0 220 24"
        width="220"
        height="24"
        focusable="false"
      >
        <line x1="4" y1="12" x2="92" y2="12" stroke="currentColor" strokeWidth="1" />
        <circle cx="99" cy="12" r="1.7" fill="currentColor" />
        <rect
          x="105.5"
          y="7.5"
          width="9"
          height="9"
          transform="rotate(45 110 12)"
          fill="currentColor"
        />
        <circle cx="121" cy="12" r="1.7" fill="currentColor" />
        <line x1="128" y1="12" x2="216" y2="12" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg
        className="site-ornament__botanical"
        viewBox="0 0 220 24"
        width="220"
        height="24"
        focusable="false"
      >
        <line x1="4" y1="12" x2="80" y2="12" stroke="currentColor" strokeWidth="1" />
        <path
          d="M110 21 C103 13 103 6 110 2 C117 6 117 13 110 21 Z"
          fill="currentColor"
          opacity="0.9"
        />
        <path d="M96 19 C88 15 85 8 88 3 C95 6 98 13 96 19 Z" fill="currentColor" opacity="0.6" />
        <path
          d="M124 19 C132 15 135 8 132 3 C125 6 122 13 124 19 Z"
          fill="currentColor"
          opacity="0.6"
        />
        <line x1="140" y1="12" x2="216" y2="12" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg
        className="site-ornament__modern"
        viewBox="0 0 220 24"
        width="220"
        height="24"
        focusable="false"
      >
        <rect x="86" y="11.5" width="48" height="1" fill="currentColor" />
      </svg>
    </span>
  );
}

/** The thin lines that close the four corners of a framed card. */
export function SiteCorners() {
  const corner = (
    <svg viewBox="0 0 48 48" width="48" height="48" focusable="false">
      <path d="M47 1 L10 1 Q1 1 1 10 L1 47" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="2" fill="currentColor" />
    </svg>
  );
  return (
    <span className="site-corners" aria-hidden="true">
      <span className="site-corners__item site-corners__item--tl">{corner}</span>
      <span className="site-corners__item site-corners__item--tr">{corner}</span>
      <span className="site-corners__item site-corners__item--bl">{corner}</span>
      <span className="site-corners__item site-corners__item--br">{corner}</span>
    </span>
  );
}

/** Two large leaves, drawn faintly, for the corners of a section. */
export function SiteFoliage() {
  const leaf = (
    <svg viewBox="0 0 200 200" width="200" height="200" focusable="false">
      <path
        d="M8 192 C8 84 84 8 192 8 C176 116 116 176 8 192 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M20 180 C70 130 130 70 180 20 M96 104 L92 60 M112 88 L156 92"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
  return (
    <span className="site-foliage" aria-hidden="true">
      <span className="site-foliage__leaf site-foliage__leaf--tl">{leaf}</span>
      <span className="site-foliage__leaf site-foliage__leaf--br">{leaf}</span>
    </span>
  );
}

/** The marks of the services a guest can share the invitation to. */
export function BrandIcon({ id }: { id: 'whatsapp' | 'telegram' | 'facebook' | 'x' }) {
  const paths: Record<typeof id, ReactNode> = {
    whatsapp: (
      <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.96L2 22l5.18-1.5A9.9 9.9 0 1 0 12.04 2Zm0 1.67a8.24 8.24 0 1 1-4.3 15.28l-.3-.18-3.12.9.92-3.02-.2-.31a8.24 8.24 0 0 1 7-12.67Zm-3.1 3.9c-.14 0-.36.05-.55.26-.19.2-.72.7-.72 1.72s.74 2 .84 2.14c.1.14 1.45 2.26 3.55 3.08 1.75.69 2.1.55 2.48.52.38-.04 1.22-.5 1.4-.99.17-.48.17-.9.12-.98-.05-.09-.19-.14-.4-.25l-1.42-.67c-.19-.07-.34-.1-.48.1-.14.22-.55.7-.67.84-.12.14-.25.16-.46.05a5.6 5.6 0 0 1-2.79-2.44c-.21-.36.21-.34.6-1.12.07-.14.04-.26-.02-.36l-.67-1.6c-.17-.4-.35-.35-.48-.35h-.41Z" />
    ),
    telegram: (
      <path d="M21.9 4.6 18.9 19c-.2 1-.8 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.3.3-.5.5-1 .5l.3-4.6L18.5 6.4c.4-.3-.1-.5-.6-.2L7.3 13.1l-4.5-1.4c-1-.3-1-1 .2-1.4L20.6 3.2c.8-.3 1.5.2 1.3 1.4Z" />
    ),
    facebook: (
      <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.2-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.4V21h3.1Z" />
    ),
    x: (
      <path d="M17.8 3h2.9l-6.4 7.3L21.8 21h-5.9l-4.6-6-5.3 6H3.1l6.8-7.8L2.5 3h6l4.2 5.5L17.8 3Zm-1 16.2h1.6L7.6 4.7H5.9l10.9 14.5Z" />
    ),
  };
  return (
    <svg
      className="site-brand-icon"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {paths[id]}
    </svg>
  );
}
