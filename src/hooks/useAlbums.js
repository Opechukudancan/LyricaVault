import { useState, useEffect, useCallback } from "react";
import { generateId } from "../utils";
import {
  initPersonalDatabase,
  getPersonalAlbums,
  createPersonalAlbum,
  deletePersonalAlbum,
  savePersonalSong,
  deletePersonalSong,
} from "../personalDatabase";

// Note: this hook used to also support "downloading" a fixed catalogue
// of built-in songbooks into My Albums (see the old CATALOGUE constant
// in src/constants/albums.js). That's gone — the Supabase-backed
// Songbook Store is the real, server-managed equivalent now, so a
// hardcoded list baked into the app binary was pure redundancy.
export function useAlbums() {
  const [myAlbums, setMyAlbums] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await initPersonalDatabase();
        const albums = await getPersonalAlbums();
        setMyAlbums(albums);
      } catch (err) {
        console.log("Personal albums load error:", err.message);
        setMyAlbums([]);
      }
      setLoaded(true);
    })();
  }, []);

  const createAlbum = useCallback((title, description, icon = "📖") => {
    const newAlbum = {
      id: generateId(),
      title,
      description,
      icon,
      songs: [],
      isCustom: true,
      isDownloaded: true,
    };
    setMyAlbums((prev) => [...prev, newAlbum]);
    createPersonalAlbum(newAlbum).catch((err) =>
      console.log("Create album error:", err.message),
    );
    return newAlbum;
  }, []);

  const deleteAlbum = useCallback((albumId) => {
    setMyAlbums((prev) => prev.filter((a) => a.id !== albumId));
    deletePersonalAlbum(albumId).catch((err) =>
      console.log("Delete album error:", err.message),
    );
  }, []);

  const addSongToAlbum = useCallback((albumId, song) => {
    const newSong = { ...song, id: generateId() };
    setMyAlbums((prev) =>
      prev.map((a) =>
        a.id === albumId ? { ...a, songs: [...a.songs, newSong] } : a,
      ),
    );
    savePersonalSong(newSong, albumId).catch((err) =>
      console.log("Add song to album error:", err.message),
    );
  }, []);

  const updateSongInAlbum = useCallback((albumId, updatedSong) => {
    setMyAlbums((prev) =>
      prev.map((a) =>
        a.id === albumId
          ? {
              ...a,
              songs: a.songs.map((s) =>
                s.id === updatedSong.id ? updatedSong : s,
              ),
            }
          : a,
      ),
    );
    savePersonalSong(updatedSong, albumId).catch((err) =>
      console.log("Update song in album error:", err.message),
    );
  }, []);

  const deleteSongFromAlbum = useCallback((albumId, songId) => {
    setMyAlbums((prev) =>
      prev.map((a) =>
        a.id === albumId
          ? { ...a, songs: a.songs.filter((s) => s.id !== songId) }
          : a,
      ),
    );
    deletePersonalSong(songId).catch((err) =>
      console.log("Delete song from album error:", err.message),
    );
  }, []);

  const getAllAlbumSongs = useCallback(() => {
    return myAlbums.flatMap((a) =>
      a.songs.map((s) => ({ ...s, albumId: a.id, albumTitle: a.title })),
    );
  }, [myAlbums]);

  // App.js destructures `reload` from this hook (after moving songs and
  // after bulk delete/move) — it just wasn't being returned. Re-reads
  // every personal album + its songs straight from SQLite.
  const reload = useCallback(async () => {
    try {
      await initPersonalDatabase();
      setMyAlbums(await getPersonalAlbums());
    } catch (err) {
      console.log("Personal albums reload error:", err.message);
    }
  }, []);

  return {
    myAlbums,
    loaded,
    reload,
    createAlbum,
    deleteAlbum,
    addSongToAlbum,
    updateSongInAlbum,
    deleteSongFromAlbum,
    getAllAlbumSongs,
  };
}
