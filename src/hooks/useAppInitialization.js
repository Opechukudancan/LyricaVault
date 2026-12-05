import { useEffect, useState } from "react";

// Splash stays up at least this long, so the branding animation always
// gets to finish naturally even if init is instant. Matches
// SplashScreen.js's own 7-step choreography (0-1900ms) exactly — see the
// timeline comment at the top of that file. Keeping these two numbers in
// sync is deliberate: this is what stops the handoff to Library (owned by
// SplashTransition.js) from cutting the animation off early.
const MIN_SPLASH_DURATION_MS = 4000;

// Splash-timing logic only. Combines a minimum elapsed-time timer with
// whatever readiness signal the caller passes in — typically the Startup
// Manager's completion flag, combined with any other data sources that
// must be loaded before the Library is trusted to render (see App.js).
// This hook knows nothing about *what* gets initialized or *how* —
// StartupManager.js owns that. It also knows nothing about animation or
// presentation — SplashScreen.js owns that.
export function useAppInitialization(isAppReady) {
  const [minDurationElapsed, setMinDurationElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setMinDurationElapsed(true),
      MIN_SPLASH_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, []);

  const showSplash = !isAppReady || !minDurationElapsed;

  return { showSplash };
}
