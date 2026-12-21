import { randomInt } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/** How far back the guard looks when it counts what one caller has already sent. */
const WINDOW_MS = 10 * 60 * 1000;
/** Calls one caller may make inside the window, unless the route says otherwise. */
const DEFAULT_LIMIT = 10;
/** Entries are dropped once this many callers are remembered, so memory stays bounded. */
const MAX_REMEMBERED = 5000;

export const PUBLIC_WRITE_LIMIT = 'public-write-limit';

/** Remembers how often each caller has written, inside a rolling window. */
@Injectable()
export class PublicWriteThrottle {
  private readonly sent = new Map<string, number[]>();

  /**
   * Records one call for the caller and says whether it may go through: false once the caller
   * has reached the limit inside the window.
   */
  allow(key: string, limit: number = DEFAULT_LIMIT, now: number = Date.now()): boolean {
    if (this.sent.size >= MAX_REMEMBERED) {
      this.forget(now);
    }
    const since = now - WINDOW_MS;
    const recent = (this.sent.get(key) ?? []).filter((time) => time > since);
    if (recent.length >= limit) {
      this.sent.set(key, recent);
      return false;
    }
    recent.push(now);
    this.sent.set(key, recent);
    return true;
  }

  /** Drops every caller whose last call lies outside the window. */
  private forget(now: number): void {
    const since = now - WINDOW_MS;
    for (const [key, times] of this.sent) {
      if (!times.some((time) => time > since)) {
        this.sent.delete(key);
      }
    }
  }
}

/**
 * Slows down anyone hammering an endpoint that anyone on the internet may write to, such as
 * leaving a wish or sending an RSVP. Answers 429 once the caller is over the limit.
 */
@Injectable()
export class PublicWriteThrottleGuard implements CanActivate {
  constructor(
    private readonly throttle: PublicWriteThrottle,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ ip?: string; route?: { path?: string } }>();
    const limit = this.reflector.get<number>(PUBLIC_WRITE_LIMIT, context.getHandler());
    // Each route counts for itself: sending many photos does not use up the wishes.
    const key = `${request.ip ?? 'unknown'} ${request.route?.path ?? ''}`;
    if (!this.throttle.allow(key, limit)) {
      throw new HttpException('Too many requests. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}
