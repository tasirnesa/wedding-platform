import { useEffect, useState, type RefObject } from 'react';
import { countdownParts } from './site-helpers';

const SECOND_MS = 1000;

/** True when the visitor asked their system to keep movement to a minimum. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Brings a section of the page into view, smoothly unless the visitor prefers otherwise. */
export function scrollToSection(id: string): void {
  const target = document.getElementById(id);
  if (!target) {
    return;
  }
  // Not every DOM has the method, such as the one the tests run in.
  target.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  // The address bar follows, so a reload or a copied link comes back to the same place.
  if (typeof window.history.replaceState === 'function') {
    window.history.replaceState(null, '', `#${id}`);
  }
}

/** The time until a moment, counted down every second and stopped once it has passed. */
export function useCountdown(targetIso: string): ReturnType<typeof countdownParts> {
  const target = Date.parse(targetIso);
  const [now, setNow] = useState(() => Date.now());
  const running = now < target;

  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = window.setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => window.clearInterval(timer);
  }, [running]);

  return countdownParts(targetIso, now);
}

/**
 * Shows each part of the page as it scrolls into view. Until then it waits, slightly lower and
 * transparent, so the page seems to unfold as the guest reads.
 */
export function useReveal(root: RefObject<HTMLElement>, enabled: boolean): void {
  useEffect(() => {
    const scope = root.current;
    if (!scope) {
      return;
    }
    const targets = Array.from(scope.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!enabled || typeof IntersectionObserver === 'undefined') {
      // In the studio, and in a browser without observers, everything is simply shown.
      for (const target of targets) {
        target.classList.add('is-revealed');
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      // A section counts as reached once a little of it has come up from the bottom of the screen.
      { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
    );
    for (const target of targets) {
      observer.observe(target);
    }
    return () => observer.disconnect();
  }, [root, enabled]);
}

/** One string that changes only when the sections change, so effects can depend on it. */
export function sectionsKey(ids: readonly string[]): string {
  return ids.join(',');
}

/**
 * The section a guest is reading, for the bar at the top to point at it. `ids` is the list of
 * section ids as `sectionsKey` writes it.
 */
export function useActiveSection(root: RefObject<HTMLElement>, ids: string): string | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const scope = root.current;
    const sectionIds = ids ? ids.split(',') : [];
    if (!scope || sectionIds.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        }
      },
      // The line across the middle of the screen: whichever section crosses it is the one read.
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
    );
    for (const id of sectionIds) {
      const section = scope.querySelector<HTMLElement>(`[id="${id}"]`);
      if (section) {
        observer.observe(section);
      }
    }
    return () => observer.disconnect();
  }, [root, ids]);
  return active;
}

/** Whether the guest has scrolled past the element, such as the opening screen. */
export function useScrolledPast(sentinel: RefObject<HTMLElement>): boolean {
  // Without observers there is no way to tell, so the guest is taken to have scrolled.
  const [past, setPast] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const element = sentinel.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [sentinel]);
  return past;
}
