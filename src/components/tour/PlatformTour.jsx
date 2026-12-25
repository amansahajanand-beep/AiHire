import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, PartyPopper, X } from 'lucide-react';
import { completeTour, fetchMe } from '../../api/auth';
import { setAuthSession } from '../../api/config';
import { TOUR_STEPS, TOUR_STEP_KEY, tourDoneKey } from './tourSteps';

const PAD = 8; // space between the spotlight and the element
const GAP = 14; // space between the spotlight and the panel
const EDGE = 12; // minimum distance from the screen edge
const PANEL_W = 340;
const FIND_TIMEOUT_MS = 4000; // lazy route chunks can take a moment to load
const PRIMARY_WAIT_MS = 900; // how long a step with a fallback waits for its real element (e.g. a table row)

const isMobile = () => window.innerWidth < 640;

/**
 * The target's visible rectangle, clamped to the screen so very tall sections still get a usable spotlight.
 * `limits` (phones) keep the spotlight clear of the panel docked to the top or bottom, so the panel never covers it.
 */
function measure(el, limits = {}) {
  const r = el.getBoundingClientRect();
  const minTop = limits.top ?? EDGE + PAD;
  const maxBottom = limits.bottom ?? window.innerHeight - EDGE - PAD;
  const top = Math.max(r.top, minTop);
  const bottom = Math.min(r.bottom, maxBottom);
  const left = Math.max(r.left, EDGE + PAD);
  const right = Math.min(r.right, window.innerWidth - EDGE - PAD);
  if (bottom <= top || right <= left) return null;
  return { top: top - PAD, left: left - PAD, width: right - left + PAD * 2, height: bottom - top + PAD * 2 };
}

/** First element matching the selector that is actually showing (some are hidden on small screens). */
function findVisible(selector) {
  if (!selector) return null;
  return (
    [...document.querySelectorAll(selector)].find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }) || null
  );
}

/** Where the panel goes relative to the spotlight: below, above, right, left, else the free corner. */
function placePanel(rect, w, h) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x) => Math.min(Math.max(EDGE, x), vw - w - EDGE);
  const clampY = (y) => Math.min(Math.max(EDGE, y), vh - h - EDGE);
  const options = [
    { top: rect.top + rect.height + GAP, left: clampX(rect.left) }, // below
    { top: rect.top - GAP - h, left: clampX(rect.left) }, // above
    { top: clampY(rect.top), left: rect.left + rect.width + GAP }, // right
    { top: clampY(rect.top), left: rect.left - GAP - w }, // left
  ];
  const fits = (o) => o.top >= EDGE && o.left >= EDGE && o.top + h <= vh - EDGE && o.left + w <= vw - EDGE;
  const overlap = (o) => {
    const x = Math.max(0, Math.min(o.left + w, rect.left + rect.width) - Math.max(o.left, rect.left));
    const y = Math.max(0, Math.min(o.top + h, rect.top + rect.height) - Math.max(o.top, rect.top));
    return x * y;
  };
  const clear = options.find((o) => fits(o) && overlap(o) === 0);
  if (clear) return { ...clear, clear: true };
  // Nothing fits cleanly (a very tall target): use the corner that overlaps the spotlight least.
  const corners = [
    { top: vh - h - EDGE, left: vw - w - EDGE },
    { top: vh - h - EDGE, left: EDGE },
    { top: EDGE, left: vw - w - EDGE },
    { top: EDGE, left: EDGE },
  ];
  return { ...corners.reduce((best, c) => (overlap(c) < overlap(best) ? c : best)), clear: false };
}

const total = TOUR_STEPS.length;
const MOBILE_TOP = 72; // the docked panel's top offset on phones (below the top bar)
const START_DELAY_MS = 100; // lets the dashboard paint before the overlay appears

const readSavedStep = () => {
  const n = Number(sessionStorage.getItem(TOUR_STEP_KEY));
  return Number.isInteger(n) && n >= 0 && n < total ? n : 0;
};

/**
 * First-login tour of the dashboard. Mounted once in the dashboard layout. After the account is confirmed with the
 * server, it opens by itself only for an account whose `tour_completed` is false (a new sign-up); finishing or skipping
 * it saves `tour_completed` on the server, so it is never shown again, on any device. There is no manual launcher.
 * Index 0..total-1 are the steps and `total` is the completion message.
 */
