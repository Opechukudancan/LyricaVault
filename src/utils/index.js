export const generateId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);

export const makeSection = (type = "verse", label = "Verse 1") => ({
  id: generateId(),
  type,
  label,
  text: "",
});

export const makeBlankSong = () => ({
  id: generateId(),
  title: "",
  artist: "",
  keywords: [],
  sections: [makeSection("verse", "Verse 1")],
});

export const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

export const parseKeywords = (raw) =>
  raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

export const filterSongs = (songs, query) => {
  const q = query.toLowerCase().trim();
  if (!q) return songs;
  return songs.filter(
    (s) =>
      s.title.toLowerCase().includes(q) ||
      s.artist?.toLowerCase().includes(q) ||
      s.keywords?.some((k) => k.toLowerCase().includes(q)),
  );
};

export const swapItems = (arr, i, j) => {
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

export const nextLabel = (sections, type) => {
  const count = sections.filter((s) => s.type === type).length;
  const cap = type.charAt(0).toUpperCase() + type.slice(1);
  return count === 0 ? cap : `${cap} ${count + 1}`;
};

export const uniqueTypes = (sections) =>
  sections.filter((s, i, a) => a.findIndex((x) => x.type === s.type) === i);
