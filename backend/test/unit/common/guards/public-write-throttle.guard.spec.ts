import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  PublicWriteThrottle,
  PublicWriteThrottleGuard,
} from '../../../../src/common/guards/public-write-throttle.guard';

const MINUTE = 60 * 1000;

/** What the throttle remembers, for the one test that checks it lets go of old callers. */
function remembered(throttle: PublicWriteThrottle): Map<string, number[]> {
  return (throttle as unknown as { sent: Map<string, number[]> }).sent;
}

describe('PublicWriteThrottle', () => {
  it('lets calls through until the limit, then refuses them', () => {
    const throttle = new PublicWriteThrottle();

    expect(throttle.allow('caller', 2, 0)).toBe(true);
    expect(throttle.allow('caller', 2, 1)).toBe(true);
    expect(throttle.allow('caller', 2, 2)).toBe(false);
  });

  it('counts each caller on their own', () => {
    const throttle = new PublicWriteThrottle();

    throttle.allow('first', 1, 0);
    expect(throttle.allow('first', 1, 1)).toBe(false);
    expect(throttle.allow('second', 1, 1)).toBe(true);
  });

  it('forgets a call once the window has passed', () => {
    const throttle = new PublicWriteThrottle();
    const start = 1_000_000;

    throttle.allow('caller', 1, start);
    expect(throttle.allow('caller', 1, start + 10 * MINUTE - 1)).toBe(false);
    expect(throttle.allow('caller', 1, start + 10 * MINUTE + 1)).toBe(true);
  });

  it('does not let refused calls push the window further back', () => {
    const throttle = new PublicWriteThrottle();
    const start = 1_000_000;

    throttle.allow('caller', 1, start);
    // Hammering for nine minutes changes nothing: the first call still ages out at ten.
    for (let minute = 1; minute < 10; minute += 1) {
      expect(throttle.allow('caller', 1, start + minute * MINUTE)).toBe(false);
    }
    expect(throttle.allow('caller', 1, start + 10 * MINUTE + 1)).toBe(true);
  });

  it('lets go of callers it no longer needs once it is full, so memory stays bounded', () => {
    const throttle = new PublicWriteThrottle();
    const start = 1_000_000;

    throttle.allow('old', 10, start);
    throttle.allow('recent', 10, start + 19 * MINUTE);
    // Filling the memory sweeps it: "old" is outside the window by then, "recent" is not.
    for (let caller = 0; caller < 5000; caller += 1) {
      throttle.allow(`caller-${caller}`, 10, start + 20 * MINUTE);
    }

    expect(remembered(throttle).has('old')).toBe(false);
    expect(remembered(throttle).has('recent')).toBe(true);
  });
});

describe('PublicWriteThrottleGuard', () => {
  it('lets the first calls of a route through and answers 429 once the limit is reached', () => {
    const throttle = new PublicWriteThrottle();
    const guard = new PublicWriteThrottleGuard(
      throttle,
      { get: jest.fn(() => 2) } as unknown as Reflector,
    );
    const call = (ip: string, path: string) =>
      guard.canActivate({
        getHandler: () => 'handler',
        switchToHttp: () => ({ getRequest: () => ({ ip, route: { path } }) }),
      } as unknown as ExecutionContext);

    expect(call('1.2.3.4', '/rsvp')).toBe(true);
    expect(call('1.2.3.4', '/rsvp')).toBe(true);
    expect(() => call('1.2.3.4', '/rsvp')).toThrow(expect.objectContaining({ status: 429 }));
    // Another caller, and another route, are not affected.
    expect(call('5.6.7.8', '/rsvp')).toBe(true);
    expect(call('1.2.3.4', '/messages')).toBe(true);
  });
});
