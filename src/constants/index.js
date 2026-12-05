// STORAGE_KEY ("lyricavault_songs_v1") used to live here as the
// AsyncStorage key for personal songs. Personal songs now live in
// src/personalDatabase.js (SQLite) instead — that old key only survives
// as the one-time migration source, hardcoded directly in
// personalDatabase.js rather than re-exported from here.

export const SECTION_TYPES = ["verse", "chorus", "bridge"];

export const SAMPLE_SONGS = [
  {
    id: "sample_1",
    title: "Amazing Grace",
    artist: "John Newton",
    keywords: ["grace", "amazing", "saved", "faith"],
    sections: [
      {
        id: "s1a",
        type: "verse",
        label: "Verse 1",
        text: "Amazing grace, how sweet the sound\nThat saved a wretch like me\nI once was lost, but now am found\nWas blind, but now I see",
      },
      {
        id: "s1b",
        type: "chorus",
        label: "Chorus",
        text: "How precious did that grace appear\nThe hour I first believed\nThrough many dangers, toils and snares\nI have already come",
      },
      {
        id: "s1c",
        type: "verse",
        label: "Verse 2",
        text: "Twas grace that taught my heart to fear\nAnd grace my fears relieved\nHow precious did that grace appear\nThe hour I first believed",
      },
      {
        id: "s1d",
        type: "chorus",
        label: "Chorus",
        text: "How precious did that grace appear\nThe hour I first believed\nThrough many dangers, toils and snares\nI have already come",
      },
      {
        id: "s1e",
        type: "verse",
        label: "Verse 3",
        text: "When we've been there ten thousand years\nBright shining as the sun\nWe've no less days to sing God's praise\nThan when we first begun",
      },
    ],
  },
  {
    id: "sample_2",
    title: "How Great Thou Art",
    artist: "Carl Boberg",
    keywords: ["great", "lord", "nature", "soul"],
    sections: [
      {
        id: "s2a",
        type: "verse",
        label: "Verse 1",
        text: "O Lord my God, when I in awesome wonder\nConsider all the works Thy hand hath made\nI see the stars, I hear the rolling thunder\nThy power throughout the universe displayed",
      },
      {
        id: "s2b",
        type: "chorus",
        label: "Chorus",
        text: "Then sings my soul, my Savior God to Thee\nHow great Thou art, how great Thou art\nThen sings my soul, my Savior God to Thee\nHow great Thou art, how great Thou art",
      },
      {
        id: "s2c",
        type: "verse",
        label: "Verse 2",
        text: "When through the woods and forest glades I wander\nAnd hear the birds sing sweetly in the trees\nWhen I look down from lofty mountain grandeur\nAnd hear the brook and feel the gentle breeze",
      },
      {
        id: "s2d",
        type: "chorus",
        label: "Chorus",
        text: "Then sings my soul, my Savior God to Thee\nHow great Thou art, how great Thou art\nThen sings my soul, my Savior God to Thee\nHow great Thou art, how great Thou art",
      },
    ],
  },
];
