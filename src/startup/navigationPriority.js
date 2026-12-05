// The Startup Manager's navigation decision — kept as one small, pure,
// dependency-free function rather than scattered across render logic, so
// there's exactly one place that encodes "what comes after Splash" and
// it's trivially testable on its own.
//
// Priority (first match wins):
//   1. Critical Startup Error
//   2. Welcome Experience (first launch)
//   3. Restore Previous Session
//   4. Home
//
// Deliberately does NOT consider the mandatory app-update gate (Phase
// 1.3) or the optional-update dialog — those are evaluated independently
// of the splash→destination handoff, since the version check runs in the
// background and may not resolve until after this decision (and the
// screen it produced) is already showing. See the comment above the
// mandatory-update check in App.js for why that stays a separate,
// always-on-top concern rather than a fifth priority tier here.
export function resolveStartupDestination({
  criticalFailure,
  showOnboarding,
  hasRestorableSession,
}) {
  if (criticalFailure) return "error";
  if (showOnboarding) return "onboarding";
  if (hasRestorableSession) return "restore-session";
  return "home";
}
