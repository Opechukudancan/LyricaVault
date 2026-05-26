import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  Platform,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useSongs, useToast, useLyricsBrowse } from "./src/hooks";
import { Toast } from "./src/components";
import LibraryScreen from "./src/screens/LibraryScreen";
import ViewScreen from "./src/screens/ViewScreen";
import EditScreen from "./src/screens/EditScreen";
import BrowseScreen from "./src/screens/BrowseScreen";
import { colors } from "./src/styles/theme";
import { deepClone, makeBlankSong } from "./src/utils";

const TABS = [
  { key: "library", label: "Library", icon: "🎵" },
  { key: "view", label: "View", icon: "👁" },
  { key: "new", label: "New", icon: "✏️" },
  { key: "browse", label: "Browse", icon: "🌐" },
];

function Main() {
  const { songs, saveSong, deleteSong, loaded } = useSongs();
  const { toast, showToast } = useToast();
  const browse = useLyricsBrowse();

  const [activeTab, setActiveTab] = useState("library");
  const [selectedSong, setSelectedSong] = useState(null);
  const [editSong, setEditSong] = useState(null);

  const openSong = useCallback((song) => {
    setSelectedSong(song);
    setActiveTab("view");
  }, []);

  const startNew = useCallback(() => {
    setEditSong(makeBlankSong());
    setActiveTab("new");
  }, []);

  const startEdit = useCallback((song) => {
    setEditSong(deepClone(song));
    setActiveTab("new");
  }, []);

  const handleTabPress = (key) => {
    if (key === "new") {
      startNew();
      return;
    }
    setActiveTab(key);
  };

  const handleSave = useCallback(
    (song) => {
      saveSong(song);
      showToast("Song saved!");
      setEditSong(null);
      setActiveTab("library");
    },
    [saveSong, showToast],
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
    setActiveTab("library");
  };

  const handleFetch = () => browse.fetchLyrics(showToast);

  const handleImport = () => {
    if (!browse.browseResult) return;
    saveSong(browse.browseResult);
    showToast("Song saved!");
    browse.clearBrowse();
    setActiveTab("library");
  };

  const handleEditFirst = () => {
    if (!browse.browseResult) return;
    setEditSong(deepClone(browse.browseResult));
    browse.clearBrowse();
    setActiveTab("new");
  };

  const renderScreen = () => {
    if (!loaded) {
      return (
        <View style={styles.loading}>
          <Text style={styles.loadingText}>Loading…</Text>
        </View>
      );
    }
    switch (activeTab) {
      case "library":
        return (
          <LibraryScreen
            songs={songs}
            onOpen={openSong}
            onEdit={startEdit}
            onDelete={handleDelete}
            onNew={startNew}
          />
        );
      case "view":
        return <ViewScreen song={selectedSong} />;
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
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar barStyle="light-content" backgroundColor="#0f0f14" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {activeTab !== "library" && (
            <TouchableOpacity
              onPress={() => setActiveTab("library")}
              style={styles.backBtn}
            >
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.appName}>LyricaVault</Text>
            <Text style={styles.appSub}>Offline Song Lyrics</Text>
          </View>
        </View>
      </View>

      {/* Toast notification */}
      <Toast toast={toast} />

      {/* Screen content */}
      <View style={styles.content}>{renderScreen()}</View>

      {/* Bottom tab bar */}
      <View style={styles.tabBar}>
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabBtn}
            onPress={() => handleTabPress(tab.key)}
            activeOpacity={0.7}
          >
            <Text style={styles.tabIcon}>{tab.icon}</Text>
            <Text
              style={[
                styles.tabLabel,
                activeTab === tab.key && styles.tabLabelActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0f0f14" },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: "#1e1b2e",
    backgroundColor: "#0f0f14",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#1e1b2e",
    borderWidth: 0.5,
    borderColor: "#3a3060",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: {
    fontSize: 20,
    color: "#9d8ff0",
    lineHeight: 24,
  },
  appName: {
    fontSize: 22,
    fontWeight: "700",
    color: "#c0b4ff",
    letterSpacing: 0.5,
  },
  appSub: {
    fontSize: 11,
    color: "#5a5370",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginTop: 1,
  },
  content: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { color: "#5a5370", fontSize: 14 },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#0c0b13",
    borderTopWidth: 0.5,
    borderTopColor: "#1e1b2e",
    paddingBottom: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 4,
  },
  tabIcon: { fontSize: 20, marginBottom: 2 },
  tabLabel: {
    fontSize: 10,
    color: "#5a5370",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  tabLabelActive: { color: "#9d8ff0" },
});
