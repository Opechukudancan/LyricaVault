import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  PanResponder,
  RefreshControl,
  Animated,
  Easing,
  Share,
  Clipboard,
  Keyboard,
  BackHandler,
  ActivityIndicator,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTransitionSettings } from "../TransitionContext";
import { useTransitionAnimation } from "../hooks/useTransitionAnimation";
import { getTransitionDuration } from "../utils/transitionManager";
import { spacing, radius } from "../styles/theme";
import { SectionPill } from "../components";
import SaveToAlbumModal from "../components/SaveToAlbumModal";
import { uniqueTypes } from "../utils";
import { searchSongs } from "../utils/librarySearch";
import { loadLyricsViewSettings } from "../utils/lyricsViewSettings";
import { buildSongText, buildShareText } from "../utils/songExport";
import SongPreviewModal from "../components/SongPreviewModal";
import { exportSongsToPdf } from "../utils/exportSongsPdf";

const SEARCH_DEBOUNCE_MS = 250;
const SEARCH_BAR_HEIGHT = 66;

export default function LibraryScreen({
  songs,
  onOpen,
  onEdit,
  onDelete,
  myAlbums,
  onNew,
  isFavourite,
  onToggleFavourite,
  onRefresh,
  isRefreshing,
  showToast,
  onMoveSong,
  onBulkMove,
  onBulkDelete,
}) {
  const { colors } = useTheme();
  const { transitionSettings } = useTransitionSettings();
  const [search, setSearch] = useState("");
  const [searchVisible, setSearchVisible] = useState(false);
  const [dialPadVisible, setDialPadVisible] = useState(false);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [transitionDirection, setTransitionDirection] = useState("next");
  const searchInputRef = useRef(null);
  const searchBarAnim = useRef(new Animated.Value(0)).current;
  const debounceTimer = useRef(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Debounced so a fast typist isn't re-scanning full lyrics text on
  // every single keystroke — only once typing actually pauses.
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedSearch(search);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(debounceTimer.current);
  }, [search]);

  const toggleSearch = () => {
    const opening = !searchVisible;
    setSearchVisible(opening);
    if (!opening) {
      setSearch("");
      setDebouncedSearch("");
      setDialPadVisible(false);
    }
    Animated.timing(searchBarAnim, {
      toValue: opening ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // animating height, not opacity/transform
    }).start();
    if (opening) {
      // Wait for the expand animation to actually finish before
      // focusing — focusing mid-animation can yank the still-animating
      // view into place early on some Android keyboards.
      setTimeout(() => searchInputRef.current?.focus(), 230);
    }
  };

  // Dialing a number is a distinct kind of search from typing text, so
  // opening the pad starts a clean numeric entry unless the box already
  // holds a number (e.g. the pad was closed and reopened mid-dial).
  const openDialPad = () => {
    Keyboard.dismiss();
    searchInputRef.current?.blur();
    if (!/^\d*$/.test(search)) {
      setSearch("");
      setDebouncedSearch("");
    }
    setDialPadVisible(true);
  };
  const handleDialDigit = (d) => {
    setSearch((prev) => (prev.length < 6 ? prev + d : prev));
  };
  const handleDialBackspace = () => setSearch((prev) => prev.slice(0, -1));
  const handleDialClear = () => setSearch("");

  // Every song gets one stable number — its position in the full
  // library sorted A-Z — independent of any song_number carried over
  // from a downloaded songbook (that's SongbookDetailScreen's own
  // concern). This is the numbering "All Songs" uses, and what dialing
  // a number in search matches when no pill is selected.
  const numberedSongs = useMemo(() => {
    const sorted = [...songs].sort((a, b) =>
      (a.title || "").localeCompare(b.title || "", undefined, {
        sensitivity: "base",
      }),
    );
    return sorted.map((s, i) => ({ ...s, libraryNumber: i + 1 }));
  }, [songs]);

  // The list both browsing and search actually work against. Numbering
  // (and therefore what a dialed number matches) depends on what's
  // selected:
  //  - "All Songs": the stable, global A-Z libraryNumber from above.
  //  - A downloaded songbook pill: every song there already has its own
  //    song_number from that songbook, so we show, sort, and dial-match
  //    by THAT instead — it's what "the way they're numbered in their
  //    songbook" means, gaps and all, not a fresh 1..N relabeling.
  //  - A personal album pill: there's no publisher-assigned numbering
  //    to defer to, so "how they're numbered in their album" is just
  //    their position in that album's own song list (the order the
  //    person built it in) — filtering the *original*, not the
  //    A-Z-sorted, song list preserves that order.
  const scopedSongs = useMemo(() => {
    if (!selectedAlbum) return numberedSongs;

    const albumSongs = songs.filter(
      (s) => s.albumTitle === selectedAlbum || s.albumId === selectedAlbum,
    );
    const isSongbookPill =
      albumSongs.length > 0 && albumSongs.every((s) => s.isFromStore);

    return isSongbookPill
      ? [...albumSongs]
          .sort((a, b) => (a.songNumber || 0) - (b.songNumber || 0))
          .map((s) => ({ ...s, libraryNumber: s.songNumber }))
      : albumSongs.map((s, i) => ({ ...s, libraryNumber: i + 1 }));
  }, [songs, selectedAlbum, numberedSongs]);

  // Search is scoped to whatever pill is currently selected — the same
  // songs, order, and numbers as the browse list below, so a search
  // while "Hymnal" is selected only searches Hymnal (and dials against
  // Hymnal's own song numbers), while "All Songs" still searches
  // everything. Selecting a pill doesn't reset while search is open, so
  // switching pills re-scopes an in-progress search immediately.
  const searchResults = useMemo(
    () =>
      searchVisible && debouncedSearch.trim()
        ? searchSongs(scopedSongs, debouncedSearch)
        : [],
    [searchVisible, debouncedSearch, scopedSongs],
  );
  const isSearchActive = searchVisible;
  const hasSearchQuery = debouncedSearch.trim().length > 0;

  // Browse-mode list — no text filtering here anymore; that's entirely
  // the dedicated search UI's job now (see searchResults above). It's
  // just scopedSongs under another name at this point, kept as
  // `filtered` since that's what the rest of this component (and the
  // JSX below) already refers to it as.
  const filtered = scopedSongs;
  // Build album list for strip
  const albumStrip = useMemo(
    () => [{ id: "all", title: "All Songs", icon: "🎵" }, ...(myAlbums || [])],
    [myAlbums],
  );

  const albumStripRef = useRef(null);
  const swipeStartX = useRef(0);
  const shouldAnimateLibrary = Boolean(
    transitionSettings?.libraryEffect &&
    transitionSettings.libraryEffect !== "default" &&
    transitionSettings.libraryEffect !== "none",
  );

  // Valid "move to album" destinations — the pill strip above merges in
  // downloaded songbooks too (for browsing), but a custom song can only
  // be moved into an album the person actually created themselves.
  // Personal albums carry `isCustom: true` from useAlbums.js; songbook
  // entries in this same merged list never do.
  const personalAlbums = useMemo(
    () => (myAlbums || []).filter((a) => a.isCustom),
    [myAlbums],
  );

  // ── Multi-select ──────────────────────────────────────────
  // selectedIds is a Set, which remembers insertion order — so "Export
  // PDF" lays the songs out in the order they were tapped, which is what
  // makes this usable for building a service program. Selection also
  // survives switching pills, so songs can be gathered from several
  // songbooks/albums into one PDF.
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  // null | "move" | "delete". While one is pending, songbook songs are
  // shown locked and left out of the action. That's derived, not
  // destructive: backing out restores them exactly as they were (still
  // selected, so they can still go into the PDF).
  const [pendingAction, setPendingAction] = useState(null);
  const [moveModalVisible, setMoveModalVisible] = useState(false);
  // null | "export" | "move" | "delete" — blocks double-taps mid-operation.
  const [busyKind, setBusyKind] = useState(null);
  const busy = busyKind !== null;

  const songsById = useMemo(
    () => new Map(songs.map((s) => [s.id, s])),
    [songs],
  );

  // A song that disappears (moved, deleted, songbook removed) must not
  // linger in the selection.
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set([...prev].filter((id) => songsById.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [songsById]);

  const selectedSongs = useMemo(
    () => [...selectedIds].map((id) => songsById.get(id)).filter(Boolean),
    [selectedIds, songsById],
  );
  // Only the person's own songs can be moved or deleted.
  const actionableSongs = useMemo(
    () => selectedSongs.filter((s) => !s.isFromStore),
    [selectedSongs],
  );
  const lockedCount = selectedSongs.length - actionableSongs.length;
  const hasSelection = selectedSongs.length > 0;

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setPendingAction(null);
    setMoveModalVisible(false);
  };

  const enterSelection = (song) => {
    if (searchVisible) toggleSearch();
    setSelectionMode(true);
    if (song) setSelectedIds(new Set([song.id]));
  };

  const toggleSelect = (song) => {
    if (busy) return;
    if (pendingAction && song.isFromStore) return; // locked while moving/deleting
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(song.id)) next.delete(song.id);
      else next.add(song.id);
      return next;
    });
  };

  // "All" acts on what's currently on screen (the selected pill), and
  // skips locked songbook songs while a move/delete is pending.
  const selectableVisible = useMemo(
    () => (pendingAction ? filtered.filter((s) => !s.isFromStore) : filtered),
    [filtered, pendingAction],
  );
  const allVisibleSelected =
    selectableVisible.length > 0 &&
    selectableVisible.every((s) => selectedIds.has(s.id));

  const toggleSelectAllVisible = () => {
    if (busy) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected)
        selectableVisible.forEach((s) => next.delete(s.id));
      else selectableVisible.forEach((s) => next.add(s.id));
      return next;
    });
  };

  // Android back: step out of a pending action first, then out of
  // selection mode, instead of leaving the screen.
  useEffect(() => {
    if (!selectionMode) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pendingAction) setPendingAction(null);
      else exitSelection();
      return true;
    });
    return () => sub.remove();
  }, [selectionMode, pendingAction]);

  const handleExport = async () => {
    if (busy || !hasSelection) return;
    setBusyKind("export");
    try {
      const settings = await loadLyricsViewSettings();
      const { shared } = await exportSongsToPdf(
        selectedSongs,
        settings.showVerseLabels,
      );
      if (!shared) {
        Alert.alert(
          "Export complete",
          "The PDF was created, but sharing isn't available on this device.",
        );
      }
    } catch (err) {
      console.error("Multi-song PDF export failed:", err);
      Alert.alert(
        "Export failed",
        "Could not export these songs as a PDF right now.",
      );
    } finally {
      setBusyKind(null);
    }
  };

  const handleConfirmDelete = () => {
    if (busy || actionableSongs.length === 0) return;
    const n = actionableSongs.length;
    const lockedNote =
      lockedCount > 0
        ? `\n\n${lockedCount} songbook ${lockedCount === 1 ? "song is" : "songs are"} locked and won't be touched.`
        : "";
    Alert.alert(
      `Delete ${n} ${n === 1 ? "song" : "songs"}`,
      `This cannot be undone.${lockedNote}`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setBusyKind("delete");
            try {
              const ok = await onBulkDelete?.(actionableSongs);
              if (ok !== false) exitSelection();
            } finally {
              setBusyKind(null);
            }
          },
        },
      ],
    );
  };

  const submitMove = async (destination) => {
    setMoveModalVisible(false);
    if (busy || actionableSongs.length === 0) return;
    setBusyKind("move");
    try {
      const ok = await onBulkMove?.(actionableSongs, destination);
      if (ok !== false) exitSelection();
    } finally {
      setBusyKind(null);
    }
  };

  // Highlight "Current" in the picker only when every song being moved
  // lives in the same place; with a mix there's no single "current".
  const moveSourceDestination = useMemo(() => {
    if (actionableSongs.length === 0) return null;
    const first = actionableSongs[0].albumId || null;
    const same = actionableSongs.every((s) => (s.albumId || null) === first);
    if (!same) return null;
    return first ? { type: "album", albumId: first } : { type: "library" };
  }, [actionableSongs]);
  const { animatedStyle } = useTransitionAnimation({
    enabled: shouldAnimateLibrary,
    effect: transitionSettings?.libraryEffect || "default",
    triggerKey: selectedAlbum || "all",
    direction: transitionDirection,
    duration: getTransitionDuration(
      transitionSettings?.transitionSpeed || "normal",
    ),
  });
  useEffect(() => {
    const index = albumStrip.findIndex((a) =>
      a.id === "all" ? selectedAlbum === null : selectedAlbum === a.title,
    );

    if (index >= 0 && albumStripRef.current) {
      requestAnimationFrame(() => {
        albumStripRef.current?.scrollToIndex({
          index,
          animated: true,
          viewPosition: 0.5,
        });
      });
    }
  }, [albumStrip, selectedAlbum]);

  const screenSwipe = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gs) => {
          return Math.abs(gs.dx) > 15 && Math.abs(gs.dx) > Math.abs(gs.dy) * 2;
        },
        onMoveShouldSetPanResponderCapture: () => false,
        onPanResponderRelease: (_, gs) => {
          if (Math.abs(gs.dx) < 50) return;
          const currentIndex = albumStrip.findIndex((a) =>
            a.id === "all" ? selectedAlbum === null : selectedAlbum === a.title,
          );
          if (gs.dx < -50) {
            setTransitionDirection("next");
            const next = albumStrip[currentIndex + 1];
            if (next) setSelectedAlbum(next.id === "all" ? null : next.title);
          } else if (gs.dx > 50) {
            setTransitionDirection("prev");
            const prev = albumStrip[currentIndex - 1];
            if (prev) setSelectedAlbum(prev.id === "all" ? null : prev.title);
          }
        },
      }),
    [albumStrip, selectedAlbum],
  );
  return (
    <View
      style={[styles.container, { backgroundColor: colors.bgBase }]}
      {...screenSwipe.panHandlers}
    >
      {/* ── Top bar ── */}
      {selectionMode ? (
        <View
          style={[styles.topBar, { borderBottomColor: colors.borderSubtle }]}
        >
          <TouchableOpacity
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
            onPress={exitSelection}
            disabled={busy}
          >
            <Text style={styles.iconBtnText}>✕</Text>
          </TouchableOpacity>
          <Text
            style={[styles.topBarTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {hasSelection ? `${selectedSongs.length} selected` : "Select songs"}
          </Text>
          <TouchableOpacity
            style={[styles.newBtn, { backgroundColor: colors.btnPrimary }]}
            onPress={toggleSelectAllVisible}
            disabled={busy || selectableVisible.length === 0}
          >
            <Text style={[styles.newBtnText, { color: colors.textPrimary }]}>
              {allVisibleSelected ? "Clear" : "All"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View
          style={[styles.topBar, { borderBottomColor: colors.borderSubtle }]}
        >
          {/* Search icon */}
          <TouchableOpacity
            style={[
              styles.iconBtn,
              {
                backgroundColor: searchVisible
                  ? colors.btnPrimary
                  : colors.bgCard,
                borderColor: searchVisible
                  ? colors.accentPurple
                  : colors.borderCard,
              },
            ]}
            onPress={toggleSearch}
          >
            <Text style={styles.iconBtnText}>🔍</Text>
          </TouchableOpacity>

          {/* Title */}
          <Text style={[styles.topBarTitle, { color: colors.textPrimary }]}>
            {selectedAlbum || "All Songs"}
          </Text>

          {/* Select button — enters multi-select mode */}
          <TouchableOpacity
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
            onPress={() => enterSelection()}
          >
            <Text style={styles.iconBtnText}>☑️</Text>
          </TouchableOpacity>

          {/* New button */}
          <TouchableOpacity
            style={[styles.newBtn, { backgroundColor: colors.btnPrimary }]}
            onPress={onNew}
          >
            <Text style={[styles.newBtnText, { color: colors.textPrimary }]}>
              + New
            </Text>
          </TouchableOpacity>
        </View>
      )}
      {/* ── Search bar (smoothly expands below the header) ── */}
      <Animated.View
        style={{
          height: searchBarAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, SEARCH_BAR_HEIGHT],
          }),
          opacity: searchBarAnim,
          overflow: "hidden",
          paddingHorizontal: spacing.lg,
        }}
      >
        <View
          style={[
            styles.search,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderCard,
            },
          ]}
        >
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            ref={searchInputRef}
            style={[styles.searchInput, { color: colors.textPrimary }]}
            placeholder="Search songs, lyrics, authors…"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => {
                setSearch("");
                setDebouncedSearch("");
                searchInputRef.current?.focus();
              }}
            >
              <Text style={[styles.searchClear, { color: colors.textFaint }]}>
                ✕
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={openDialPad}
            style={styles.dialPadTrigger}
          >
            <Text style={styles.dialPadTriggerIcon}>🔢</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <DialPad
        visible={dialPadVisible}
        value={search}
        scopeName={selectedAlbum}
        colors={colors}
        onDigit={handleDialDigit}
        onBackspace={handleDialBackspace}
        onClear={handleDialClear}
        onClose={() => setDialPadVisible(false)}
      />
      {/* ── Horizontal album strip (hidden while searching — search is
          intentionally broad across the whole library, not scoped to
          whichever songbook pill was selected; that selection itself is
          untouched underneath and reappears exactly as-is once search
          closes) ── */}
      {!isSearchActive && (
        <View
          style={[
            styles.albumStripWrapper,
            { borderBottomColor: colors.borderSubtle },
          ]}
          onStartShouldSetResponder={() => false}
        >
          <FlatList
            ref={albumStripRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            data={albumStrip}
            keyExtractor={(item) => item.id || "all"}
            contentContainerStyle={styles.albumStripContent}
            onScrollBeginDrag={(e) => {
              swipeStartX.current = e.nativeEvent.contentOffset.x;
            }}
            onScrollEndDrag={(e) => {
              const endX = e.nativeEvent.contentOffset.x;
              const diffX = endX - swipeStartX.current;
              const currentIndex = albumStrip.findIndex((a) =>
                a.id === "all"
                  ? selectedAlbum === null
                  : selectedAlbum === a.title,
              );
              if (diffX > 40) {
                // Scrolled right — go to previous album
                setTransitionDirection("prev");
                const prev = albumStrip[currentIndex - 1];
                if (prev)
                  setSelectedAlbum(prev.id === "all" ? null : prev.title);
              } else if (diffX < -40) {
                // Scrolled left — go to next album
                setTransitionDirection("next");
                const next = albumStrip[currentIndex + 1];
                if (next)
                  setSelectedAlbum(next.id === "all" ? null : next.title);
              }
            }}
            renderItem={({ item }) => {
              const isAll = item.id === "all";
              const isActive = isAll
                ? selectedAlbum === null
                : selectedAlbum === item.title;
              return (
                <TouchableOpacity
                  style={[
                    styles.albumPill,
                    {
                      backgroundColor: isActive
                        ? colors.btnPrimary
                        : colors.bgCard,
                      borderColor: isActive
                        ? colors.accentPurple
                        : colors.borderCard,
                    },
                  ]}
                  onPress={() => setSelectedAlbum(isAll ? null : item.title)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.albumPillIcon}>{item.icon}</Text>
                  <Text
                    style={[
                      styles.albumPillText,
                      {
                        color: isActive
                          ? colors.textPrimary
                          : colors.textSecondary,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}

      {/* ── Song list (browse mode) or search states/results ── */}
      {isSearchActive ? (
        <SearchModeContent
          hasQuery={hasSearchQuery}
          results={searchResults}
          scopeName={selectedAlbum}
          colors={colors}
          onOpen={onOpen}
        />
      ) : (
        <Animated.View style={[styles.listPane, animatedStyle]}>
          <FlatList
            data={filtered}
            extraData={{ selectionMode, selectedIds, pendingAction }}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            // {...swipePan.panHandlers}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing || false}
                onRefresh={onRefresh}
                tintColor={colors.accentPurple}
                colors={[colors.accentPurple]}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyIcon}>🎵</Text>
                <Text
                  style={[styles.emptyTitle, { color: colors.textSecondary }]}
                >
                  {selectedAlbum
                    ? `No songs in "${selectedAlbum}"`
                    : "No songs found"}
                </Text>
                <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
                  {selectedAlbum
                    ? "Add songs to this album or select another."
                    : "Tap New or Browse to add one."}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <SongCard
                song={item}
                colors={colors}
                isFavourite={isFavourite?.(item.id)}
                onOpen={() => onOpen(item)}
                onEdit={() => onEdit(item)}
                onDelete={() => onDelete(item.id)}
                onToggleFavourite={() =>
                  onToggleFavourite && onToggleFavourite(item)
                }
                showToast={showToast}
                personalAlbums={personalAlbums}
                onMoveSong={onMoveSong}
                selectionMode={selectionMode}
                selected={selectedIds.has(item.id)}
                locked={pendingAction !== null && !!item.isFromStore}
                onToggleSelect={() => toggleSelect(item)}
                onLongPress={() =>
                  selectionMode ? toggleSelect(item) : enterSelection(item)
                }
              />
            )}
          />
        </Animated.View>
      )}

      {/* ── Selection action bar ── */}
      {selectionMode && (
        <View
          style={[
            styles.selectionBar,
            {
              backgroundColor: colors.bgSurface,
              borderTopColor: colors.borderCard,
            },
          ]}
        >
          {pendingAction ? (
            <>
              <Text
                style={[styles.selectionBarInfo, { color: colors.textMuted }]}
              >
                {actionableSongs.length === 0
                  ? "Songbook songs can't be moved or deleted — select your own songs."
                  : `${actionableSongs.length} ${actionableSongs.length === 1 ? "song" : "songs"} will be ${pendingAction === "delete" ? "deleted" : "moved"}` +
                    (lockedCount > 0
                      ? ` · ${lockedCount} songbook ${lockedCount === 1 ? "song" : "songs"} locked`
                      : "")}
              </Text>
              <View style={styles.selectionBarRow}>
                <TouchableOpacity
                  style={[
                    styles.selectionBarBtn,
                    {
                      backgroundColor: colors.bgCard,
                      borderColor: colors.borderCard,
                    },
                  ]}
                  onPress={() => setPendingAction(null)}
                  disabled={busy}
                >
                  <Text
                    style={[
                      styles.selectionBarBtnText,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Back
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.selectionBarBtn,
                    pendingAction === "delete"
                      ? {
                          backgroundColor: colors.dangerBg,
                          borderColor: colors.dangerBorder,
                        }
                      : {
                          backgroundColor: colors.btnPrimary,
                          borderColor: colors.accentPurple,
                        },
                    (busy || actionableSongs.length === 0) && styles.dimmed,
                  ]}
                  onPress={
                    pendingAction === "delete"
                      ? handleConfirmDelete
                      : () => setMoveModalVisible(true)
                  }
                  disabled={busy || actionableSongs.length === 0}
                >
                  {busy && busyKind !== "export" ? (
                    <ActivityIndicator
                      size="small"
                      color={
                        pendingAction === "delete"
                          ? colors.danger
                          : colors.textPrimary
                      }
                    />
                  ) : (
                    <Text
                      style={[
                        styles.selectionBarBtnText,
                        {
                          color:
                            pendingAction === "delete"
                              ? colors.danger
                              : colors.textPrimary,
                        },
                      ]}
                    >
                      {pendingAction === "delete"
                        ? `Delete ${actionableSongs.length}`
                        : `Move ${actionableSongs.length}…`}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.selectionBarRow}>
              <TouchableOpacity
                style={[
                  styles.selectionBarBtn,
                  {
                    backgroundColor: colors.btnPrimary,
                    borderColor: colors.accentPurple,
                  },
                  (!hasSelection || busy) && styles.dimmed,
                ]}
                onPress={handleExport}
                disabled={!hasSelection || busy}
              >
                {busyKind === "export" ? (
                  <ActivityIndicator size="small" color={colors.textPrimary} />
                ) : (
                  <Text style={styles.selectionBarBtnIcon}>📄</Text>
                )}
                <Text
                  style={[
                    styles.selectionBarBtnText,
                    { color: colors.textPrimary },
                  ]}
                >
                  {busyKind === "export" ? "Exporting…" : "Export PDF"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.selectionBarBtn,
                  {
                    backgroundColor: colors.bgCard,
                    borderColor: colors.borderCard,
                  },
                  (!hasSelection || busy) && styles.dimmed,
                ]}
                onPress={() => setPendingAction("move")}
                disabled={!hasSelection || busy}
              >
                <Text style={styles.selectionBarBtnIcon}>📁</Text>
                <Text
                  style={[
                    styles.selectionBarBtnText,
                    { color: colors.textPrimary },
                  ]}
                >
                  Move
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.selectionBarBtn,
                  {
                    backgroundColor: colors.bgCard,
                    borderColor: colors.borderCard,
                  },
                  (!hasSelection || busy) && styles.dimmed,
                ]}
                onPress={() => setPendingAction("delete")}
                disabled={!hasSelection || busy}
              >
                <Text style={styles.selectionBarBtnIcon}>🗑️</Text>
                <Text
                  style={[styles.selectionBarBtnText, { color: colors.danger }]}
                >
                  Delete
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Move-destination picker for the whole selection — the same
          sheet a single song's "Move to Album" uses. */}
      <SaveToAlbumModal
        visible={moveModalVisible}
        colors={colors}
        albums={personalAlbums || []}
        title={`Move ${actionableSongs.length} ${actionableSongs.length === 1 ? "song" : "songs"} to...`}
        subtitle="Choose where these songs should live."
        currentLabel="Current"
        lastDestination={moveSourceDestination}
        onSaveWithoutAlbum={() => submitMove({ type: "library" })}
        onSaveToAlbum={(albumId) => submitMove({ type: "album", albumId })}
        onCreateAlbumAndSave={(name, icon) =>
          submitMove({ type: "newAlbum", name, icon })
        }
        onClose={() => setMoveModalVisible(false)}
      />
    </View>
  );
}

// A phone-style number pad for looking a song up by its number
// directly, rather than typing it — same live search underneath (the
// value it edits is just `search`, the same state the text field
// uses), just a faster, deliberate way to enter digits. Scoped exactly
// like typed search: whatever pill is selected when this is open is
// what the number gets matched against.
function DialPad({
  visible,
  value,
  scopeName,
  colors,
  onDigit,
  onBackspace,
  onClear,
  onClose,
}) {
  const insets = useSafeAreaInsets();
  const rows = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["C", "0", "⌫"],
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.dialPadOverlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          style={[
            styles.dialPadSheet,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderCard,
              paddingBottom: spacing.xxl + insets.bottom,
              paddingLeft: spacing.lg + insets.left,
              paddingRight: spacing.lg + insets.right,
            },
          ]}
        >
          <View
            style={[
              styles.dialPadHandle,
              { backgroundColor: colors.borderCard },
            ]}
          />
          <Text style={[styles.dialPadScope, { color: colors.textMuted }]}>
            {scopeName ? `Dialing in ${scopeName}` : "Dialing in All Songs"}
          </Text>

          <View
            style={[
              styles.dialDisplay,
              {
                backgroundColor: colors.bgHover,
                borderColor: colors.borderCard,
              },
            ]}
          >
            <Text
              style={[styles.dialDisplayText, { color: colors.textPrimary }]}
            >
              {value || "—"}
            </Text>
          </View>

          {rows.map((row, i) => (
            <View key={i} style={styles.dialRow}>
              {row.map((key) => {
                const isAction = key === "C" || key === "⌫";
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.dialBtn,
                      {
                        backgroundColor: isAction
                          ? colors.bgHover
                          : colors.bgCard,
                        borderColor: colors.borderCard,
                      },
                    ]}
                    onPress={() => {
                      if (key === "C") onClear();
                      else if (key === "⌫") onBackspace();
                      else onDigit(key);
                    }}
                    onLongPress={key === "⌫" ? onClear : undefined}
                  >
                    <Text
                      style={[
                        styles.dialBtnText,
                        {
                          color: isAction
                            ? colors.textMuted
                            : colors.textPrimary,
                        },
                      ]}
                    >
                      {key}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}

          <TouchableOpacity
            style={[styles.dialDoneBtn, { backgroundColor: colors.btnPrimary }]}
            onPress={onClose}
          >
            <Text
              style={[styles.dialDoneBtnText, { color: colors.textPrimary }]}
            >
              Done
            </Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

function SearchModeContent({ hasQuery, results, scopeName, colors, onOpen }) {
  if (!hasQuery) {
    return (
      <View style={styles.searchStateBox}>
        <Text style={styles.searchStateIcon}>🎵</Text>
        <Text
          style={[styles.searchStateTitle, { color: colors.textSecondary }]}
        >
          {scopeName ? `Search in ${scopeName}` : "Search your songs"}
        </Text>
        <Text style={[styles.searchStateDesc, { color: colors.textMuted }]}>
          {scopeName
            ? `Searching only "${scopeName}" — select "All Songs" to search everywhere.`
            : "Search by title, lyrics, author, tag, or songbook."}
        </Text>
      </View>
    );
  }

  if (results.length === 0) {
    return (
      <View style={styles.searchStateBox}>
        <Text style={styles.searchStateIcon}>🔍</Text>
        <Text
          style={[styles.searchStateTitle, { color: colors.textSecondary }]}
        >
          {scopeName ? `No songs found in ${scopeName}` : "No songs found"}
        </Text>
        <Text style={[styles.searchStateDesc, { color: colors.textMuted }]}>
          {scopeName
            ? `Try another title, lyric, author, or number — or select "All Songs" to search everywhere.`
            : "Try another title, lyric, author, tag, or songbook."}
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={results}
      keyExtractor={(item) => item.song.id}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <SearchResultCard
          result={item}
          colors={colors}
          onOpen={() => onOpen(item.song)}
        />
      )}
    />
  );
}

function HighlightedSnippet({ snippet, colors }) {
  const { text, matchStart, matchLength } = snippet;
  const before = text.slice(0, matchStart);
  const match = text.slice(matchStart, matchStart + matchLength);
  const after = text.slice(matchStart + matchLength);
  return (
    <Text
      style={[styles.resultSnippet, { color: colors.textMuted }]}
      numberOfLines={2}
    >
      {before}
      <Text style={{ color: colors.accentPurple, fontWeight: "700" }}>
        {match}
      </Text>
      {after}
    </Text>
  );
}

function SearchResultCard({ result, colors, onOpen }) {
  const { song, matchLabel, snippet } = result;
  const songbookName = song.albumTitle || song.songbookName;

  return (
    <TouchableOpacity
      style={[
        styles.resultCard,
        { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
      ]}
      onPress={onOpen}
      activeOpacity={0.8}
    >
      <Text
        style={[styles.resultTitle, { color: colors.accentPurpleBright }]}
        numberOfLines={1}
      >
        {song.title}
      </Text>
      {!!song.artist && (
        <Text
          style={[styles.resultAuthor, { color: colors.textSecondary }]}
          numberOfLines={1}
        >
          {song.artist}
        </Text>
      )}
      {!!songbookName && (
        <Text
          style={[styles.resultSongbook, { color: colors.textFaint }]}
          numberOfLines={1}
        >
          {songbookName}
        </Text>
      )}
      {snippet ? (
        <HighlightedSnippet snippet={snippet} colors={colors} />
      ) : (
        matchLabel && (
          <Text style={[styles.matchLabel, { color: colors.accentPurple }]}>
            {matchLabel}
          </Text>
        )
      )}
    </TouchableOpacity>
  );
}

function getLyricPreview(song) {
  const sections = song.sections || [];
  const hasText = (s) => (s.text || "").trim().length > 0;

  // Prefer the chorus — it's usually the most recognizable/singable part
  // of a song. Fall back to the first non-empty section for songs that
  // don't have one (e.g. verse-only hymns, spoken readings).
  const chorus = sections.find(
    (s) => (s.type || "").toLowerCase() === "chorus" && hasText(s),
  );
  const section = chorus || sections.find(hasText);
  if (!section) return "";

  return section.text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join("\n");
}

// The right-hand control on a card while selecting: an empty/filled
// circle, or a lock for songbook songs while a move/delete is pending.
function SelectCheckbox({ selected, locked, colors }) {
  if (locked) {
    return (
      <View
        style={[
          styles.checkbox,
          { borderColor: colors.borderCard, backgroundColor: colors.bgHover },
        ]}
      >
        <Text style={styles.lockIcon}>🔒</Text>
      </View>
    );
  }
  return (
    <View
      style={[
        styles.checkbox,
        {
          borderColor: selected ? colors.accentPurple : colors.borderCard,
          backgroundColor: selected ? colors.btnPrimary : "transparent",
        },
      ]}
    >
      {selected && (
        <Text style={[styles.checkMark, { color: colors.textPrimary }]}>✓</Text>
      )}
    </View>
  );
}

function SongCard({
  song,
  colors,
  isFavourite,
  onOpen,
  onEdit,
  onDelete,
  onToggleFavourite,
  showToast,
  personalAlbums,
  onMoveSong,
  selectionMode,
  selected,
  locked,
  onToggleSelect,
  onLongPress,
}) {
  const [menuVisible, setMenuVisible] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [moveModalVisible, setMoveModalVisible] = useState(false);
  const [showVerseLabels, setShowVerseLabels] = useState(true);
  const types = uniqueTypes(song.sections);

  useEffect(() => {
    let active = true;
    loadLyricsViewSettings().then((settings) => {
      if (active) setShowVerseLabels(settings.showVerseLabels);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = () => {
    setMenuVisible(false);
    setTimeout(() => {
      Alert.alert(
        "Delete Song",
        `Delete "${song.title}"? This cannot be undone.`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: onDelete },
        ],
      );
    }, 300);
  };

  const handleEdit = () => {
    setMenuVisible(false);
    setTimeout(() => onEdit(), 300);
  };

  const handlePreview = () => {
    setMenuVisible(false);
    setTimeout(() => setPreviewVisible(true), 300);
  };

  const handleCopySong = () => {
    setMenuVisible(false);
    Clipboard.setString(buildSongText(song));
    showToast?.("Entire song copied to clipboard.");
  };

  const handleShare = () => {
    setMenuVisible(false);
    const message = buildShareText(song);
    setTimeout(() => {
      Share.share({ message, title: song.title }).catch(() => {});
    }, 300);
  };

  const handleMoveToAlbum = () => {
    setMenuVisible(false);
    setTimeout(() => setMoveModalVisible(true), 300);
  };

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor:
            selectionMode && selected && !locked
              ? colors.bgHover
              : colors.bgCard,
          borderColor:
            selectionMode && selected && !locked
              ? colors.accentPurple
              : colors.borderCard,
          opacity: locked ? 0.45 : 1,
        },
      ]}
      onPress={selectionMode ? onToggleSelect : onOpen}
      onLongPress={onLongPress}
      activeOpacity={0.8}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.numBox, { backgroundColor: colors.bgHover }]}>
          <Text style={[styles.numText, { color: colors.accentPurple }]}>
            {song.libraryNumber}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={[styles.title, { color: colors.accentPurpleBright }]}
            numberOfLines={1}
          >
            {song.title}
          </Text>
          <Text
            style={[styles.artist, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {song.artist || "Unknown Artist"}
          </Text>
          <View style={styles.badges}>
            {types.slice(0, 2).map((s) => (
              <SectionPill key={s.type} type={s.type} label={s.type} />
            ))}
            {types.length > 2 && (
              <Text style={[styles.count, { color: colors.textFaint }]}>
                +{types.length - 2}
              </Text>
            )}
            <Text style={[styles.count, { color: colors.textFaint }]}>
              {song.sections.length} sections
            </Text>
          </View>
        </View>

        {/* Right side: checkbox while selecting, normal actions otherwise */}
        {selectionMode ? (
          <SelectCheckbox selected={selected} locked={locked} colors={colors} />
        ) : (
          <View style={styles.actions}>
            <TouchableOpacity
              onPress={onToggleFavourite}
              style={styles.actionBtn}
            >
              <Text style={styles.actionIcon}>{isFavourite ? "❤️" : "🤍"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setMenuVisible(true)}
              style={styles.actionBtn}
            >
              <Text style={[styles.dotsIcon, { color: colors.textMuted }]}>
                ⋮
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Lyric preview — always rendered (even empty) at a fixed height so
          this row never changes the card's fixed height depending on how
          much content a song has. Capped to 2 lines. */}
      <Text
        style={[styles.lyricPreview, { color: colors.textSecondary }]}
        numberOfLines={2}
      >
        {locked
          ? "🔒 Songbook songs can't be moved or deleted."
          : getLyricPreview(song)}
      </Text>

      {/* 3 dots menu */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          <View
            style={[
              styles.menuBox,
              {
                backgroundColor: colors.bgSurface,
                borderColor: colors.borderCard,
              },
            ]}
          >
            <Text
              style={[styles.menuSongTitle, { color: colors.textMuted }]}
              numberOfLines={1}
            >
              {song.title}
            </Text>

            <View
              style={[
                styles.menuDivider,
                { backgroundColor: colors.borderCard },
              ]}
            />

            <TouchableOpacity style={styles.menuItem} onPress={handleEdit}>
              <Text style={styles.menuItemIcon}>✏️</Text>
              <Text
                style={[styles.menuItemText, { color: colors.textPrimary }]}
              >
                Edit Song
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={handlePreview}>
              <Text style={styles.menuItemIcon}>👁️</Text>
              <Text
                style={[styles.menuItemText, { color: colors.textPrimary }]}
              >
                Preview Full Song
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={handleCopySong}>
              <Text style={styles.menuItemIcon}>📄</Text>
              <Text
                style={[styles.menuItemText, { color: colors.textPrimary }]}
              >
                Copy Song
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={handleShare}>
              <Text style={styles.menuItemIcon}>📤</Text>
              <Text
                style={[styles.menuItemText, { color: colors.textPrimary }]}
              >
                Share Song
              </Text>
            </TouchableOpacity>

            {/* Moving only makes sense for a person's own songs — a
                downloaded songbook song lives in that songbook, not in
                a movable personal collection. */}
            {!song.isFromStore && onMoveSong && (
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleMoveToAlbum}
              >
                <Text style={styles.menuItemIcon}>📁</Text>
                <Text
                  style={[styles.menuItemText, { color: colors.textPrimary }]}
                >
                  Move to Album
                </Text>
              </TouchableOpacity>
            )}

            {/* Deleting only makes sense for a person's own songs — a
                downloaded songbook song lives in that songbook; it
                comes back on its own if the songbook is ever
                re-downloaded or updated, so there's nothing here to
                delete. */}
            {!song.isFromStore && (
              <>
                <View
                  style={[
                    styles.menuDivider,
                    { backgroundColor: colors.borderCard },
                  ]}
                />
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={handleDelete}
                >
                  <Text style={styles.menuItemIcon}>🗑️</Text>
                  <Text style={[styles.menuItemText, { color: colors.danger }]}>
                    Delete Song
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <View
              style={[
                styles.menuDivider,
                { backgroundColor: colors.borderCard },
              ]}
            />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => setMenuVisible(false)}
            >
              <Text
                style={[
                  styles.menuItemText,
                  {
                    color: colors.textMuted,
                    textAlign: "center",
                  },
                ]}
              >
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <SongPreviewModal
        visible={previewVisible}
        song={song}
        showVerseLabels={showVerseLabels}
        onClose={() => setPreviewVisible(false)}
        colors={colors}
      />

      {/* Reusing SaveToAlbumModal as a move-destination picker — it's
          already "pick Library or an album, or create a new one",
          which is exactly what moving a song needs too. The only
          difference from its original new-song-save use is what
          "last used" means here: the song's CURRENT location, not a
          globally remembered destination, so the picker highlights
          where it already lives. */}
      {onMoveSong && (
        <SaveToAlbumModal
          visible={moveModalVisible}
          colors={colors}
          albums={personalAlbums || []}
          title={`Move "${song.title}" to...`}
          subtitle="Choose where this song should live."
          currentLabel="Current"
          lastDestination={
            song.albumId
              ? { type: "album", albumId: song.albumId }
              : { type: "library" }
          }
          onSaveWithoutAlbum={() => {
            onMoveSong(song, { type: "library" });
            setMoveModalVisible(false);
          }}
          onSaveToAlbum={(albumId) => {
            onMoveSong(song, { type: "album", albumId });
            setMoveModalVisible(false);
          }}
          onCreateAlbumAndSave={(name, icon) => {
            onMoveSong(song, { type: "newAlbum", name, icon });
            setMoveModalVisible(false);
          }}
          onClose={() => setMoveModalVisible(false)}
        />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: 10,
    borderBottomWidth: 0.5,
  },
  topBarTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 0.5,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnText: { fontSize: 16 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 10,
    height: SEARCH_BAR_HEIGHT - 18,
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, padding: 0, height: "100%" },
  searchClear: { fontSize: 13, padding: 4, marginLeft: 6 },
  dialPadTrigger: { padding: 4, marginLeft: 6 },
  dialPadTriggerIcon: { fontSize: 16 },

  dialPadOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  dialPadSheet: {
    width: "100%",
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 0.5,
    borderBottomWidth: 0,
    paddingTop: spacing.sm,
  },
  dialPadHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: spacing.sm,
  },
  dialPadScope: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 10,
  },
  dialDisplay: {
    borderWidth: 0.5,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  dialDisplayText: { fontSize: 28, fontWeight: "700", letterSpacing: 2 },
  dialRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  dialBtn: {
    flex: 1,
    marginHorizontal: 6,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 0.5,
    alignItems: "center",
    justifyContent: "center",
  },
  dialBtnText: { fontSize: 20, fontWeight: "700" },
  dialDoneBtn: {
    borderRadius: radius.sm,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  dialDoneBtnText: { fontSize: 14, fontWeight: "700" },
  albumStripWrapper: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 0.5,
  },
  albumStripContent: {
    paddingHorizontal: spacing.lg,
    gap: 8,
  },
  albumPill: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 0.5,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 5,
    maxWidth: 150,
  },
  albumPillIcon: { fontSize: 13 },
  albumPillText: { fontSize: 12, fontWeight: "600" },

  listPane: { flex: 1 },
  list: { padding: spacing.lg, paddingTop: spacing.sm },

  searchStateBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    paddingBottom: 60,
  },
  searchStateIcon: { fontSize: 36, marginBottom: 12 },
  searchStateTitle: { fontSize: 15, fontWeight: "700", marginBottom: 6 },
  searchStateDesc: { fontSize: 13, textAlign: "center", lineHeight: 19 },

  resultCard: {
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  resultTitle: { fontSize: 15, fontWeight: "700" },
  resultAuthor: { fontSize: 13, marginTop: 2 },
  resultSongbook: { fontSize: 11, marginTop: 2 },
  resultSnippet: { fontSize: 12, marginTop: 6, lineHeight: 17 },
  matchLabel: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 6,
  },
  // empty: { textAlign: "center", marginTop: 40, fontSize: 14 },
  emptyBox: { alignItems: "center", paddingVertical: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
  emptyDesc: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  card: {
    height: 134,
    borderWidth: 0.5,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    marginBottom: spacing.sm,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  numBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  numText: { fontSize: 13, fontWeight: "700" },
  title: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
  artist: { fontSize: 12, marginBottom: spacing.sm },
  badges: {
    flexDirection: "row",
    flexWrap: "nowrap",
    alignItems: "center",
    gap: 4,
  },
  count: { fontSize: 11, marginLeft: 4 },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginLeft: 8,
  },
  actionBtn: { padding: 4 },
  actionIcon: { fontSize: 18 },
  actionIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnText: { fontSize: 15 },
  lyricPreview: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 8,
    height: 32,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  menuBox: {
    width: 280,
    borderRadius: radius.lg,
    borderWidth: 0.5,
    paddingVertical: 8,
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  menuSongTitle: { fontSize: 12, paddingHorizontal: 20, paddingVertical: 8 },
  menuDivider: { height: 0.5, marginVertical: 4 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 12,
  },
  menuItemIcon: { fontSize: 18 },
  menuItemText: { fontSize: 15 },

  themeBtnText: { fontSize: 14 },
  autoText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  newBtn: { borderRadius: 8, paddingVertical: 7, paddingHorizontal: 12 },
  newBtnText: { fontSize: 12, fontWeight: "700" },

  // ── Multi-select ──
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  checkMark: { fontSize: 14, fontWeight: "800" },
  lockIcon: { fontSize: 12 },
  selectionBar: {
    borderTopWidth: 0.5,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  selectionBarInfo: {
    fontSize: 12,
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 17,
  },
  selectionBarRow: { flexDirection: "row", gap: 8 },
  selectionBarBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingVertical: 11,
  },
  selectionBarBtnIcon: { fontSize: 15 },
  selectionBarBtnText: { fontSize: 13, fontWeight: "700" },
  dimmed: { opacity: 0.4 },
});
