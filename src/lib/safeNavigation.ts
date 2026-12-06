"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";

/**
 * A client-side navigation (router.push / router.replace) only changes the
 * address once the next page's data has arrived. On a phone with a weak
 * signal that request can hang without ever failing: the address never
 * changes, nothing tells the visitor, and the button they tapped stays on
 * "Loading…" for good. Next already falls back to a full page load when the
 * request FAILS; this covers the request that never answers.
 *
 * armNavigationFallback() watches one navigation: if the address has not
 * changed ONCE in NAVIGATION_FALLBACK_MS, the browser loads the page itself
 * (its own progress bar, its own retries and error page). useSafeRouter() is
 * useRouter() with that watch on every push and replace.
 *
 * The watch ends the moment the address changes. Looking only when the time
 * is up is wrong: a visitor who opened a route, saw the price and pressed
 * Back within those seconds was standing on the starting address again, and
 * was thrown forward to the page they had just left.
 */

/** How long a client-side navigation may stay pending before the browser takes over. */
export const NAVIGATION_FALLBACK_MS = 6000;

/** How often a pending navigation is looked at, to notice the moment it lands. */
export const NAVIGATION_POLL_MS = 250;

type NavigationMode = "push" | "replace";

/** The slice of `window` the fallback needs. */
export interface NavigationEnv {
  location: {
    href: string;
    origin: string;
    pathname: string;
    search: string;
    assign: (url: string) => void;
    replace: (url: string) => void;
  };
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: never) => void;
}

/** What armNavigationFallback() returns when there is nothing to watch. */
const NOT_WATCHING = () => {};

/**
 * Watch a navigation that was just started towards `href`. Returns a function
 * that cancels the watch. Does nothing when the target is the page the
 * visitor is already on (same path and query: the address would never
 * change, and a reload would be wrong) or another origin.
 */
export function armNavigationFallback(
  href: string,
  mode: NavigationMode = "push",
  timeoutMs: number = NAVIGATION_FALLBACK_MS,
  env: NavigationEnv | undefined = typeof window === "undefined"
    ? undefined
    : (window as unknown as NavigationEnv),
): () => void {
  if (!env) return NOT_WATCHING;
  const { location } = env;

  let target: URL;
  try {
    target = new URL(href, location.href);
  } catch {
    return NOT_WATCHING;
  }
  if (target.origin !== location.origin) return NOT_WATCHING;

  const startedAt = location.pathname + location.search;
  if (target.pathname + target.search === startedAt) return NOT_WATCHING;

  let timer: unknown;
  let waited = 0;
  let cancelled = false;

  const look = () => {
    if (cancelled) return;
    // The address changed: the navigation landed, or the visitor went
    // somewhere else. The watch is over for good — if they come back to this
    // page a moment later, that is their choice and nothing sends them away.
    if (location.pathname + location.search !== startedAt) return;
    if (waited >= timeoutMs) {
      if (mode === "replace") location.replace(target.href);
      else location.assign(target.href);
      return;
    }
    const wait = Math.min(NAVIGATION_POLL_MS, timeoutMs - waited);
    waited += wait;
    timer = env.setTimeout(look, wait);
  };
  look();

  return () => {
    cancelled = true;
    env.clearTimeout(timer as never);
  };
}

/**
 * Only the latest navigation is watched: a visitor who taps a second button
 * while the first page is still loading wants the second one. A call that
 * goes nowhere (same page) leaves the watch in place.
 */
let cancelPendingWatch: () => void = NOT_WATCHING;

function watchNavigation(href: string, mode: NavigationMode) {
  const cancel = armNavigationFallback(href, mode);
  if (cancel === NOT_WATCHING) return;
  cancelPendingWatch();
  cancelPendingWatch = cancel;
}

/**
 * useRouter() whose push() and replace() cannot hang forever: if the
 * client-side navigation has not landed after NAVIGATION_FALLBACK_MS, the
 * browser loads the page itself.
 */
export function useSafeRouter() {
  const router = useRouter();
  return useMemo(
    () => ({
      ...router,
      push: (...args: Parameters<typeof router.push>) => {
        watchNavigation(args[0], "push");
        router.push(...args);
      },
      replace: (...args: Parameters<typeof router.replace>) => {
        watchNavigation(args[0], "replace");
        router.replace(...args);
      },
    }),
    [router],
  );
}
