# LyricaVault

A React Native / Expo mobile app for reading worship lyrics offline.

## Features

- Offline songbook library with fast, ranked search
- Songbook store with incremental updates
- Albums and favourites for your own collection
- Customisable reading appearance (themes, colours, gradients, background images)
- Export songs to PDF
- Backed by Supabase for content delivery

## Getting started

```bash
npm install
npx expo start
```

Create a `.env` file for your Supabase credentials (this file is git-ignored).

## Building

```bash
npx eas-cli build --platform android
```

## License

See [LICENSE](LICENSE).
