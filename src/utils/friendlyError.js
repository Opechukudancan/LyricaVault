// Translates raw JS/network exception text into short, plain-language
// messages that are safe to show directly to the user — never a raw
// stack trace, a hostname, a Java/Kotlin exception class name, or
// similar internals.
//
// Pattern-matches on the *shape* of common failure messages (DNS/host
// resolution, generic network failure, timeout) rather than trying to
// enumerate every possible platform-specific wording — that list is
// effectively unbounded (Android's OkHttp, iOS's NSURLError, Metro's
// fetch polyfill, and Supabase's own wrapped errors all phrase the same
// underlying problem differently; e.g. "java.net.UnknownHostException:
// Unable to resolve host ... No address associated with hostname" is
// just "you're offline" wearing a costume).
const PATTERNS = [
  {
    test: /unknownhostexception|no address associated|network request failed|failed to fetch|enotfound|networkerror|internet connection/i,
    message: "You're offline. Connect to the internet and try again.",
  },
  {
    test: /timed?\s?out|etimedout|timeout/i,
    message: "The connection timed out. Check your internet and try again.",
  },
  {
    test: /econnrefused|connection refused|503|service unavailable/i,
    message: "Couldn't reach the server. Please try again in a moment.",
  },
];

export function friendlyErrorMessage(
  err,
  fallback = "Something went wrong. Please try again.",
) {
  const raw = (err?.message || String(err || "")).toLowerCase();
  const match = PATTERNS.find((p) => p.test.test(raw));
  return match ? match.message : fallback;
}
