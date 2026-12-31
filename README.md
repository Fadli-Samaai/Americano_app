# Padel Americano Tracker

A mobile-first Progressive Web App (PWA) for organizing Padel Americano & Mexicano tournaments.

## Features

- **4 Tournament Formats**: Americano, Mexicano, Mixed Americano, Team Americano
- **Smart Scheduling**: Minimizes partner/opponent repeats automatically
- **Live Standings**: Real-time leaderboard with W/D/L, points, and +/- differential
- **Offline First**: Works without internet via service worker
- **Installable PWA**: Add to home screen from browser
- **Tiebreaker Engine**: Points -> Wins -> Point Differential -> Head-to-Head
- **Bye Management**: Fair rotation when players % 4 != 0
- **Score Input**: Large tap-friendly score grid

## Install & Run

```bash
npm install
npm run dev
```

## Build for Production

```bash
npm run build
npm run preview
```

## Install as App

1. Open in Chrome/Safari on your phone
2. Tap the browser menu -> "Add to Home Screen" / "Install App"
3. Done - it works offline too!

## Tests

```bash
npm test
```
