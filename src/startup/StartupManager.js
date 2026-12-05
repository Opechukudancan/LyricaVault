// Centralized Startup Manager.
//
// Owns "what has to happen before the Library screen can be trusted to
// render correctly" — restoring preferences, opening the database, warming
// caches, checking health — and nothing about presentation. SplashScreen
// stays purely visual; App.js just asks "are we ready yet?" and this file
// is the only place that answer comes from.
//
// Design:
//   - Tasks run in parallel wherever they have no dependency on each
//     other (see PHASES below).
//   - Every task is wrapped with a timeout and a try/catch — one slow or
//     failing task can never hang or abort the rest of startup.
//   - Network detection is intentionally excluded from the awaited
//     phases; it's kicked off alongside everything else but startup does
//     not wait on it (per "detect network availability without blocking
//     startup").
//   - "Deferred" tasks are not run here at all — call runDeferredTasks()
//     separately, after the Library screen has actually mounted.

import * as tasks from "./tasks";
import * as networkService from "../services/networkService";
import * as searchService from "../services/searchService";
import { logStartupError } from "./errorLogger";

const TASK_TIMEOUT_MS = 6000;

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`${label} timed out after ${ms}ms`)),
        ms,
      ),
    ),
  ]);
}

// Runs a named set of tasks in parallel. Never rejects — every entry in
// the result is either { status: 'ok', value } or { status: 'error', error }.
async function runParallel(taskMap) {
  const entries = Object.entries(taskMap);
  const settled = await Promise.allSettled(
    entries.map(([label, fn]) =>
      withTimeout(Promise.resolve().then(fn), TASK_TIMEOUT_MS, label),
    ),
  );

  const results = {};
  settled.forEach((outcome, i) => {
    const [label] = entries[i];
    results[label] =
      outcome.status === "fulfilled"
        ? { status: "ok", value: outcome.value }
        : {
            status: "error",
            error: outcome.reason?.message || String(outcome.reason),
          };
  });
  return results;
}

// Phase 1: nothing here depends on anything else — all run at once.
const PHASE_1 = {
  preferences: tasks.restorePreferencesTask,
  database: tasks.initDatabaseTask,
  personalDatabase: tasks.initPersonalDatabaseTask,
  supabase: tasks.initSupabaseTask,
  fileService: tasks.initFileServiceTask,
  pdfService: tasks.initPdfServiceTask,
  navigation: tasks.initNavigationTask,
  firstLaunch: tasks.detectFirstLaunchTask,
};

// Phase 2: each of these wants the database (and, for search, the file
// service) up first. Every task in this phase re-opens the DB connection
// defensively itself, so phase separation here is about intent/ordering
// clarity rather than strict correctness.
const PHASE_2 = {
  cachedSongbooks: tasks.verifyCachedSongbooksTask,
  searchService: tasks.prepareSearchServiceTask,
  healthChecks: tasks.healthChecksTask,
};

// Most task failures are recoverable — the app just loses one nicety
// (search warms up empty, cached-songbook count is unknown, whatever)
// and keeps going, exactly as before. Only a task listed here failing
// is severe enough to justify the Startup Error screen taking over
// instead of the Library: without a database connection, essentially
// nothing the app does actually works. Both `database` (the downloaded-
// songbook cache) and `personalDatabase` (the user's own songs/albums)
// are equally severe in that sense, even though they're two entirely
// separate SQLite files with two different recovery stories — see
// errorCatalog.js for how those stories differ.
const CRITICAL_TASKS = new Set(["database", "personalDatabase"]);

export async function initialize({ onPhaseComplete } = {}) {
  const startedAt = Date.now();

  // Network check: fire-and-forget, not part of either awaited phase.
  tasks.detectNetworkTask();

  const phase1 = await runParallel(PHASE_1);
  onPhaseComplete?.("phase1", phase1);

  const phase2 = await runParallel(PHASE_2);
  onPhaseComplete?.("phase2", phase2);

  const results = { ...phase1, ...phase2 };
  const failures = Object.entries(results)
    .filter(([, r]) => r.status === "error")
    .map(([label, r]) => ({ task: label, error: r.error }));

  // Singular, not a list — this is "is startup broken enough to block
  // the Library", which is a yes/no question, not a log. The Navigation
  // Priority resolver (see navigationPriority.js) only ever looks at
  // this one field, never at the full failures list.
  const criticalFailure =
    failures.find((f) => CRITICAL_TASKS.has(f.task)) || null;

  // Every failure — critical or not — gets logged here, at the one place
  // that actually knows which category it falls into. Non-critical
  // failures are logged and otherwise ignored entirely, exactly as
  // before; nothing about them reaches the user.
  for (const failure of failures) {
    logStartupError(failure.task, new Error(failure.error), {
      critical: CRITICAL_TASKS.has(failure.task),
    });
  }

  return {
    results,
    failures,
    criticalFailure,
    durationMs: Date.now() - startedAt,
    network: networkService.getLastKnownStatus(),
  };
}

// Runs the app-version update check. Deliberately its own top-level
// export, not folded into initialize()'s phases — this must be free to
// resolve whenever it resolves (seconds after Library is already showing,
// if that's how long the network takes) without ever being awaited by
// anything that gates the splash screen.
export async function checkAppUpdate() {
  try {
    return await tasks.checkAppUpdateTask();
  } catch (err) {
    return { checked: false, reason: "error", error: err.message };
  }
}

// Non-essential work that can happen after the Library screen is already
// on screen and interactive. Safe to call more than once — each step is
// itself idempotent — though callers should normally only trigger it once
// per app session.
export async function runDeferredTasks({
  librarySongs = [],
  albumSongs = [],
} = {}) {
  // Merge personal-library + album songs into the search index now that
  // they've loaded (startup only seeded it with the cached songbook
  // catalogue).
  searchService.addToIndex([...librarySongs, ...albumSongs]);

  // Re-check connectivity — the startup probe may have fired before the
  // radio was fully up; this gives the network banner (if any) a second,
  // more reliable reading shortly after launch.
  networkService.checkConnectivityInBackground();

  return { indexedTotal: searchService.size() };
}
