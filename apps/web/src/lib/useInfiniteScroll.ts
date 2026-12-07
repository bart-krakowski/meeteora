import { useCallback, useEffect, useRef } from 'react';

export interface UseInfiniteScrollOptions {
  onReachStart?: () => void;
  onReachEnd?: () => void;
  root?: React.RefObject<Element | null>;
  rootMargin?: string;
  threshold?: number;
  cooldownMs?: number;
  disabled?: boolean;
}

export function useInfiniteScroll({
  onReachStart,
  onReachEnd,
  root,
  rootMargin = '0px',
  threshold = 0,
  cooldownMs = 800,
  disabled = false,
}: UseInfiniteScrollOptions = {}): {
  startSentinelRef: React.RefObject<HTMLDivElement | null>;
  endSentinelRef: React.RefObject<HTMLDivElement | null>;
  markProgrammaticScroll: () => void;
} {
  const startSentinelRef = useRef<HTMLDivElement>(null);
  const endSentinelRef = useRef<HTMLDivElement>(null);

  const onReachStartRef = useRef(onReachStart);
  const onReachEndRef = useRef(onReachEnd);
  onReachStartRef.current = onReachStart;
  onReachEndRef.current = onReachEnd;

  const lastFiredRef = useRef({ start: 0, end: 0 });

  const armedRef = useRef({ start: true, end: true });
  const expectedOffsetRef = useRef<{ top: number; left: number } | null>(null);

  const autoFillAttemptsRef = useRef({ start: 0, end: 0 });
  const MAX_AUTO_FILL_ATTEMPTS = 12;

  const markProgrammaticScroll = useCallback(() => {
    armedRef.current = { start: false, end: false };
    const el = root?.current ?? null;
    expectedOffsetRef.current = el
      ? { top: el.scrollTop, left: el.scrollLeft }
      : null;
  }, [root]);

  useEffect(() => {
    if (disabled) return undefined;

    const rootEl = root?.current ?? null;

    const pendingTimeouts: Array<ReturnType<typeof setTimeout>> = [];

    const containerNeedsFill = () =>
      rootEl != null &&
      rootEl.scrollHeight <= rootEl.clientHeight &&
      rootEl.scrollWidth <= rootEl.clientWidth;

    const scheduleRedeliver = (
      sentinelRef: React.RefObject<HTMLDivElement | null>,
      direction: 'start' | 'end',
    ) => {
      const tid = setTimeout(() => {
        const el = sentinelRef.current;
        if (!el) return;
        if (
          containerNeedsFill() &&
          autoFillAttemptsRef.current[direction] < MAX_AUTO_FILL_ATTEMPTS
        ) {
          autoFillAttemptsRef.current[direction] += 1;
          armedRef.current[direction] = true;
        }
        observer.unobserve(el);
        observer.observe(el);
      }, cooldownMs + 50);
      pendingTimeouts.push(tid);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const now = Date.now();

        for (const entry of entries) {
          if (!entry.isIntersecting) continue;

          if (
            entry.target === startSentinelRef.current &&
            armedRef.current.start &&
            now - lastFiredRef.current.start >= cooldownMs
          ) {
            lastFiredRef.current.start = now;
            armedRef.current.start = false;
            onReachStartRef.current?.();
            scheduleRedeliver(startSentinelRef, 'start');
          } else if (
            entry.target === endSentinelRef.current &&
            armedRef.current.end &&
            now - lastFiredRef.current.end >= cooldownMs
          ) {
            lastFiredRef.current.end = now;
            armedRef.current.end = false;
            onReachEndRef.current?.();
            scheduleRedeliver(endSentinelRef, 'end');
          }
        }
      },
      { root: rootEl, rootMargin, threshold },
    );

    const startEl = startSentinelRef.current;
    const endEl = endSentinelRef.current;
    if (startEl) observer.observe(startEl);
    if (endEl) observer.observe(endEl);

    const redeliver = () => {
      for (const el of [startSentinelRef.current, endSentinelRef.current]) {
        if (!el) continue;
        observer.unobserve(el);
        observer.observe(el);
      }
    };

    const onScroll = () => {
      const expected = expectedOffsetRef.current;
      expectedOffsetRef.current = null;
      if (
        rootEl &&
        expected &&
        expected.top === rootEl.scrollTop &&
        expected.left === rootEl.scrollLeft
      ) {
        return;
      }
      if (armedRef.current.start && armedRef.current.end) return;
      autoFillAttemptsRef.current = { start: 0, end: 0 };
      armedRef.current = { start: true, end: true };
      redeliver();
    };

    const scrollTarget: EventTarget = rootEl ?? window;
    scrollTarget.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      scrollTarget.removeEventListener('scroll', onScroll);
      pendingTimeouts.forEach(clearTimeout);
    };
  }, [root, rootMargin, threshold, cooldownMs, disabled]);

  return { startSentinelRef, endSentinelRef, markProgrammaticScroll };
}
