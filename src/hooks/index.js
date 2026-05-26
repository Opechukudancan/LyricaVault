import { useState, useEffect, useCallback, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { STORAGE_KEY, SAMPLE_SONGS } from "../constants";
import { generateId } from "../utils";

export function useSongs() {
  const [songs, setSongs] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        setSongs(raw ? JSON.parse(raw) : SAMPLE_SONGS);
      } catch {
        setSongs(SAMPLE_SONGS);
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(songs)).catch(() => {});
  }, [songs, loaded]);

  const saveSong = useCallback((song) => {
    setSongs((prev) => {
      const exists = prev.find((s) => s.id === song.id);
      return exists
        ? prev.map((s) => (s.id === song.id ? song : s))
        : [...prev, song];
    });
  }, []);

  const deleteSong = useCallback((id) => {
    setSongs((prev) => prev.filter((s) => s.id !== id));
  }, []);

  return { songs, saveSong, deleteSong, loaded };
}

export function useToast(durationMs = 2500) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const showToast = useCallback(
    (msg, type = "success") => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ msg, type });
      timer.current = setTimeout(() => setToast(null), durationMs);
    },
    [durationMs],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  return { toast, showToast };
}

export function useLyricsBrowse() {
  const [browseInput, setBrowseInput] = useState("");
  const [browseResult, setBrowseResult] = useState(null);
  const [browseLoading, setBrowseLoading] = useState(false);

  const fetchLyrics = useCallback(
    async (onError) => {
      if (!browseInput.trim()) return;
      setBrowseLoading(true);
      setBrowseResult(null);

      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 1000,
            messages: [
              {
                role: "user",
                content: `Extract song lyrics from this URL or text: "${browseInput}".
Return ONLY a JSON object (no markdown, no backticks) with this exact structure:
{
  "title": "Song Title",
  "artist": "Artist Name",
  "keywords": ["word1","word2","word3"],
  "sections": [
    {"type":"verse","label":"Verse 1","text":"line1\\nline2"},
    {"type":"chorus","label":"Chorus","text":"line1\\nline2"}
  ]
}
Types must be "verse", "chorus", or "bridge".
If you cannot extract lyrics, return {"error":"Could not extract lyrics from this source"}.`,
              },
            ],
          }),
        });

        const data = await res.json();
        const raw = data.content?.map((b) => b.text || "").join("") || "";
        const clean = raw.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(clean);

        if (parsed.error) {
          onError(parsed.error, "danger");
        } else {
          setBrowseResult({
            ...parsed,
            id: generateId(),
            sections: parsed.sections.map((s, i) => ({ ...s, id: `br-${i}` })),
          });
        }
      } catch {
        onError(
          "Failed to extract lyrics. Check the URL or paste lyrics text.",
          "danger",
        );
      }

      setBrowseLoading(false);
    },
    [browseInput],
  );

  const clearBrowse = useCallback(() => {
    setBrowseResult(null);
    setBrowseInput("");
  }, []);

  return {
    browseInput,
    setBrowseInput,
    browseResult,
    setBrowseResult,
    browseLoading,
    fetchLyrics,
    clearBrowse,
  };
}
