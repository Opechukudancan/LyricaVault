import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import * as StartupManager from "./startup/StartupManager";
import { setOnboardingCompleted } from "./utils/onboarding";
import { resetDatabase } from "./database";
import { resetPersonalDatabase } from "./personalDatabase";

const StartupContext = createContext(null);

// Runs the Startup Manager exactly once per app session and exposes what
// it found. Mounted at the very top of the tree (see App.js) so both
// SplashScreen's gating logic and, later, any screen that wants first-
// launch/network/health info can read from the same place.
export function StartupProvider({ children }) {
  const [status, setStatus] = useState("pending"); // 'pending' | 'ready'
  const [results, setResults] = useState(null);
  const [failures, setFailures] = useState([]);
  const [criticalFailure, setCriticalFailure] = useState(null);
  const [network, setNetwork] = useState(null);
  const [appUpdate, setAppUpdate] = useState(null);
  const [optionalUpdateDismissed, setOptionalUpdateDismissed] = useState(false);
  // null = not yet known (still loading); true/false once startup resolves.
  // Kept as its own bit of state (not derived from `results` on every
  // render) so completeOnboarding() below can update it instantly,
  // without waiting for — or re-running — the startup sequence.
  const [onboardingDone, setOnboardingDone] = useState(null);
  const [criticalErrorBypassed, setCriticalErrorBypassed] = useState(false);
  const deferredRanRef = useRef(false);
  const activeRef = useRef(true);

  const runStartupSequence = useCallback(() => {
    StartupManager.initialize()
      .then((outcome) => {
        if (!activeRef.current) return;
        setResults(outcome.results);
        setFailures(outcome.failures);
        setCriticalFailure(outcome.criticalFailure);
        setNetwork(outcome.network);
        setOnboardingDone(
          outcome.results?.preferences?.value?.onboardingCompleted ?? false,
        );
        setStatus("ready");
        if (outcome.failures.length) {
          console.log("Startup completed with failures:", outcome.failures);
        }
      })
      .catch((err) => {
        if (!activeRef.current) return;
        // Even a totally unexpected failure shouldn't trap the user on
        // the splash screen forever. Treat it the same as a critical
        // task failure — the Startup Error screen already knows how to
        // show this and offer a retry — rather than silently letting the
        // app fall through to Library in a half-initialized state.
        console.log("Startup failed unexpectedly:", err);
        setCriticalFailure({ task: "startup", error: err.message });
        setOnboardingDone((prev) => prev ?? true);
        setStatus("ready");
      });

    // App update check: entirely separate from the promise above. It
    // never gates `status`, so however long it takes — including "never,
    // because the device is offline" — the splash screen and Library are
    // completely unaffected.
    StartupManager.checkAppUpdate()
      .then((outcome) => {
        if (!activeRef.current) return;
        if (outcome?.checked && outcome.update) {
          setAppUpdate(outcome.update);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    activeRef.current = true;
    runStartupSequence();
    return () => {
      activeRef.current = false;
    };
  }, [runStartupSequence]);

  const runDeferredTasks = useCallback((payload) => {
    if (deferredRanRef.current) return;
    deferredRanRef.current = true;
    StartupManager.runDeferredTasks(payload).catch(() => {});
  }, []);

  const dismissOptionalUpdate = useCallback(() => {
    setOptionalUpdateDismissed(true);
  }, []);

  const completeOnboarding = useCallback(() => {
    // Optimistic — flips immediately so the transition to Library feels
    // instant, then persists in the background.
    setOnboardingDone(true);
    setOnboardingCompleted(true).catch(() => {});
  }, []);

  // Startup Error screen's "Try Again" — re-runs the entire sequence
  // from scratch rather than retrying just the failed task, since a
  // failure severe enough to reach CRITICAL_TASKS usually means the
  // device/storage state that produced it may have changed by the time
  // the user taps retry (e.g. low storage freed up, a transient lock
  // released).
  const retryStartup = useCallback(() => {
    deferredRanRef.current = false;
    setCriticalErrorBypassed(false);
    setStatus("pending");
    setCriticalFailure(null);
    setFailures([]);
    runStartupSequence();
  }, [runStartupSequence]);

  // "Restore Local Database" — wipes and recreates whichever SQLite file
  // actually failed (see resetDatabase()/resetPersonalDatabase() for
  // exactly what each does and doesn't touch), then re-runs the full
  // startup sequence to confirm it actually fixed things. Only ever
  // offered by the error screen when errorCatalog.js says
  // canRestoreDatabase for this specific failure.
  const restoreDatabase = useCallback(async () => {
    try {
      if (criticalFailure?.task === "personalDatabase") {
        await resetPersonalDatabase();
      } else {
        // Default to the songbook-cache reset for "database" and for
        // anything unrecognized — matches prior behavior exactly.
        await resetDatabase();
      }
    } catch (err) {
      // If even the reset fails, fall through to retryStartup() anyway
      // — it'll surface whatever's still wrong through the normal
      // critical-failure path rather than leaving the user stuck on a
      // dead button.
      console.log("Database reset failed:", err.message);
    }
    retryStartup();
  }, [criticalFailure, retryStartup]);

  // "Continue Offline" — only ever offered when errorCatalog.js says
  // it's actually safe for this specific failure (see
  // safeToContinueOffline). Doesn't clear the failure — it's still true
  // that something's broken, and still logged — it just stops blocking
  // navigation to the Library.
  const continueOffline = useCallback(() => {
    setCriticalErrorBypassed(true);
  }, []);

  const value = {
    isReady: status === "ready",
    results,
    failures,
    criticalFailure: criticalErrorBypassed ? null : criticalFailure,
    retryStartup,
    restoreDatabase,
    continueOffline,
    network,
    firstLaunch: results?.firstLaunch?.value?.isFirstLaunch ?? false,
    preferences: results?.preferences?.value ?? null,
    readingSession: results?.preferences?.value?.readingSession ?? null,
    restoreSessionEnabled:
      results?.preferences?.value?.restoreSessionEnabled ?? true,
    cachedSongbooks: results?.cachedSongbooks?.value ?? null,
    healthChecks: results?.healthChecks?.value ?? null,
    runDeferredTasks,
    appUpdate,
    showOptionalUpdateDialog:
      appUpdate?.type === "optional" && !optionalUpdateDismissed,
    dismissOptionalUpdate,
    // Only true once startup has actually resolved AND we know for sure
    // onboarding hasn't been completed — never shows on a guess.
    showOnboarding: status === "ready" && onboardingDone === false,
    completeOnboarding,
  };

  return (
    <StartupContext.Provider value={value}>{children}</StartupContext.Provider>
  );
}

export function useStartup() {
  const ctx = useContext(StartupContext);
  if (!ctx) {
    // Safe fallback for anything ever rendered outside the provider —
    // behaves as "already ready" so it can't accidentally block on a
    // context that isn't there.
    return {
      isReady: true,
      results: null,
      failures: [],
      criticalFailure: null,
      retryStartup: () => {},
      restoreDatabase: () => {},
      continueOffline: () => {},
      network: null,
      firstLaunch: false,
      preferences: null,
      readingSession: null,
      restoreSessionEnabled: true,
      cachedSongbooks: null,
      healthChecks: null,
      runDeferredTasks: () => {},
      appUpdate: null,
      showOptionalUpdateDialog: false,
      dismissOptionalUpdate: () => {},
      showOnboarding: false,
      completeOnboarding: () => {},
    };
  }
  return ctx;
}
