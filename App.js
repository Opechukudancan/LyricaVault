import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  BackHandler,
  Alert,
  AppState,
  Platform,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "./src/ThemeContext";
import { TransitionProvider } from "./src/TransitionContext";
import { StartupProvider, useStartup } from "./src/StartupContext";
import {
  useSongs,
  useToast,
  useLyricsBrowse,
  useFavourites,
  useSQLiteSongs,
} from "./src/hooks";
import { useAlbums } from "./src/hooks/useAlbums";
import {
  Toast,
  AppUpdateDialog,
  MandatoryUpdateScreen,
  ContinueReadingCard,
  OnboardingScreen,
  StartupErrorScreen,
  SplashTransition,
} from "./src/components";
import {
  saveReadingSession,
  clearReadingSession,
} from "./src/utils/readingSession";
import { recordOpenedSong } from "./src/utils/recentSongs";
import { setUserName } from "./src/utils/userProfile";
import { fetchAvailableSongbooks } from "./src/syncService";
import { resolveStartupDestination } from "./src/startup/navigationPriority";
import Drawer from "./src/Drawer";
import LibraryScreen from "./src/screens/LibraryScreen";
import HomeScreen from "./src/screens/HomeScreen";
import ViewScreen from "./src/screens/ViewScreen";
import EditScreen from "./src/screens/EditScreen";
import BrowseScreen from "./src/screens/BrowseScreen";
import AlbumsScreen from "./src/screens/AlbumsScreen";
import AlbumDetailScreen from "./src/screens/AlbumDetailScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import FavouritesScreen from "./src/screens/FavouritesScreen";
import SongbookStoreScreen from "./src/screens/SongbookStoreScreen";
import SongbookDetailScreen from "./src/screens/SongbookDetailScreen";
import { deepClone, makeBlankSong, generateId } from "./src/utils";
import {
  moveSongRecord,
  moveSongRecords,
  deletePersonalSongs,
} from "./src/personalDatabase";
import { useUpdateChecker } from "./src/hooks/useUpdateChecker";
import { UpdateBanner } from "./src/components";
import SaveToAlbumModal from "./src/components/SaveToAlbumModal";
import { useAppInitialization } from "./src/hooks/useAppInitialization";
import { GestureHandlerRootView } from "react-native-gesture-handler";

const TABS = [
  { key: "home", label: "Home", icon: "🏠" },
  { key: "library", label: "Library", icon: "🎵" },
  { key: "albums", label: "Albums", icon: "📚" },
  { key: "store", label: "Store", icon: "🏪" },
  { key: "browse", label: "Browse", icon: "🌐" },
  { key: "settings", label: "Settings", icon: "⚙️" },
];

