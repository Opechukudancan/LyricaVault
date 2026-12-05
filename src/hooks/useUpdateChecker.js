import { useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fetchAvailableSongbooks } from "../syncService";
import { getDownloadedSongbooks } from "../database";

const LAST_CHECK_KEY = "lyricavault_last_update_check";
const CHECK_INTERVAL = 1000 * 60 * 60; // check every 1 hour

export function useUpdateChecker() {
  const [updates, setUpdates] = useState([]); // songbooks with updates
  const [checking, setChecking] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const checkForUpdates = useCallback(async (force = false) => {
    try {
      // Check if we checked recently
      if (!force) {
        const lastCheck = await AsyncStorage.getItem(LAST_CHECK_KEY);
        if (lastCheck) {
          const elapsed = Date.now() - parseInt(lastCheck);
          if (elapsed < CHECK_INTERVAL) return;
        }
      }

      setChecking(true);

      // Get locally downloaded songbooks
      const localBooks = await getDownloadedSongbooks();
      if (localBooks.length === 0) {
        setChecking(false);
        return;
      }

      // Fetch remote songbooks
      const result = await fetchAvailableSongbooks();
      if (!result.success) {
        setChecking(false);
        return;
      }

      // Compare versions
      const remoteMap = {};
      for (const sb of result.data || []) {
        remoteMap[sb.id] = sb;
      }

      const availableUpdates = [];
      for (const local of localBooks) {
        const remote = remoteMap[local.id];
        if (remote && remote.version > local.version) {
          availableUpdates.push({
            id: local.id,
            name: local.name,
            icon: local.icon,
            localVersion: local.version,
            remoteVersion: remote.version,
            songbook: remote,
          });
        }
      }

      setUpdates(availableUpdates);
      setDismissed(false);

      // Save last check time
      await AsyncStorage.setItem(LAST_CHECK_KEY, Date.now().toString());
    } catch (err) {
      console.log("Update check failed:", err.message);
    }
    setChecking(false);
  }, []);

  // Check on mount
  useEffect(() => {
    checkForUpdates();
  }, []);

  const dismiss = useCallback(() => {
    setDismissed(true);
  }, []);

  const clearUpdate = useCallback((songbookId) => {
    setUpdates((prev) => prev.filter((u) => u.id !== songbookId));
  }, []);

  const hasUpdates = updates.length > 0 && !dismissed;
  const updateCount = updates.length;

  return {
    updates,
    hasUpdates,
    updateCount,
    checking,
    dismissed,
    dismiss,
    clearUpdate,
    checkForUpdates,
  };
}
