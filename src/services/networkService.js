// Lightweight connectivity probe.
//
// LyricaVault has no NetInfo-style native dependency installed, so this
// checks reachability with a cheap network request against a well-known,
// low-latency endpoint instead. Every public method here resolves quickly
// (hard timeout) and never throws — callers can fire it during startup
// without it ever being the thing that blocks the splash screen.

const PROBE_URL = "https://clients3.google.com/generate_204";
const PROBE_TIMEOUT_MS = 4000;

// Optimistic by default: assume online until we know otherwise, so nothing
// downstream (Browse, Store) shows a false "offline" state before the
// first real probe has had a chance to complete.
let lastStatus = { online: true, checkedAt: null, source: "assumed" };

const listeners = new Set();

function notify() {
  for (const fn of listeners) {
    try {
      fn(lastStatus);
    } catch {
      // A bad listener should never break the network service.
    }
  }
}

// Awaitable — use this when something genuinely needs to know the result
// (e.g. a manual "retry" button), not during startup.
export async function checkConnectivity() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const res = await fetch(PROBE_URL, {
      method: "GET",
      signal: controller.signal,
    });
    lastStatus = {
      online: res.status >= 200 && res.status < 400,
      checkedAt: new Date().toISOString(),
      source: "probe",
    };
  } catch {
    lastStatus = {
      online: false,
      checkedAt: new Date().toISOString(),
      source: "probe",
    };
  } finally {
    clearTimeout(timeout);
  }

  notify();
  return lastStatus;
}

// Fire-and-forget — this is what startup should call. It kicks the probe
// off and returns immediately; interested parties find out the result via
// subscribe() or by reading getLastKnownStatus() later.
export function checkConnectivityInBackground() {
  checkConnectivity().catch(() => {});
}

export function getLastKnownStatus() {
  return lastStatus;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
