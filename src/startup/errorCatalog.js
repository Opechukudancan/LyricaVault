// User-facing catalog for critical startup failures.
//
// Deliberately separate from errorLogger.js: this file is about what the
// PERSON sees (friendly title, plain-language explanation, which recovery
// actions make sense) — never a raw exception message. errorLogger.js is
// about what a DEVELOPER sees. Mixing the two is how apps end up showing
// "SharedArrayBuffer is not defined" to someone who just wants to open
// their hymnal.
//
// Keyed by task name (matches the keys StartupManager.js's PHASE_1/
// PHASE_2 task maps use), so adding a new critical-capable task later is
// just adding an entry here — nothing else needs to change.
const CRITICAL_ERROR_INFO = {
  database: {
    title: "Couldn't Access Local Storage",
    message:
      "LyricaVault couldn't open its local database. This usually clears up on its own — if not, resetting local storage below will fix it.",
    // Personal songs/albums live in a completely separate database file
    // (see personalDatabase.js) — none of that depends on this task
    // succeeding, so letting someone in anyway is genuinely safe, not
    // just "probably fine". They'll only lose songbook browsing/
    // downloads until it's fixed.
    safeToContinueOffline: true,
    continueLabel: "Continue Offline",
    canRestoreDatabase: true,
    // Non-destructive to anything the user made — this is purely a
    // cache of content that can be re-downloaded from the Songbook
    // Store afterward.
    restoreWarning:
      "This will erase and rebuild local storage for downloaded songbooks. Your personal library, albums, favourites, and settings are stored separately and won't be affected.",
  },
  personalDatabase: {
    title: "Couldn't Access Your Library",
    message:
      "LyricaVault couldn't open the database that stores your own songs and albums. This usually clears up on its own — if not, restoring below will fix it, though it will start your personal library over.",
    // Unlike the songbook cache, letting someone "continue anyway" here
    // means they genuinely can't see their own songs/albums for this
    // session — still worth offering (Browse, Store, Favourites, and
    // Settings are all completely unaffected), just not a free action.
    safeToContinueOffline: true,
    continueLabel: "Continue Anyway",
    canRestoreDatabase: true,
    // Genuinely destructive, unlike the songbook cache reset above —
    // there's no server to re-download personal content from, so this
    // warning has to say so plainly rather than reassure.
    restoreWarning:
      "This will permanently erase your custom songs and albums stored on this device. This cannot be undone. Songbook downloads, favourites, and settings won't be affected.",
  },
};

// Fallback for a critical task with no specific entry above, and for the
// catch-all "something unexpected happened during initialize() itself"
// case (task name "startup" — see StartupContext.js).
const DEFAULT_ERROR_INFO = {
  title: "Couldn't Start LyricaVault",
  message:
    "Something went wrong while setting up the app. Restarting usually fixes this.",
  safeToContinueOffline: false,
  canRestoreDatabase: false,
};

// Turns a StartupManager criticalFailure ({ task, error }) into
// everything the Startup Error screen needs to render, with the raw
// exception text kept as a separate, clearly-labeled field the screen
// can choose to hide behind a "Technical details" disclosure rather than
// show by default.
export function describeCriticalError(criticalFailure) {
  if (!criticalFailure) return null;

  const info = CRITICAL_ERROR_INFO[criticalFailure.task] || DEFAULT_ERROR_INFO;

  return {
    ...info,
    task: criticalFailure.task,
    technicalDetails: criticalFailure.error || "No further details available.",
  };
}
