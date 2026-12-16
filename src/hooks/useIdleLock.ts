import { useEffect, useRef, useState } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { lockScreen } from "../store/slices/authSlice";

export const IDLE_TIMEOUT_OPTIONS = [2, 5, 10] as const;
export type IdleTimeoutMinutes = (typeof IDLE_TIMEOUT_OPTIONS)[number];

/** Default idle timeout before the billing station locks. */
export const DEFAULT_IDLE_TIMEOUT_MINUTES: IdleTimeoutMinutes = 5;
export const IDLE_TIMEOUT_MS = DEFAULT_IDLE_TIMEOUT_MINUTES * 60 * 1000;

const TIMEOUT_KEY = "billing_idle_timeout_min";
const TIMEOUT_CHANGED_EVENT = "billing-idle-timeout-changed";

function isIdleTimeoutMinutes(value: number): value is IdleTimeoutMinutes {
  return (IDLE_TIMEOUT_OPTIONS as readonly number[]).includes(value);
}

export function getIdleTimeoutMinutes(): IdleTimeoutMinutes {
  const raw = Number(localStorage.getItem(TIMEOUT_KEY));
  return isIdleTimeoutMinutes(raw) ? raw : DEFAULT_IDLE_TIMEOUT_MINUTES;
}

export function setIdleTimeoutMinutes(minutes: IdleTimeoutMinutes) {
  localStorage.setItem(TIMEOUT_KEY, String(minutes));
  window.dispatchEvent(new Event(TIMEOUT_CHANGED_EVENT));
}

export function useIdleTimeoutPreference() {
  const [minutes, setMinutes] = useState<IdleTimeoutMinutes>(getIdleTimeoutMinutes);

  useEffect(() => {
    const sync = () => setMinutes(getIdleTimeoutMinutes());
    window.addEventListener(TIMEOUT_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(TIMEOUT_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setIdleTimeout = (next: IdleTimeoutMinutes) => {
    setIdleTimeoutMinutes(next);
    setMinutes(next);
  };

  return { minutes, setIdleTimeout, timeoutMs: minutes * 60 * 1000 };
}

const ACTIVITY_KEY = "billing_last_activity";
const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  "mousemove",
  "mousedown",
  "keydown",
  "touchstart",
  "scroll",
  "wheel",
];

/**
 * Locks the billing station after `timeoutMs` of user inactivity.
 *
 * - Only runs while there is an active session with a passcode available.
 * - Persists the last-activity timestamp so a reload cannot bypass the lock:
 *   if the app is reopened after the timeout has already elapsed, it locks
 *   immediately.
 */
export function useIdleLock(timeoutMs: number = IDLE_TIMEOUT_MS) {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const locked = useAppSelector((s) => s.auth.locked);
  const hasPasscode = useAppSelector((s) => s.auth.user?.has_passcode);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only the very first run (page load) should honour a persisted idle window.
  // After an in-app unlock we must start a fresh countdown, otherwise the stale
  // "last activity" timestamp (from before the lock) would re-lock instantly.
  const bootRef = useRef(true);

  const active = !!token && !!hasPasscode;

  useEffect(() => {
    if (!active) return;

    const clearTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const doLock = () => {
      clearTimer();
      dispatch(lockScreen());
    };

    const armTimer = (delay: number) => {
      clearTimer();
      timerRef.current = setTimeout(doLock, Math.max(delay, 0));
    };

    const registerActivity = () => {
      if (locked) return;
      localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
      armTimer(timeoutMs);
    };

    // Throttle high-frequency events so we don't reset the timer on every pixel.
    let throttled = false;
    const onActivity = () => {
      if (throttled) return;
      throttled = true;
      registerActivity();
      setTimeout(() => {
        throttled = false;
      }, 1000);
    };

    if (locked) {
      clearTimer();
    } else if (bootRef.current) {
      // First run after a page load: resume the countdown from the last
      // recorded activity so a reload during idle time still locks on schedule.
      const last = Number(localStorage.getItem(ACTIVITY_KEY)) || Date.now();
      const elapsed = Date.now() - last;
      if (elapsed >= timeoutMs) {
        doLock();
      } else {
        localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
        armTimer(timeoutMs - elapsed);
      }
    } else {
      // In-app unlock (or session became active): start a fresh countdown.
      localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
      armTimer(timeoutMs);
    }

    bootRef.current = false;

    ACTIVITY_EVENTS.forEach((evt) =>
      window.addEventListener(evt, onActivity, { passive: true }),
    );

    return () => {
      clearTimer();
      ACTIVITY_EVENTS.forEach((evt) =>
        window.removeEventListener(evt, onActivity),
      );
    };
  }, [active, locked, timeoutMs, dispatch]);
}
