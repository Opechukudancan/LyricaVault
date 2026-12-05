// Builds ONE PDF out of several songs and hands it to the share sheet.
//
// Mirrors the single-song flow in SongPreviewModal.js on purpose —
// same libraries, same rename-then-share steps, same legacy
// expo-file-system API (the string-based one, not the newer File/Paths
// classes; see the comment in SongPreviewModal for why) — so the two
// exports can't drift apart in behavior.
//
// Throws on failure; the caller decides how to tell the person.
import { buildMultiExportHtml, buildMultiExportFileName } from "./songExport";

export async function exportSongsToPdf(songs, showVerseLabels) {
  const { printToFileAsync } = await import("expo-print");
  const Sharing = await import("expo-sharing");
  const FileSystem = await import("expo-file-system/legacy");

  const html = buildMultiExportHtml(songs, showVerseLabels);
  const { uri } = await printToFileAsync({ html, base64: false });

  // expo-print names its output with a random UUID — give it a real name.
  const baseName = buildMultiExportFileName(songs.length);
  let destUri = `${FileSystem.cacheDirectory}${baseName}`;
  let attempt = 1;
  while ((await FileSystem.getInfoAsync(destUri)).exists) {
    const dedupedName = baseName.replace(/\.pdf$/, ` (${attempt}).pdf`);
    destUri = `${FileSystem.cacheDirectory}${dedupedName}`;
    attempt += 1;
  }
  await FileSystem.moveAsync({ from: uri, to: destUri });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) return { shared: false, uri: destUri };

  await Sharing.shareAsync(destUri, {
    mimeType: "application/pdf",
    dialogTitle: `${songs.length} ${songs.length === 1 ? "song" : "songs"} — LyricaVault`,
    UTI: "com.adobe.pdf",
  });
  return { shared: true, uri: destUri };
}
