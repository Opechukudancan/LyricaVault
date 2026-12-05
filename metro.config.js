const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

// The supabase/ folder holds Edge Function code that runs on Supabase's
// servers (Deno), not in this app. Metro doesn't need to watch, scan, or
// bundle anything in there — excluding it avoids the "install TypeScript
// deps?" prompt Metro shows when it notices a stray .ts file, and keeps
// Metro's file-watching a little faster.
const supabasePath = path.resolve(__dirname, "supabase");
const escapedPath = supabasePath.replace(/[/\\]/g, "[/\\\\]");
const supabaseBlockRegex = new RegExp(`^${escapedPath}[/\\\\].*$`);

const existingBlockList = config.resolver.blockList;
const existingList = Array.isArray(existingBlockList)
  ? existingBlockList
  : existingBlockList
    ? [existingBlockList]
    : [];

config.resolver.blockList = [...existingList, supabaseBlockRegex];

// ── expo-sqlite on web ──────────────────────────────────────
// expo-sqlite's web backend (wa-sqlite) loads a .wasm module and needs
// SharedArrayBuffer, which browsers only expose on cross-origin-isolated
// pages. Neither is on by default — this is what was throwing
// "SharedArrayBuffer is not defined" and tripping the Startup Manager's
// critical-database check. Native (Android/iOS) never hits this; it's
// web-only.
config.resolver.assetExts.push("wasm");

const existingEnhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const withCoiHeaders = (req, res, next) => {
    res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    next();
  };
  const base = existingEnhanceMiddleware
    ? existingEnhanceMiddleware(middleware, metroServer)
    : middleware;
  return (req, res, next) =>
    withCoiHeaders(req, res, () => base(req, res, next));
};

module.exports = config;
