export interface MapCoordinates {
  latitude: number;
  longitude: number;
}

const GOOGLE_MAPS_HOST_PATTERN = /^(?:www\.)?google\.[a-z.]+$/i;
const MAPS_SUBDOMAIN_HOST_PATTERN = /^maps\.google\.[a-z.]+$/i;
const SHORT_MAPS_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl']);

function roundCoord(value: number): number {
  return Number(value.toFixed(6));
}

function isValidCoordinates(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function parseCoordPair(raw: string): MapCoordinates | null {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(?:$|[,/])/.exec(raw);
  if (!match) {
    return null;
  }
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (!isValidCoordinates(latitude, longitude)) {
    return null;
  }
  return { latitude: roundCoord(latitude), longitude: roundCoord(longitude) };
}

/**
 * Checks whether a string is an http(s) Google Maps URL (full maps.google.*, google.* /maps,
 * or shortened maps.app.goo.gl / goo.gl/maps links).
 */
export function isGoogleMapsUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (MAPS_SUBDOMAIN_HOST_PATTERN.test(host)) {
    return true;
  }
  if (GOOGLE_MAPS_HOST_PATTERN.test(host)) {
    return parsed.pathname === '/maps' || parsed.pathname.startsWith('/maps/');
  }
  if (host === 'maps.app.goo.gl') {
    return parsed.pathname.length > 1;
  }
  if (SHORT_MAPS_HOSTS.has(host)) {
    return parsed.pathname.startsWith('/maps/');
  }
  return false;
}

/**
 * Extracts pin coordinates from common Google Maps URLs (`!3d..!4d..`, `@lat,lng`, `?q=lat,lng`,
 * `?ll=lat,lng`), or returns null when the link does not embed coordinates (such as short links).
 */
export function extractCoordinatesFromGoogleMapsUrl(rawUrl: string): MapCoordinates | null {
  if (!isGoogleMapsUrl(rawUrl)) {
    return null;
  }
  const parsed = new URL(rawUrl.trim());

  // Place URLs carry the pin in !3d<lat>!4d<lng>; check that before @lat,lng (the viewport center).
  const dataPin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(parsed.href);
  if (dataPin) {
    const latitude = Number(dataPin[1]);
    const longitude = Number(dataPin[2]);
    if (isValidCoordinates(latitude, longitude)) {
      return { latitude: roundCoord(latitude), longitude: roundCoord(longitude) };
    }
  }

  const atMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(parsed.pathname);
  if (atMatch) {
    const latitude = Number(atMatch[1]);
    const longitude = Number(atMatch[2]);
    if (isValidCoordinates(latitude, longitude)) {
      return { latitude: roundCoord(latitude), longitude: roundCoord(longitude) };
    }
  }

  for (const param of ['q', 'query', 'll', 'center']) {
    const value = parsed.searchParams.get(param);
    if (value) {
      const coords = parseCoordPair(value);
      if (coords) {
        return coords;
      }
    }
  }

  return null;
}

/** Builds a Google Maps link for raw latitude/longitude coordinates. */
export function googleMapsCoordinatesUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps?q=${roundCoord(latitude)},${roundCoord(longitude)}`;
}

/** Builds a Google Maps search URL so the couple can locate their venue and copy its pin link. */
export function googleMapsSearchUrl(venueName: string, venueAddress?: string | null): string {
  const query = [venueName.trim(), venueAddress?.trim()].filter(Boolean).join(', ');
  if (!query) {
    return 'https://www.google.com/maps';
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function queryFromMapsUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const q = parsed.searchParams.get('q') ?? parsed.searchParams.get('query');
    if (q?.trim()) {
      return q.trim();
    }
    const placeMatch = /\/maps\/place\/([^/]+)/.exec(parsed.pathname);
    if (placeMatch?.[1]) {
      return decodeURIComponent(placeMatch[1].replace(/\+/g, ' '));
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves the Google Maps link for a venue: uses the explicit Google Maps URL when valid,
 * or automatically creates a Google Maps search URL from the venue name and address.
 */
export function resolveVenueMapsLink(options: {
  mapsUrl?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
}): string | null {
  const { mapsUrl, venueName, venueAddress } = options;
  if (mapsUrl && isGoogleMapsUrl(mapsUrl)) {
    return mapsUrl.trim();
  }
  const query = [venueName?.trim(), venueAddress?.trim()].filter(Boolean).join(', ');
  return query ? googleMapsSearchUrl(venueName ?? '', venueAddress) : null;
}

/**
 * Returns an embeddable Google Maps iframe URL from coordinates, an explicit Google Maps link,
 * or automatically from the venue name and address.
 */
export function googleMapsEmbedUrl(options: {
  mapsUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  venueName?: string | null;
  venueAddress?: string | null;
}): string | null {
  const { mapsUrl, latitude, longitude, venueName, venueAddress } = options;

  if (latitude != null && longitude != null && isValidCoordinates(latitude, longitude)) {
    return `https://maps.google.com/maps?q=${roundCoord(latitude)},${roundCoord(longitude)}&z=15&output=embed`;
  }

  if (mapsUrl && isGoogleMapsUrl(mapsUrl)) {
    const coords = extractCoordinatesFromGoogleMapsUrl(mapsUrl);
    if (coords) {
      return `https://maps.google.com/maps?q=${coords.latitude},${coords.longitude}&z=15&output=embed`;
    }
    const urlQuery = queryFromMapsUrl(mapsUrl);
    if (urlQuery) {
      return `https://maps.google.com/maps?q=${encodeURIComponent(urlQuery)}&z=15&output=embed`;
    }
  }

  const venueQuery = [venueName?.trim(), venueAddress?.trim()].filter(Boolean).join(', ');
  if (venueQuery) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(venueQuery)}&z=15&output=embed`;
  }

  return null;
}
