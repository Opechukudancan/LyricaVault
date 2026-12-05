import * as FileSystem from "expo-file-system";

// Centralised place for every directory LyricaVault writes to, so the PDF
// exporter, the reading-appearance background-image picker, and any future
// image cache all agree on where things live instead of each computing
// their own path inline.
const ROOT = `${FileSystem.cacheDirectory}lyricavault/`;

export const DIRECTORIES = {
  root: ROOT,
  images: `${ROOT}images/`, // reading-appearance background images
  pdf: `${ROOT}pdf/`, // exported song PDFs, pre-share
  backgrounds: `${ROOT}backgrounds/`, // cached gradient/theme preview art
};

let ensured = false;

// Creates every required directory if missing. Never deletes or clears
// anything — safe to call on every launch.
export async function ensureDirectories() {
  if (ensured) return { success: true, alreadyEnsured: true };

  try {
    for (const dir of Object.values(DIRECTORIES)) {
      const info = await FileSystem.getInfoAsync(dir);
      if (!info.exists) {
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      }
    }
    ensured = true;
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// Round-trip write/read/delete of a throwaway file — confirms the device
// actually has usable, writable storage rather than just checking that the
// FileSystem module loaded.
export async function checkStorageHealth() {
  const testFile = `${FileSystem.cacheDirectory}lyricavault_health_check.txt`;
  try {
    await FileSystem.writeAsStringAsync(testFile, "ok");
    const info = await FileSystem.getInfoAsync(testFile);
    await FileSystem.deleteAsync(testFile, { idempotent: true });
    return { healthy: !!info.exists };
  } catch (err) {
    return { healthy: false, error: err.message };
  }
}

export function getDirectory(name) {
  return DIRECTORIES[name] || DIRECTORIES.root;
}
