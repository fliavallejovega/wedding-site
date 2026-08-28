"use client";

import { useEffect, useRef } from "react";

function getRevealObserverOptions(threshold: number) {
  if (typeof window === "undefined") {
    return { threshold, rootMargin: "0px 0px -32px 0px", touch: false };
  }

  const touch =
    window.matchMedia?.("(hover: none)").matches ||
    window.matchMedia?.("(max-width: 768px)").matches;

  if (touch) {
    return { threshold: Math.min(threshold, 0.01), rootMargin: "0px 0px 15% 0px", touch: true };
  }

  return { threshold, rootMargin: "0px 0px -32px 0px", touch: false };
}

const REVEAL_SELECTOR =
  ".mem-live-layer, .text-reveal, [data-reveal], [data-reveal-fade], [data-reveal-scale], .fade-up-slow, .mask-reveal, .cinematic-zoom";

function revealDescendants(root: Element) {
  root.querySelectorAll(REVEAL_SELECTOR).forEach((el) => el.classList.add("is-visible"));
}

function revealAll(container: HTMLElement) {
  container.classList.add("is-visible");
  revealDescendants(container);
}

function isInViewport(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || document.documentElement.clientHeight;
  return rect.top < vh * 0.92 && rect.bottom > vh * 0.08;
}

/**
 * Attaches an IntersectionObserver to the returned ref's container.
 * Every descendant element with a [data-reveal] or [data-reveal-fade]
 * attribute receives the `.is-visible` class as it scrolls into view,
 * triggering the CSS transitions defined in globals.css.
 *
 * The observer disconnects and never re-triggers (animate once).
 */
export function useReveal(threshold = 0.12) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      revealAll(container);
    };

    if (typeof IntersectionObserver === "undefined") {
      finish();
      return;
    }

    const { threshold: t, rootMargin, touch } = getRevealObserverOptions(threshold);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            if (entry.target === container) {
              finish();
            }
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: t, rootMargin }
    );

    // Observe only the container — revealAll() propagates is-visible to all
    // descendants via querySelectorAll. Observing each child individually
    // created ~480 IO targets and dominated main-thread callback overhead.
    observer.observe(container);

    const tryImmediate = () => {
      if (isInViewport(container)) finish();
    };

    requestAnimationFrame(tryImmediate);
    requestAnimationFrame(() => requestAnimationFrame(tryImmediate));

    const onScroll = () => tryImmediate();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onScroll, { passive: true });

    const fallbackMs = touch ? 400 : 1800;
    const fallback = window.setTimeout(finish, fallbackMs);

    return () => {
      window.clearTimeout(fallback);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onScroll);
      observer.disconnect();
    };
  }, [threshold]);

  return ref;
}