function Main() {
  const { colors, isDark, colorMode, selectMode } = useTheme();
  const startup = useStartup();
  const {
    songs,
    saveSong,
    deleteSong,
    loaded,
    reload: reloadSongs,
  } = useSongs();

  // const { sqliteSongs, reloadSQLiteSongs } = useSQLiteSongs();
  const { sqliteSongs, sqliteAlbums, sqliteLoaded, reloadSQLiteSongs } =
    useSQLiteSongs();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await reloadSQLiteSongs();
    setIsRefreshing(false);
  }, [reloadSQLiteSongs]);

  const { toast, showToast } = useToast();
  const browse = useLyricsBrowse();
  const {
    favourites,
    toggleFavourite,
    isFavourite,
    loaded: favouritesLoaded,
  } = useFavourites();
  const { updates, hasUpdates, dismiss, clearUpdate, checkForUpdates } =
    useUpdateChecker();
  const {
    myAlbums,
    loaded: albumsLoaded,
    reload: reloadAlbums,
    createAlbum,
    deleteAlbum,
    addSongToAlbum,
    updateSongInAlbum,
    deleteSongFromAlbum,
    getAllAlbumSongs,
  } = useAlbums();

  const [activeTab, setActiveTab] = useState("home");
  const [selectedSong, setSelectedSong] = useState(null);
  const [editSong, setEditSong] = useState(null);
  const [editContext, setEditContext] = useState(null);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [viewingAlbum, setViewingAlbum] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saveDestinationVisible, setSaveDestinationVisible] = useState(false);
  const [pendingSaveSong, setPendingSaveSong] = useState(null);
  const [pendingSaveOrigin, setPendingSaveOrigin] = useState(null); // "browse" | "new"
  const [lastSaveDestination, setLastSaveDestination] = useState(null);
  const [selectedStore, setSelectedStore] = useState(null); // songbook in store
  const [viewingStore, setViewingStore] = useState(false);

  // Library is only trusted to render once: the Startup Manager has
  // finished its critical tasks (db, preferences restore, health checks,
  // etc.) AND every piece of data this screen actually renders has loaded
  // — songs, favourites, albums, and the cached songbook catalogue.
  const appDataReady =
    loaded &&
    startup.isReady &&
    favouritesLoaded &&
    albumsLoaded &&
    sqliteLoaded;

  const { showSplash } = useAppInitialization(appDataReady);

  // Once the Library is actually about to render, hand off the
  // non-essential startup work (merging library/album songs into the
  // search index, a second network re-check) — this runs after the
  // splash animation, never before or during it.
  useEffect(() => {
    if (!showSplash) {
      startup.runDeferredTasks({
        librarySongs: songs,
        albumSongs: getAllAlbumSongs(),
      });
    }
  }, [showSplash]);

  // ── Remembered save destination ─────────────────────────
  const LAST_SAVE_DESTINATION_KEY = "lyricavault_last_save_destination_v1";

  useEffect(() => {
    AsyncStorage.getItem(LAST_SAVE_DESTINATION_KEY)
      .then((raw) => {
        if (raw) setLastSaveDestination(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const rememberSaveDestination = (destination) => {
    setLastSaveDestination(destination);
    AsyncStorage.setItem(
      LAST_SAVE_DESTINATION_KEY,
      JSON.stringify(destination),
    ).catch(() => {});
  };

  // SQLite initialization is now owned by the Startup Manager (see
  // src/startup/tasks.js#initDatabaseTask) and by useSQLiteSongs, which
  // calls the same idempotent initDatabase() when it loads the songbook
  // catalogue. Nothing else needs to init it directly here.

  // ── Merge library + album songs ──────────────────────────
  const allSongs = [
    ...songs,
    ...getAllAlbumSongs().filter((as) => !songs.find((s) => s.id === as.id)),
    ...sqliteSongs.filter((ss) => !songs.find((s) => s.id === ss.id)),
  ];

  // All albums including store songbooks for pills
  const allAlbumsForPills = [
    ...myAlbums,
    ...sqliteAlbums.filter((sa) => !myAlbums.find((ma) => ma.id === sa.id)),
  ];

  // Recently-opened songs (Home screen) — state declared here (rather
  // than down with the rest of the navigation logic) specifically so
  // it's available before recentSongsResolved below needs it.
  const [recentEntries, setRecentEntries] = useState([]); // [{id, openedAt}]

  useEffect(() => {
    if (startup.preferences?.recentSongs) {
      setRecentEntries(startup.preferences.recentSongs);
    }
  }, [startup.preferences]);

  // User's display name (Home screen greeting personalization, set from
  // Settings). Lifted up here — rather than living only inside
  // SettingsScreen's own local state — because Home needs to read it
  // too; this is the one shared place both screens consume.
  const [userName, setUserNameState] = useState("");

  useEffect(() => {
    if (startup.preferences?.userName !== undefined) {
      setUserNameState(startup.preferences.userName);
    }
  }, [startup.preferences]);

  const handleChangeUserName = useCallback((name) => {
    setUserNameState(name);
    setUserName(name).catch(() => {});
  }, []);

  // Resolved against the live song list rather than stored as full
  // copies — a song that's since been edited or deleted just reflects
  // that automatically, or drops out of the list entirely instead of
  // showing stale content.
  const recentSongsResolved = recentEntries
    .map((entry) => allSongs.find((s) => s.id === entry.id))
    .filter(Boolean)
    .slice(0, 10);

  // Favourites are stored as {songId, addedAt} references (see
  // useFavourites in src/hooks/index.js) — resolved against the live
  // song list here, the same "look it up, drop it if it's gone" pattern
  // used for recentSongsResolved above and for the reading-session
  // restore check. A song that's been deleted (or belonged to an album
  // that was) simply doesn't appear; unavailableFavouritesCount tracks
  // how many references didn't resolve, so FavouritesScreen can
  // acknowledge that rather than silently "losing" something the user
  // remembers adding.
  const favouriteSongsResolved = favourites
    .map((entry) => {
      const song = allSongs.find((s) => s.id === entry.songId);
      if (!song) return null;
      const recentEntry = recentEntries.find((e) => e.id === entry.songId);
      return {
        ...song,
        favouritedAt: entry.addedAt,
        lastOpenedAt: recentEntry?.openedAt ?? 0,
      };
    })
    .filter(Boolean);
  const unavailableFavouritesCount =
    favourites.length - favouriteSongsResolved.length;

  // Total songbooks available in the store (Home's "Songbooks" quick
  // access), distinct from sqliteAlbums.length which is only what's
  // actually downloaded. Fetched once, independent of whether the Store
  // screen itself has ever been opened this session — Home shouldn't
  // have to wait on that. Falls back to the downloaded count (via the
  // `??` where this is consumed below) if offline or the fetch fails,
  // rather than showing 0 or a blank card.
  const [totalSongbooksAvailable, setTotalSongbooksAvailable] = useState(null);

  useEffect(() => {
    if (!startup.isReady) return;
    fetchAvailableSongbooks()
      .then((result) => {
        if (result.success) setTotalSongbooksAvailable(result.data.length);
      })
      .catch(() => {});
  }, [startup.isReady]);

  // Which Store filter to land on when navigating there — set by Home's
  // Downloads/Songbooks cards just before switching tabs. SongbookStoreScreen
  // only reads this as its OWN initial state (see initialFilter prop) and
  // fully unmounts/remounts on every tab switch away from "store", so this
  // doesn't need to be reset anywhere else.
  const [storeInitialFilter, setStoreInitialFilter] = useState("all");

  // ── Restore Previous Session (Phase 1.4) ──────────────────
  // Live reading position, updated by ViewScreen on every section change
  // / scroll (throttled) via onReadingStateChange. This is just a ref —
  // it never triggers a re-render. The only place it gets written to
  // disk is the AppState listener below, when the app actually
  // backgrounds while a song is open.
  const readingProgressRef = useRef({});
  const [sessionCardResolved, setSessionCardResolved] = useState(false);
  const [pendingRestore, setPendingRestore] = useState(null); // { songId, sectionIndex, scrollOffset }

  const handleReadingStateChange = useCallback((patch) => {
    readingProgressRef.current = { ...readingProgressRef.current, ...patch };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const isBackgrounding =
        nextState === "background" || nextState === "inactive";
      if (!isBackgrounding) return;

      if (activeTab === "view" && selectedSong) {
        const progress = readingProgressRef.current;
        saveReadingSession({
          songId: selectedSong.id,
          songTitle: selectedSong.title,
          albumId: selectedSong.albumId ?? null,
          albumTitle: selectedSong.albumTitle || "My Library",
          sectionIndex: progress.sectionIndex ?? 0,
          sectionLabel: progress.sectionLabel ?? null,
          sectionPreview: progress.sectionPreview ?? null,
          scrollOffset: progress.scrollOffset ?? 0,
        });
      }
    });
    return () => subscription.remove();
  }, [activeTab, selectedSong]);

  // The session loaded by the Startup Manager is raw and unvalidated —
  // it may point at a song that's since been deleted. Only trust it once
  // allSongs has actually loaded (appDataReady), and only ever compute
  // this once per launch: it deliberately does not react to selectedSong
  // changes, so opening/closing songs during normal use never makes the
  // card reappear mid-session.
  const validSession = useMemo(() => {
    if (!appDataReady) return null;
    if (!startup.restoreSessionEnabled) return null;
    const raw = startup.readingSession;
    if (!raw?.songId) return null;

    const song = allSongs.find((s) => s.id === raw.songId);
    if (!song) {
      // Saved song no longer exists — discard silently, go to Library.
      clearReadingSession().catch(() => {});
      return null;
    }

    return { ...raw, song };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appDataReady]);

  const showContinueCard = !!validSession && !sessionCardResolved;

  const handleGoToLibraryFromSession = useCallback(() => {
    // Per spec: choosing "Go to Library" does NOT clear the saved
    // session — it stays until another song is opened (which overwrites
    // it next backgrounding) or the user explicitly dismisses the card.
    setSessionCardResolved(true);
  }, []);

  const handleDismissSession = useCallback(() => {
    clearReadingSession().catch(() => {});
    setSessionCardResolved(true);
  }, []);

  // ── Hardware back button ─────────────────────────────────
  useEffect(() => {
    const onBackPress = () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (activeTab === "view") {
        setActiveTab(viewingStore ? "store" : "library");
        return true;
      }
      if (activeTab === "new") {
        setActiveTab(viewingAlbum ? "albums" : "library");
        return true;
      }
      if (activeTab === "albums" && viewingAlbum) {
        setViewingAlbum(false);
        return true;
      }
      if (activeTab === "store" && viewingStore) {
        setViewingStore(false);
        return true;
      }
      if (activeTab !== "home") {
        setActiveTab("home");
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [drawerOpen, activeTab, viewingAlbum, viewingStore]);

  // ── Navigation ───────────────────────────────────────────
  const openSong = useCallback((song) => {
    setSelectedSong(song);
    setActiveTab("view");
    // No need to thread current state through here — recordOpenedSong
    // re-reads from storage itself when no list is passed in, so this
    // stays correct regardless of how stale a closure over recentEntries
    // might otherwise be.
    recordOpenedSong(song.id)
      .then(setRecentEntries)
      .catch(() => {});
  }, []);

  // Depends on openSong, so it's defined here rather than up with the
  // rest of the Restore Previous Session logic above.
  const handleContinueReading = useCallback(() => {
    if (!validSession) return;
    setSessionCardResolved(true);
    // Restore hints travel as their own piece of state, never attached to
    // the song object itself — toggleFavourite/addSongToAlbum persist
    // whatever song object they're handed verbatim, so smuggling
    // extra fields onto `song` would leak them into permanent storage
    // the first time the user favourited or saved this song.
    setPendingRestore({
      songId: validSession.song.id,
      sectionIndex: validSession.sectionIndex,
      scrollOffset: validSession.scrollOffset,
    });
    openSong(validSession.song);
  }, [validSession, openSong]);

  const startNew = useCallback(() => {
    setEditSong(makeBlankSong());
    setEditContext({ isNew: true });
    setActiveTab("new");
  }, []);

  const startEdit = useCallback((song, context = null) => {
    setEditSong(deepClone(song));
    setEditContext(context);
    setActiveTab("new");
  }, []);

  const handleNavigate = (key) => {
    if (key === "new") {
      startNew();
      return;
    }
    setViewingAlbum(false);
    setViewingStore(false);
    setActiveTab(key);
  };

  const openAlbum = useCallback((album) => {
    setSelectedAlbum(album);
    setViewingAlbum(true);
  }, []);

  const openStoreSongbook = useCallback((songbook) => {
    setSelectedStore(songbook);
    setViewingStore(true);
  }, []);

  const currentAlbum = selectedAlbum
    ? myAlbums.find((a) => a.id === selectedAlbum.id) || selectedAlbum
    : null;

  // ── Save ─────────────────────────────────────────────────
  const handleSave = useCallback(
    (song) => {
      if (editContext?.albumId) {
        const albumExists = myAlbums
          .find((a) => a.id === editContext.albumId)
          ?.songs.find((s) => s.id === song.id);
        if (albumExists) {
          updateSongInAlbum(editContext.albumId, song);
        } else {
          addSongToAlbum(editContext.albumId, song);
        }
        showToast("Song saved to album!");
        setEditSong(null);
        setEditContext(null);
        setActiveTab("albums");
      } else if (editContext?.isNew) {
        // Brand-new song from the "+ New" flow — don't save yet, ask
        // where it should go first.
        setPendingSaveSong(song);
        setPendingSaveOrigin("new");
        setSaveDestinationVisible(true);
      } else {
        saveSong(song);
        showToast("Song saved!");
        setEditSong(null);
        setEditContext(null);
        setActiveTab("library");
      }
    },
    [
      editContext,
      myAlbums,
      saveSong,
      addSongToAlbum,
      updateSongInAlbum,
      showToast,
    ],
  );

  const handleDelete = useCallback(
    (id) => {
      deleteSong(id);
      showToast("Song deleted", "danger");
    },
    [deleteSong, showToast],
  );

  const handleCancel = () => {
    setEditSong(null);
    setEditContext(null);
    if (viewingAlbum) {
      setActiveTab("albums");
    } else {
      setActiveTab("library");
    }
  };

  // ── Browse ───────────────────────────────────────────────
  const handleFetch = () => browse.fetchLyrics(showToast);
  const handleImport = () => {
    if (!browse.browseResult) return;
    setPendingSaveSong(browse.browseResult);
    setPendingSaveOrigin("browse");
    setSaveDestinationVisible(true);
  };

  // ── Shared save-destination picker (used by Browse + New Song) ──
  const finishPendingSave = (targetTab) => {
    setPendingSaveSong(null);
    setPendingSaveOrigin(null);
    setSaveDestinationVisible(false);
    if (pendingSaveOrigin === "browse") {
      browse.clearBrowse();
    } else if (pendingSaveOrigin === "new") {
      setEditSong(null);
      setEditContext(null);
    }
    setActiveTab(targetTab);
  };

  const handleSaveWithoutAlbum = () => {
    if (!pendingSaveSong) return;
    saveSong(pendingSaveSong);
    rememberSaveDestination({ type: "library" });
    showToast("Song saved!");
    finishPendingSave("library");
  };
  const handleSaveToAlbum = (albumId) => {
    if (!pendingSaveSong) return;
    addSongToAlbum(albumId, pendingSaveSong);
    rememberSaveDestination({ type: "album", albumId });
    showToast("Song saved to album!");
    finishPendingSave("albums");
  };
  const handleCreateAlbumAndSave = (name, icon) => {
    if (!pendingSaveSong) return;
    const newAlbum = createAlbum(name, "", icon || "📖");
    addSongToAlbum(newAlbum.id, pendingSaveSong);
    // Deliberately not remembered as the new "last destination" — a
    // freshly created album is a one-off, not a repeat destination.
    showToast(`"${name}" created and song saved!`);
    finishPendingSave("albums");
  };

  // ── Move an already-saved custom song ─────────────────────
  // Unlike the pending-save flow above (for a brand-new song that
  // hasn't been saved anywhere yet), this moves a song that's already
  // sitting in Library or in one of the person's own albums.
  //
  // This deliberately does NOT go through addSongToAlbum/deleteSong/
  // deleteSongFromAlbum for the actual write — those each commit their
  // own independent SQLite write, and doing a "remove" write followed
  // by a separate "add" write meant a failure on the second one left
  // the song deleted from its old spot with nothing written at the
  // new one — gone entirely, surviving only in memory until the next
  // reload from SQLite silently dropped it (see personalDatabase.js's
  // moveSongRecord for the full explanation). moveSongRecord does both
  // halves in one transaction instead, so a failure anywhere rolls
  // back to exactly where the song started. Once that succeeds, both
  // hooks are told to reload from SQLite — the actual source of truth —
  // rather than hand-patching two separate pieces of React state to
  // match what we just wrote.
  const handleMoveSong = async (song, destination) => {
    try {
      const currentAlbumId = song.albumId || null;

      let targetAlbumId;
      let targetName;
      if (destination.type === "newAlbum") {
        const newAlbum = createAlbum(
          destination.name,
          "",
          destination.icon || "📖",
        );
        targetAlbumId = newAlbum.id;
        targetName = destination.name;
      } else {
        targetAlbumId =
          destination.type === "album" ? destination.albumId : null;
        targetName = targetAlbumId
          ? myAlbums.find((a) => a.id === targetAlbumId)?.title
          : "Library";
      }

      if (targetAlbumId === currentAlbumId) {
        showToast(
          targetAlbumId ? "Already in that album" : "Already in Library",
        );
        return;
      }

      const newSong = { ...song, id: generateId() };
      await moveSongRecord({
        oldSongId: song.id,
        newSong,
        albumId: targetAlbumId,
      });

      await Promise.all([reloadAlbums(), reloadSongs()]);
      showToast(targetName ? `Moved to "${targetName}"` : "Song moved!");
    } catch (err) {
      // Wrapping the whole function, not just the SQL call, matters:
      // reloadAlbums/reloadSongs (or anything else in here) throwing
      // used to become an unhandled promise rejection — a hard crash
      // screen — instead of a recoverable, visible error. Logging the
      // full error (not just .message) so the actual failing call is
      // identifiable from the console if this fires again.
      console.log("Move song error:", err);
      showToast("Couldn't move that song. Please try again.", "danger");
    }
  };

  // ── Bulk delete / move (Library multi-select) ─────────────
  // Both return true on success and false on failure so the Library can
  // leave selection mode only when it actually worked, and keep the
  // person's selection intact when it didn't.
  //
  // Songbook songs (isFromStore) are filtered out HERE as well as in the
  // Library UI: the screen already locks them, but this is the layer
  // that writes, and "a songbook song can never be moved or deleted"
  // should hold no matter who calls it. Moving one would otherwise copy
  // it into the personal database as a stray duplicate.
  const handleBulkDelete = async (songs) => {
    const deletable = (songs || []).filter((s) => !s.isFromStore);
    if (deletable.length === 0) return false;
    try {
      await deletePersonalSongs(deletable.map((s) => s.id));
      await Promise.all([reloadAlbums(), reloadSongs()]);
      showToast(
        `${deletable.length} ${deletable.length === 1 ? "song" : "songs"} deleted`,
        "danger",
      );
      return true;
    } catch (err) {
      console.log("Bulk delete error:", err);
      showToast("Couldn't delete those songs. Please try again.", "danger");
      return false;
    }
  };

  const handleBulkMove = async (songs, destination) => {
    const movable = (songs || []).filter((s) => !s.isFromStore);
    if (movable.length === 0) return false;
    try {
      let targetAlbumId;
      let targetName;
      if (destination.type === "newAlbum") {
        const newAlbum = createAlbum(
          destination.name,
          "",
          destination.icon || "📖",
        );
        targetAlbumId = newAlbum.id;
        targetName = destination.name;
      } else {
        targetAlbumId =
          destination.type === "album" ? destination.albumId : null;
        targetName = targetAlbumId
          ? myAlbums.find((a) => a.id === targetAlbumId)?.title
          : "Library";
      }

      // Songs already sitting at the destination are skipped, not
      // re-created (same rule handleMoveSong applies to a single song).
      const toMove = movable.filter(
        (s) => (s.albumId || null) !== targetAlbumId,
      );
      if (toMove.length === 0) {
        showToast(
          targetAlbumId ? "Already in that album" : "Already in Library",
        );
        return false;
      }

      await moveSongRecords({
        moves: toMove.map((s) => ({
          oldSongId: s.id,
          newSong: { ...s, id: generateId() },
        })),
        albumId: targetAlbumId,
      });
      await Promise.all([reloadAlbums(), reloadSongs()]);

      const skipped = movable.length - toMove.length;
      showToast(
        `Moved ${toMove.length} ${toMove.length === 1 ? "song" : "songs"} to "${targetName || "Library"}"` +
          (skipped > 0 ? ` (${skipped} already there)` : ""),
      );
      return true;
    } catch (err) {
      console.log("Bulk move error:", err);
      showToast("Couldn't move those songs. Please try again.", "danger");
      return false;
    }
  };
  const handleEditFirst = () => {
    if (!browse.browseResult) return;
    setEditSong(deepClone(browse.browseResult));
    setEditContext(null);
    browse.clearBrowse();
    setActiveTab("new");
  };

  // ── Album actions ────────────────────────────────────────
  const handleCreateAlbum = (title, desc, icon) => {
    createAlbum(title, desc, icon);
    showToast("Album created!");
  };
  const handleDeleteAlbum = (albumId) => {
    deleteAlbum(albumId);
    setViewingAlbum(false);
    showToast("Album deleted", "danger");
  };
  const handleAddSongToAlbum = () => {
    setEditSong(makeBlankSong());
    setEditContext({ albumId: currentAlbum.id });
    setActiveTab("new");
  };
  const handleEditSongInAlbum = (albumId, song) => startEdit(song, { albumId });
  const handleDeleteSongFromAlbum = (albumId, songId) => {
    deleteSongFromAlbum(albumId, songId);
    showToast("Song removed", "danger");
  };

  // ── Back ─────────────────────────────────────────────────
  const handleBack = () => {
    if (activeTab === "view") {
      setActiveTab("library");
      return;
    }
    if (activeTab === "new") {
      setActiveTab(viewingAlbum ? "albums" : "library");
      return;
    }
    if (activeTab === "albums" && viewingAlbum) {
      setViewingAlbum(false);
      return;
    }
    if (activeTab === "store" && viewingStore) {
      setViewingStore(false);
      return;
    }
    setActiveTab("library");
  };

  const showBackBtn =
    activeTab === "view" ||
    activeTab === "new" ||
    (activeTab === "albums" && viewingAlbum) ||
    (activeTab === "store" && viewingStore);

  // ── Screen title ─────────────────────────────────────────
  const getScreenTitle = () => {
    if (activeTab === "view" && selectedSong) return selectedSong.title;
    if (activeTab === "new")
      return editContext?.albumId ? "Add to Album" : "New Song";
    if (activeTab === "albums" && viewingAlbum && currentAlbum)
      return currentAlbum.title;
    if (activeTab === "store" && viewingStore && selectedStore)
      return selectedStore.name;
    const titles = {
      library: "Library",
      albums: "Albums",
      store: "Songbooks",
      favourites: "Favourites",
      browse: "Browse",
      settings: "Settings",
    };
    return titles[activeTab] || "LyricaVault";
  };

  // ── Render screen ────────────────────────────────────────
  const renderScreen = () => {
    switch (activeTab) {
      case "home":
        return (
          <HomeScreen
            allSongs={allSongs}
            userName={userName}
            songbookPreviews={sqliteAlbums.slice(0, 8)}
            customAlbumPreviews={myAlbums.slice(0, 8)}
            recentSongs={recentSongsResolved}
            songsCount={allSongs.length}
            favouritesCount={favourites.length}
            myAlbumsCount={myAlbums.length}
            songbooksCount={totalSongbooksAvailable ?? sqliteAlbums.length}
            downloadsCount={sqliteAlbums.length}
            continueSession={validSession}
            onOpenSong={openSong}
            onContinueReading={handleContinueReading}
            onDismissContinueReading={handleDismissSession}
            onGoToLibrary={() => setActiveTab("library")}
            onGoToFavourites={() => setActiveTab("favourites")}
            onGoToAlbums={() => {
              setViewingAlbum(false);
              setActiveTab("albums");
            }}
            onGoToSongbooks={() => {
              setViewingStore(false);
              setStoreInitialFilter("all");
              setActiveTab("store");
            }}
            onGoToDownloads={() => {
              setViewingStore(false);
              setStoreInitialFilter("downloaded");
              setActiveTab("store");
            }}
            onSeeAllSongbooks={() => {
              setViewingStore(false);
              setStoreInitialFilter("all");
              setActiveTab("store");
            }}
            onSeeAllAlbums={() => {
              setViewingAlbum(false);
              setActiveTab("albums");
            }}
          />
        );

      case "library":
        return (
          <LibraryScreen
            songs={allSongs}
            onOpen={openSong}
            onEdit={startEdit}
            onNew={startNew}
            onDelete={(id) => {
              deleteSong(id);
              showToast("Song deleted", "danger");
            }}
            onMoveSong={handleMoveSong}
            onBulkMove={handleBulkMove}
            onBulkDelete={handleBulkDelete}
            // myAlbums={myAlbums}
            myAlbums={allAlbumsForPills}
            isFavourite={isFavourite}
            onToggleFavourite={(song) => {
              toggleFavourite(song);
              showToast(
                isFavourite(song.id)
                  ? "Removed from favourites"
                  : "Added to favourites ❤️",
              );
            }}
            onRefresh={handleRefresh}
            isRefreshing={isRefreshing}
            showToast={showToast}
          />
        );

      case "view":
        return (
          <ViewScreen
            song={selectedSong}
            isFavourite={isFavourite}
            onToggleFavourite={(song) => {
              toggleFavourite(song);
              showToast(
                isFavourite(song.id)
                  ? "Removed from favourites"
                  : "Added to favourites ❤️",
              );
            }}
            showToast={showToast}
            initialSectionIndex={
              pendingRestore?.songId === selectedSong?.id
                ? pendingRestore.sectionIndex
                : undefined
            }
            initialScrollOffset={
              pendingRestore?.songId === selectedSong?.id
                ? pendingRestore.scrollOffset
                : undefined
            }
            onRestoreApplied={() => setPendingRestore(null)}
            onReadingStateChange={handleReadingStateChange}
            onOpenSettings={() => setActiveTab("settings")}
          />
        );

      case "new":
        return editSong ? (
          <EditScreen
            song={editSong}
            onSave={handleSave}
            onCancel={handleCancel}
          />
        ) : null;

      case "browse":
        return (
          <BrowseScreen
            browseInput={browse.browseInput}
            setBrowseInput={browse.setBrowseInput}
            browseResult={browse.browseResult}
            browseLoading={browse.browseLoading}
            onFetch={handleFetch}
            onImport={handleImport}
            onEditFirst={handleEditFirst}
          />
        );

      case "albums":
        if (viewingAlbum && currentAlbum) {
          return (
            <AlbumDetailScreen
              album={currentAlbum}
              onOpenSong={openSong}
              onEditSong={handleEditSongInAlbum}
              onDeleteSong={handleDeleteSongFromAlbum}
              onAddSong={handleAddSongToAlbum}
            />
          );
        }
        return (
          <AlbumsScreen
            myAlbums={myAlbums}
            onCreateAlbum={handleCreateAlbum}
            onDeleteAlbum={handleDeleteAlbum}
            onOpenAlbum={openAlbum}
            onGoToStore={() => setActiveTab("store")}
          />
        );

      case "store":
        if (viewingStore && selectedStore) {
          return (
            <SongbookDetailScreen
              songbook={selectedStore}
              onOpenSong={openSong}
            />
          );
        }
        return (
          <SongbookStoreScreen
            initialFilter={storeInitialFilter}
            onOpenSongbook={openStoreSongbook}
            // onDownloadComplete={reloadSQLiteSongs}
            onDownloadComplete={async () => {
              await reloadSQLiteSongs();
              showToast("Library updated! ✅");
            }}
          />
        );
      case "favourites":
        return (
          <FavouritesScreen
            favourites={favouriteSongsResolved}
            loaded={favouritesLoaded}
            unavailableCount={unavailableFavouritesCount}
            onOpen={openSong}
            onRemove={toggleFavourite}
          />
        );

      case "settings":
        return (
          <SettingsScreen
            showToast={showToast}
            userName={userName}
            onChangeUserName={handleChangeUserName}
          />
        );

      default:
        return null;
    }
  };

  // Startup Manager's navigation decision (Phase 1.6) — see
  // src/startup/navigationPriority.js for the priority order this
  // encodes. Deliberately computed even while showSplash is still true;
  // SplashTransition below simply won't render it until the crossfade
  // starts, so there's no cost to having it ready early.
  const destination = resolveStartupDestination({
    criticalFailure: startup.criticalFailure,
    showOnboarding: startup.showOnboarding,
    hasRestorableSession: showContinueCard,
  });

  const libraryContent = (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bgBase }]}
      edges={["top", "bottom"]}
    >
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={colors.bgBase}
      />

      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.bgBase,
            borderBottomColor: colors.borderSubtle,
          },
        ]}
      >
        <View style={styles.headerRow}>
          {/* Left — hamburger or back */}
          {showBackBtn ? (
            <TouchableOpacity
              onPress={handleBack}
              style={[
                styles.headerBtn,
                {
                  backgroundColor: colors.bgHover,
                  borderColor: colors.borderAccent,
                },
              ]}
            >
              <Text
                style={[styles.headerBtnText, { color: colors.accentPurple }]}
              >
                ←
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => setDrawerOpen(true)}
              style={[
                styles.headerBtn,
                {
                  backgroundColor: colors.bgHover,
                  borderColor: colors.borderAccent,
                },
              ]}
            >
              <Text
                style={[styles.headerBtnText, { color: colors.accentPurple }]}
              >
                ☰
              </Text>
            </TouchableOpacity>
          )}

          {/* Center title */}
          <Text
            style={[styles.screenTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {getScreenTitle()}
          </Text>

          {/* Right — theme toggle */}
          <View
            style={[
              styles.themeToggle,
              {
                backgroundColor: colors.bgHover,
                borderColor: colors.borderAccent,
              },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.themeBtn,
                colorMode === "light" && {
                  backgroundColor: colors.btnPrimary,
                  borderRadius: 6,
                },
              ]}
              onPress={() => selectMode("light")}
            >
              <Text style={styles.themeBtnText}>☀️</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.themeBtn,
                colorMode === "system" && {
                  backgroundColor: colors.btnPrimary,
                  borderRadius: 6,
                },
              ]}
              onPress={() => selectMode("system")}
            >
              <Text
                style={[
                  styles.autoText,
                  {
                    color:
                      colorMode === "system"
                        ? colors.textPrimary
                        : colors.textMuted,
                  },
                ]}
              >
                Auto
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.themeBtn,
                colorMode === "dark" && {
                  backgroundColor: colors.btnPrimary,
                  borderRadius: 6,
                },
              ]}
              onPress={() => selectMode("dark")}
            >
              <Text style={styles.themeBtnText}>🌙</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Toast toast={toast} />

      {startup.showOptionalUpdateDialog && (
        <AppUpdateDialog
          update={startup.appUpdate}
          onLater={startup.dismissOptionalUpdate}
          onUpdateNow={startup.dismissOptionalUpdate}
        />
      )}

      {/* Update notification banner */}
      {hasUpdates && activeTab !== "store" && (
        <UpdateBanner
          updates={updates}
          onDismiss={dismiss}
          onUpdateComplete={(id) => {
            clearUpdate(id);
            showToast("Songbook updated! ✅");
          }}
          onGoToStore={() => {
            dismiss();
            setActiveTab("store");
          }}
        />
      )}

      <View style={styles.content}>{renderScreen()}</View>

      <Drawer
        visible={drawerOpen}
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onClose={() => setDrawerOpen(false)}
      />

      <SaveToAlbumModal
        visible={saveDestinationVisible}
        colors={colors}
        albums={myAlbums}
        lastDestination={lastSaveDestination}
        onSaveWithoutAlbum={handleSaveWithoutAlbum}
        onSaveToAlbum={handleSaveToAlbum}
        onCreateAlbumAndSave={handleCreateAlbumAndSave}
        onClose={() => {
          setSaveDestinationVisible(false);
          setPendingSaveSong(null);
          setPendingSaveOrigin(null);
        }}
      />
    </SafeAreaView>
  );

  // A mandatory app update overrides everything, at any point — even
  // after the Library is already showing (the check runs in the
  // background and may resolve late). It's deliberately not part of
  // resolveStartupDestination's priority list, which only concerns the
  // one-time Splash → destination handoff; this can keep pre-empting the
  // screen well after that handoff is long finished.
  let destinationElement;
  if (startup.appUpdate?.type === "mandatory") {
    destinationElement = <MandatoryUpdateScreen update={startup.appUpdate} />;
  } else if (destination === "error") {
    destinationElement = (
      <StartupErrorScreen
        error={startup.criticalFailure}
        onRetry={startup.retryStartup}
        onRestoreDatabase={startup.restoreDatabase}
        onContinueOffline={startup.continueOffline}
        onExit={
          Platform.OS === "android" ? () => BackHandler.exitApp() : undefined
        }
      />
    );
  } else if (destination === "onboarding") {
    destinationElement = (
      <OnboardingScreen onComplete={startup.completeOnboarding} />
    );
  } else if (destination === "restore-session") {
    destinationElement = (
      <ContinueReadingCard
        session={validSession}
        onContinue={handleContinueReading}
        onGoToLibrary={handleGoToLibraryFromSession}
        onDismiss={handleDismissSession}
      />
    );
  } else {
    destinationElement = libraryContent;
  }

  return (
    <SplashTransition active={showSplash} isDark={isDark}>
      {destinationElement}
    </SplashTransition>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StartupProvider>
          <ThemeProvider>
            <TransitionProvider>
              <Main />
            </TransitionProvider>
          </ThemeProvider>
        </StartupProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 0.5,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBtnText: { fontSize: 18, lineHeight: 22 },
  screenTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  themeToggle: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 0.5,
    borderRadius: 8,
    padding: 3,
    gap: 2,
  },
  themeBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  themeBtnText: { fontSize: 14 },
  autoText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  content: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { fontSize: 14 },
});
