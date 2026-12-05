// App version update service.
//
// This is a DIFFERENT concern from useUpdateChecker.js, which checks for
// new *songbook content* versions. This file checks for a new *LyricaVault
// app* version — comparing the installed build against a small config row
// this app owns in Supabase, and deciding whether that's a soft nudge
// ("optional") or a hard gate ("mandatory").
//
// Everything here is written to fail silently: no network, no table yet,
// a malformed row, a timeout — any of it just means "no update info this
// time", never an error the user sees or a delay anywhere in startup.
//
// ── Expected Supabase table ────────────────────────────────────
// Table: app_releases
//   platform             text      'android' | 'ios' | 'all'
//   latest_version        text      e.g. "1.4.0"
//   minimum_version        text      e.g. "1.2.0" — below this, update is mandatory
//   download_url           text      Play Store / App Store / direct APK link
//   release_notes           jsonb    string[] — future-proofing, optional
//   highlights              jsonb    string[] — future-proofing, optional
//   download_size_mb       numeric  — future-proofing, optional
//   force_update_message   text      shown on the mandatory screen, optional
//   maintenance_message    text      future-proofing (e.g. planned downtime), optional
//   updated_at              timestamptz
// This table doesn't exist yet in your Supabase project — nothing here
// breaks if it's missing; fetchRemoteReleaseInfo() just returns null and
// the app behaves exactly as if no update info was available.

import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../supabase";
import * as networkService from "./networkService";
import appConfig from "../../app.json";

const CACHE_KEY = "lyricavault_app_update_cache_v1";
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours
const FETCH_TIMEOUT_MS = 5000;

// ── Installed version ───────────────────────────────────────────
export function getInstalledVersion() {
  return appConfig?.expo?.version || "0.0.0";
}

// ── Version comparison ──────────────────────────────────────────
// Lightweight semver-style comparator — good enough for "1.2.3" style
// strings without pulling in a semver dependency. Returns -1/0/1.
export function compareVersions(a, b) {
  const partsA = String(a || "0")
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
  const partsB = String(b || "0")
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const x = partsA[i] || 0;
    const y = partsB[i] || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

function isOlderThan(installed, other) {
  return compareVersions(installed, other) < 0;
}

// ── Cache ─────────────────────────────────────────────────────
async function readCache() {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function writeCache(remoteInfo) {
  try {
    await AsyncStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ lastCheckedAt: Date.now(), remoteInfo }),
    );
  } catch {
    // Non-fatal — worst case we just re-check next launch.
  }
}

function isCacheFresh(cache) {
  return (
    !!cache?.lastCheckedAt &&
    Date.now() - cache.lastCheckedAt < CHECK_INTERVAL_MS
  );
}

// ── Remote fetch ─────────────────────────────────────────────
async function fetchRemoteReleaseInfo() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const { data, error } = await supabase
      .from("app_releases")
      .select("*")
      .in("platform", [Platform.OS, "all"])
      .order("updated_at", { ascending: false })
      .limit(1)
      .abortSignal(controller.signal);

    if (error || !data || data.length === 0) return null;
    return data[0];
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// ── Evaluation ───────────────────────────────────────────────
// Turns "installed version" + "remote release row" into a decision. Kept
// separate from fetching so it's trivially unit-testable and so future
// fields (forced messages, maintenance windows) only ever touch this one
// function.
export function evaluateUpdate(installedVersion, remoteInfo) {
  if (!remoteInfo) return null;

  const { latest_version, minimum_version } = remoteInfo;

  const isMandatory =
    !!minimum_version && isOlderThan(installedVersion, minimum_version);
  const isOptional =
    !isMandatory &&
    !!latest_version &&
    isOlderThan(installedVersion, latest_version);

  if (!isMandatory && !isOptional) return null;

  return {
    type: isMandatory ? "mandatory" : "optional",
    installedVersion,
    latestVersion: latest_version || null,
    minimumVersion: minimum_version || null,
    downloadUrl: remoteInfo.download_url || null,
    releaseNotes: remoteInfo.release_notes || null,
    highlights: remoteInfo.highlights || null,
    downloadSizeMb: remoteInfo.download_size_mb ?? null,
    forceMessage: remoteInfo.force_update_message || null,
    maintenanceMessage: remoteInfo.maintenance_message || null,
  };
}

// ── Public entry point ──────────────────────────────────────────
// Called from the Startup Manager as a background task — never awaited by
// anything that gates the splash screen. Handles connectivity, caching,
// and evaluation, and never throws.
export async function checkForAppUpdate({ forceRefresh = false } = {}) {
  const installedVersion = getInstalledVersion();

  const network = await networkService.checkConnectivity();
  if (!network.online) {
    return { checked: false, reason: "offline" };
  }

  const cache = await readCache();

  if (!forceRefresh && isCacheFresh(cache)) {
    return {
      checked: true,
      fromCache: true,
      update: evaluateUpdate(installedVersion, cache.remoteInfo),
    };
  }

  const remoteInfo = await fetchRemoteReleaseInfo();

  if (!remoteInfo) {
    // Couldn't reach Supabase or the table isn't set up yet — fall back
    // to whatever we last knew, if anything, rather than treating this
    // as "no update ever".
    if (cache?.remoteInfo) {
      return {
        checked: true,
        fromCache: true,
        stale: true,
        update: evaluateUpdate(installedVersion, cache.remoteInfo),
      };
    }
    return { checked: false, reason: "unavailable" };
  }

  await writeCache(remoteInfo);

  return {
    checked: true,
    fromCache: false,
    update: evaluateUpdate(installedVersion, remoteInfo),
  };
}

// ── Opening the download location ────────────────────────────
// Prefers an explicit download_url from the release row; falls back to
// constructing the platform store URL from app.json so this still works
// even before the Supabase row includes one.
export function getFallbackStoreUrl() {
  const androidPackage = appConfig?.expo?.android?.package;
  if (Platform.OS === "android" && androidPackage) {
    return `https://play.google.com/store/apps/details?id=${androidPackage}`;
  }
  const iosBundleId = appConfig?.expo?.ios?.bundleIdentifier;
  if (Platform.OS === "ios" && iosBundleId) {
    return `https://apps.apple.com/app/${iosBundleId}`;
  }
  return null;
}
