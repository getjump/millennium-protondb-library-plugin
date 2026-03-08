# ProtonDB Badges for Steam Library

A [Millennium](https://steambrew.app) plugin that displays [ProtonDB](https://www.protondb.com) compatibility ratings directly in your Steam desktop library, similar to [protondb-decky](https://github.com/OMGDuke/protondb-decky) on Steam Deck.

![Badge example](https://www.protondb.com/sites/protondb/images/site-logo.svg)

## Features

- Shows a color-coded badge (Native / Platinum / Gold / Silver / Bronze / Borked) on the game header
- Clicking the badge opens the ProtonDB page for that game
- Caches results for 1 hour to minimize API requests
- Automatically updates when navigating between games

## Installation

1. Install [Millennium](https://steambrew.app) if you haven't already
2. Copy the plugin to the Millennium plugins directory:
   ```bash
   cp -r . ~/.local/share/millennium/plugins/protondb-library/
   ```
3. Enable `protondb-library` in Millennium settings
4. Restart Steam

## Building from source

```bash
npm install
npm run build
```

The build output goes to `.millennium/Dist/`.

## How it works

The plugin runs in Steam's SharedJSContext and injects a DOM badge into the SP Desktop popup window. It detects game navigation via `MainWindowBrowserManager` route changes and fetches tier data from the ProtonDB API through a Lua backend (since SharedJSContext doesn't allow cross-origin fetch).

### Architecture

```
frontend/index.tsx    - Entry point: navigation detection, DOM badge injection
frontend/protondb.ts  - Backend client via Millennium callable + cache
frontend/styles.ts    - Tier colors and labels
backend/main.lua      - HTTP requests to ProtonDB API (via Millennium http module)
```

## License

MIT
