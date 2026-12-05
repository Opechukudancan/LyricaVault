const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DEFAULT_LYRICS_VIEW_SETTINGS,
  normalizeLyricsViewSettings,
  resetLyricsViewSettings,
} = require("./lyricsViewSettings");

test("normalizes missing or invalid values to defaults", () => {
  assert.deepEqual(
    normalizeLyricsViewSettings(null),
    DEFAULT_LYRICS_VIEW_SETTINGS,
  );
  assert.deepEqual(normalizeLyricsViewSettings({ keepScreenAwake: true }), {
    ...DEFAULT_LYRICS_VIEW_SETTINGS,
    keepScreenAwake: true,
  });
  assert.deepEqual(
    normalizeLyricsViewSettings({
      keepScreenAwake: "yes",
      fullScreen: "no",
      showVerseLabels: false,
      highlightChorus: "true",
    }),
    {
      keepScreenAwake: false,
      fullScreen: false,
      showVerseLabels: false,
      highlightChorus: true,
    },
  );
});

test("reset restores defaults", () => {
  assert.deepEqual(
    resetLyricsViewSettings({ keepScreenAwake: true, fullScreen: true }),
    DEFAULT_LYRICS_VIEW_SETTINGS,
  );
  assert.equal(DEFAULT_LYRICS_VIEW_SETTINGS.showVerseLabels, false);
});
