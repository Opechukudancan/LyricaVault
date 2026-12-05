const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DEFAULT_TRANSITION_SETTINGS,
  normalizeTransitionSettings,
  shouldApplyTransition,
} = require("./transitionManager");

test("should apply custom transitions to the matching screen", () => {
  assert.equal(
    shouldApplyTransition("library", { libraryEffect: "fade" }),
    true,
  );
  assert.equal(
    shouldApplyTransition("lyrics", { lyricsEffect: "slide" }),
    true,
  );
  assert.equal(
    shouldApplyTransition("lyrics", { lyricsEffect: "default" }),
    false,
  );
});

test("normalizes missing or invalid values to defaults", () => {
  assert.deepEqual(
    normalizeTransitionSettings(null),
    DEFAULT_TRANSITION_SETTINGS,
  );
  assert.deepEqual(normalizeTransitionSettings({ effect: "fade" }), {
    libraryEffect: "fade",
    lyricsEffect: "fade",
    transitionSpeed: "normal",
  });
  assert.deepEqual(
    normalizeTransitionSettings({
      libraryEffect: "unknown",
      lyricsEffect: "unknown",
      transitionSpeed: "slowish",
    }),
    DEFAULT_TRANSITION_SETTINGS,
  );
});
