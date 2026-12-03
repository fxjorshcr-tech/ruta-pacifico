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
 * armNavigationFallback() watches one navigation: if the address is still
 * the same after NAVIGATION_FALLBACK_MS, the browser loads the page itself
 * (its own progress bar, its own retries and error page). useSafeRouter() is
 * useRouter() with that watch on every push and replace.
 */

/** How long a client-side navigation may stay pending before the browser takes over. */
export const NAVIGATION_FALLBACK_MS = 6000;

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
  if (!env) return () => {};
  const { location } = env;

  let target: URL;
  try {
    target = new URL(href, location.href);
  } catch {
    return () => {};
  }
  if (target.origin !== location.origin) return () => {};

  const startedAt = location.pathname + location.search;
  if (target.pathname + target.search === startedAt) return () => {};

  const timer = env.setTimeout(() => {
    // The address changed: the navigation landed, or the visitor went
    // somewhere else in the meantime. Either way there is nothing to rescue.
    if (location.pathname + location.search !== startedAt) return;
    if (mode === "replace") location.replace(target.href);
    else location.assign(target.href);
  }, timeoutMs);

  return () => env.clearTimeout(timer as never);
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
        armNavigationFallback(args[0], "push");
        router.push(...args);
      },
      replace: (...args: Parameters<typeof router.replace>) => {
        armNavigationFallback(args[0], "replace");
        router.replace(...args);
      },
    }),
    [router],
  );
}