export default function PlatformTour() {
  const navigate = useNavigate();
  const location = useLocation();
  const [index, setIndex] = useState(null); // null = closed
  const [rect, setRect] = useState(null);
  const [panelPos, setPanelPos] = useState(null);
  const [shown, setShown] = useState(false);
  const targetRef = useRef(null);
  const dockRef = useRef('bottom'); // which edge the panel sits on, on phones
  const panelHRef = useRef(240);
  const shrinkRef = useRef(false); // desktop: a very tall target is trimmed so the panel can sit below it
  const [usedFallback, setUsedFallback] = useState(false);

  // On phones the panel is docked to the bottom (or top) edge; the spotlight is kept clear of it.
  const currentLimits = useCallback(() => {
    if (!isMobile()) return shrinkRef.current ? { bottom: window.innerHeight - panelHRef.current - GAP - EDGE } : {};
    return dockRef.current === 'top'
      ? { top: MOBILE_TOP + panelHRef.current + GAP }
      : { bottom: window.innerHeight - panelHRef.current - GAP - EDGE };
  }, []);
  const checkedRef = useRef(false);
  const panelRef = useRef(null);
  const nextRef = useRef(null);

  const open = index !== null;
  const completed = open && index === total;
  const step = open && !completed ? TOUR_STEPS[index] : null;
  const last = open && index === total - 1;
  const userRef = useRef(null);

  // Saved once per account, the first time the tour is finished or skipped.
  const markDone = useCallback(() => {
    const id = userRef.current;
    try {
      sessionStorage.removeItem(TOUR_STEP_KEY);
      if (id) localStorage.setItem(tourDoneKey(id), '1'); // fallback if the save below fails
    } catch {
      /* storage unavailable: the server flag is the source of truth */
    }
    completeTour().catch(() => {});
  }, []);

  const close = useCallback(
    (save) => {
      if (save) markDone();
      setIndex(null);
      setRect(null);
      targetRef.current = null;
      // The tour always ends on the dashboard, where it began.
      if (window.location.pathname !== '/dashboard') navigate('/dashboard');
    },
    [markDone, navigate],
  );

  const finish = useCallback(() => {
    markDone();
    setIndex(total);
  }, [markDone]);

  // Decide once, from the server's copy of the account, whether this is a first login. Stale browser data is never trusted.
  useEffect(() => {
    if (checkedRef.current) return undefined;
    checkedRef.current = true;
    let live = true;
    let timer;
    fetchMe()
      .then((u) => {
        if (!live) return;
        setAuthSession({ user: u });
        userRef.current = u.id;
        const doneHere = localStorage.getItem(tourDoneKey(u.id)) === '1';
        if (u.tour_completed === false && !doneHere) {
          timer = window.setTimeout(() => live && setIndex(readSavedStep()), START_DELAY_MS);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
      window.clearTimeout(timer);
      checkedRef.current = false; // React StrictMode re-runs effects: allow the second run to check again
    };
  }, []);

  // Fetch the tour's pages as soon as it opens, so moving to the next one does not wait for a download.
  useEffect(() => {
    if (!open) return;
    [
      () => import('../../pages/Candidates'),
      () => import('../../pages/Jobs'),
      () => import('../../pages/CreateJob'),
      () => import('../../pages/ResumeScreening'),
      () => import('../../pages/AutomationSolutions'),
      () => import('../../pages/HiringActivity'),
      () => import('../../pages/Settings'),
    ].forEach((load) => load().catch(() => {}));
  }, [open]);

  // Remember the step so a refresh resumes where the user was instead of restarting or breaking the overlay.
  useEffect(() => {
    if (index !== null && index < total) sessionStorage.setItem(TOUR_STEP_KEY, String(index));
  }, [index]);

  // Go to the step's page, wait for its target to render, then scroll it into view. Within the same page the old spotlight
  // stays until the new target is found, so it glides from one element to the next.
  useEffect(() => {
    if (!open) return undefined;
    shrinkRef.current = false;
    if (completed) {
      targetRef.current = null;
      setRect(null);
      setShown(true); // the completion message has no target
      return undefined;
    }
    if (location.pathname !== step.route) {
      setShown(false);
      setRect(null);
      targetRef.current = null;
      navigate(step.route);
      return undefined;
    }
    let cancelled = false;
    let timer;
    const settleTimers = [];
    const startedAt = Date.now();
    // With a fallback, give the real element a short time (data may still be loading), then switch to the fallback.
    const primaryWait = step.fallbackTarget ? PRIMARY_WAIT_MS : FIND_TIMEOUT_MS;
    const reveal = (el, fallback) => {
      targetRef.current = el;
      setUsedFallback(fallback);
      const tall = el.getBoundingClientRect().height > window.innerHeight * 0.6;
      const phone = isMobile();
      const prevMargin = el.style.scrollMarginTop;
      if (phone) el.style.scrollMarginTop = '84px'; // sits under the top bar, clear of the bottom-docked panel
      // A target inside a sideways-scrolling area (a wide table on a small screen) is brought across first, instantly.
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (p.scrollWidth > p.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(p).overflowX)) {
          const pr = p.getBoundingClientRect();
          const er = el.getBoundingClientRect();
          if (er.right > pr.right || er.left < pr.left) p.scrollLeft += er.left - pr.left - (pr.width - er.width) / 2;
        }
      }
      el.scrollIntoView({ block: phone || tall ? 'start' : 'center', inline: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el.style.scrollMarginTop = prevMargin;
      setRect(measure(el, currentLimits()));
      setShown(true);
      // The page can still shift while data arrives, so measure again (timers keep running when animation frames are paused).
      [60, 200, 600, 1300].forEach((ms) => {
        const t = window.setTimeout(() => {
          if (!cancelled && targetRef.current === el) setRect(measure(el, currentLimits()));
        }, ms);
        settleTimers.push(t);
      });
    };
    const look = () => {
      if (cancelled) return;
      const elapsed = Date.now() - startedAt;
      const primary = findVisible(step.target);
      if (primary) return reveal(primary, false);
      if (elapsed >= primaryWait) {
        const fb = findVisible(step.fallbackTarget);
        if (fb) return reveal(fb, true);
      }
      if (elapsed < FIND_TIMEOUT_MS) {
        timer = window.setTimeout(look, 40);
      } else {
        targetRef.current = null;
        setRect(null);
        setUsedFallback(Boolean(step.fallbackBody)); // no element at all: explain without a spotlight
        setShown(true);
      }
    };
    look();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      settleTimers.forEach((t) => window.clearTimeout(t));
    };
  }, [open, index, location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the spotlight on the element while the page scrolls, resizes or re-renders.
  useEffect(() => {
    if (!open) return undefined;
    let raf = 0;
    const refresh = () => {
      const el = targetRef.current;
      if (!el || !el.isConnected) return;
      const next = measure(el, currentLimits());
      setRect((prev) =>
        prev && next && prev.top === next.top && prev.left === next.left && prev.width === next.width && prev.height === next.height
          ? prev
          : next,
      );
    };
    const tick = () => {
      refresh();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('scroll', refresh, { capture: true, passive: true });
    window.addEventListener('resize', refresh);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', refresh, { capture: true });
      window.removeEventListener('resize', refresh);
    };
  }, [open, currentLimits]);

  // Place the panel next to the spotlight without covering it (phones: docked to the bottom, or the top when the
  // element is in the lower half of the screen).
  useLayoutEffect(() => {
    if (!open) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(PANEL_W, vw - EDGE * 2);
    const h = panelRef.current?.offsetHeight || 220;
    panelHRef.current = h;
    if (vw < 640) {
      const raw = targetRef.current?.getBoundingClientRect();
      dockRef.current = raw && raw.top > vh * 0.55 ? 'top' : 'bottom'; // a section starting low on the screen gets the top dock
      setPanelPos({ mobile: true, dock: dockRef.current, width: vw - EDGE * 2 });
      return;
    }
    if (!rect) {
      setPanelPos({ top: Math.max(EDGE, (vh - h) / 2), left: Math.max(EDGE, (vw - w) / 2), width: w });
      return;
    }
    const placed = placePanel(rect, w, h);
    if (!placed.clear && !shrinkRef.current && targetRef.current) {
      // No room beside a very tall target: spotlight only its top part and put the panel below it.
      shrinkRef.current = true;
      const trimmed = measure(targetRef.current, currentLimits());
      if (trimmed) {
        setRect(trimmed);
        return;
      }
    }
    setPanelPos({ top: placed.top, left: placed.left, width: w });
  }, [open, rect, index, usedFallback, currentLimits]);

  // Focus the primary button on each step; keep Tab inside the panel; arrows move, Escape leaves.
  useEffect(() => {
    if (open && shown) nextRef.current?.focus();
  }, [open, index, shown]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true); // leaving early counts as skipping
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (completed) close(false);
        else if (last) finish();
        else setIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll('button:not([disabled])');
        if (!focusable.length) return;
        const first = focusable[0];
        const lastEl = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          first.focus();
        } else if (!panelRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, last, completed, close, finish]);

  if (!open) return null;

  const btn =
    'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-ui font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:opacity-40 disabled:pointer-events-none';
  const motion = 'transition-all duration-150 ease-out motion-reduce:transition-none';

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      {/* Catches clicks so the page behind cannot be used mid-tour; the dim comes from the spotlight's shadow. */}
      <div className="absolute inset-0" aria-hidden="true" />
      {rect ? (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-2xl ring-2 ring-indigo-400 ${motion}`}
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, boxShadow: '0 0 0 9999px rgba(23,15,58,0.5)' }}
        />
      ) : (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#170F3A]/50" />
      )}

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className={`absolute rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_18px_50px_-12px_rgba(23,15,58,0.45)] transition-[top,left,opacity] duration-150 ease-out motion-reduce:transition-none ${shown && panelPos ? 'opacity-100' : 'opacity-0'} ${
          panelPos?.mobile ? `left-3 right-3 ${panelPos.dock === 'top' ? 'top-[72px]' : 'bottom-3'}` : ''
        }`}
        style={panelPos && !panelPos.mobile ? { top: panelPos.top, left: panelPos.left, width: panelPos.width } : undefined}
      >
        {completed ? (
          <div className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <PartyPopper className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <h2 id="tour-title" className="mt-3 dialog-title">
              You&rsquo;re all set!
            </h2>
            <p id="tour-body" className="mt-1.5 text-ui text-slate-600">
              That&rsquo;s the HireScop tour. Create your first job, upload resumes, and let AI shortlist your candidates.
            </p>
            <button
              ref={nextRef}
              type="button"
              onClick={() => close(false)}
              className={`${btn} mt-4 w-full bg-indigo-600 text-white hover:bg-indigo-700`}
            >
              Go to Dashboard <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow text-indigo-600!" aria-live="polite">
                STEP {index + 1} OF {total} · {step.section.toUpperCase()}
              </p>
              <button
                type="button"
                onClick={() => close(true)}
                aria-label="Close tour"
                className="tap-target -mr-1 -mt-1 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2 id="tour-title" className="mt-1.5 dialog-title">
              {step.title}
            </h2>
            <p id="tour-body" className="mt-1.5 text-ui text-slate-600">
              {usedFallback && step.fallbackBody ? step.fallbackBody : step.body}
            </p>

            <div className="mt-3.5 h-1 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1} aria-label="Tour progress">
              <div className={`h-full rounded-full bg-indigo-600 ${motion}`} style={{ width: `${((index + 1) / total) * 100}%` }} />
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <button type="button" onClick={() => close(true)} className={`${btn} !px-1 text-slate-500 hover:text-slate-800`}>
                Skip Tour
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  disabled={index === 0}
                  className={`${btn} border border-slate-200 bg-white text-slate-800 hover:bg-slate-50`}
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </button>
                <button
                  ref={nextRef}
                  type="button"
                  onClick={() => (last ? finish() : setIndex((i) => i + 1))}
                  className={`${btn} bg-indigo-600 text-white hover:bg-indigo-700`}
                >
                  {last ? (
                    <>
                      Finish Tour <Check className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Next <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
