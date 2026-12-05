// Centralized startup error logging.
//
// Every startup task failure — critical or not — flows through
// logStartupError() at the point it's detected (see StartupManager.js),
// so there's exactly one place in the codebase that knows how to record
// a startup failure. Today that just means a structured console log;
// swapping in a real crash-reporting SDK later (Sentry, Crashlytics,
// Bugsnag, whatever) means writing one reporter function and calling
// registerErrorReporter() once during app setup — no call site anywhere
// else in the startup code needs to change.
//
// Deliberately kept separate from errorCatalog.js: this file is for
// developers (full technical detail, every failure, critical or not);
// errorCatalog.js is for the person using the app (friendly text, only
// ever critical failures, nothing raw).

const reporters = [];

export function registerErrorReporter(reporterFn) {
  if (typeof reporterFn === "function") reporters.push(reporterFn);
}

export function logStartupError(taskName, error, { critical = false } = {}) {
  const entry = {
    task: taskName,
    message: error?.message || String(error),
    critical,
    timestamp: new Date().toISOString(),
  };

  const level = critical ? "error" : "warn";
  // eslint-disable-next-line no-console
  console[level](
    `[Startup${critical ? ":CRITICAL" : ""}] ${taskName} failed — ${entry.message}`,
  );

  for (const reporter of reporters) {
    try {
      reporter(entry);
    } catch {
      // A broken reporter must never take down startup logging itself.
    }
  }

  return entry;
}
