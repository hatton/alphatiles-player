# Alpha Tiles player

A proof of concept of the [Alpha Tiles](https://github.com/AlphaTiles/AlphaTiles) literacy games
as a web player. Alpha Tiles today generates one Android app per language from Java code plus that
language's word list, pictures and audio. This repo plays the same games, from the same language
files, in a web browser.

**Try it:** https://alphatiles-player-demo.john-hatton-sil.workers.dev
(its "About this prototype" page explains the idea for someone who knows the Android app).

A host app (a web page, an Android WebView, Electron) puts the player's HTML page in an iframe,
gives it a language bundle and a game, and listens for events. The host owns the menu, the player
profiles and the saved points.

## Status

This is a prototype, built by AI agents porting from the Java source. The port was then compared
with the Android app running in an emulator, as described below, so far as that went.

- All 17 games are ported, at every challenge level that the two sample languages use, in tile
  mode and syllable mode.
- After every twelfth tracker the player does what the language's "After 12 checked trackers"
  setting says. With the setting that both sample languages use, it shows the celebration, and the
  demo then opens the next game that does not have twelve trackers yet.
- What is missing is listed under "Still to do" below.

### What was compared with the Android app

- How the games look when they open: at least one door of each of the 17 games, 54 of the 206 doors
  of the two languages, on one screen size (1080 x 1920).
- How the games behave: Brazil, Chile, China, Colombia, Ecuador, Georgia, Italy, Mexico, Myanmar,
  Peru, Thailand and UnitedStates were each played in the app to the end of at least one round.
- The celebration: a recording of the app gave its look, its timing and what follows it.

### Intended differences from the Android app

- Buttons react to the pointer. They lift under a mouse, sink when pressed, and show an outline
  when the keyboard reaches them. In the Android app, the tiles and pictures of a game do not react
  to a press. When nothing is pressed the two look the same.
- Japan is laid out for a phone on its side, as in the app, only where the player's window is wider
  than it is high. In an upright window it has a layout of its own, because a web page cannot turn
  the phone.
- Two sounds never overlap. In a few places the app starts a sound before the last one has ended.
- Some faults of the app are left out, such as the empty last page that Malaysia and Sudan show
  when the list fills its pages exactly.

### Still to do

In the player:

- Right-to-left layouts are not implemented yet. The shared layout code has a start toward mirroring
  (`rtl` in `Stage.tsx`), but no game has been tried in a language that is written from right to left.
- Romania starts at the first letter each time. The app remembers where the learner was.
- Japan gives a tile a new color when the learner takes a join apart in the app. In the player the
  tile keeps its color.

Comparing with the Android app:

- Romania, Sudan and Malaysia have not been played in the app, and Iraq and Japan only in part, so
  their behavior comes from the Java source.
- The finished round of China, Colombia, Chile, Myanmar and Japan has not been set beside the app's.
- The opening screens of the other 152 doors have not been compared. Most are Thailand doors, which
  share a few layouts.
- Only one screen size was compared.

Around the player:

- The About, Share and Resources screens of the app.
- The app's analytics.
- The settings that concern the app as a whole: "Number of avatars" (the demo always offers 12
  players) and "Days until expiration".
- An app for phones that is built around the player. The demo is a web page.

## What is in the repo

- `packages/player` is the npm package `alphatiles-player` (not published): the built player page
  (`dist/alphatiles-player.htm` with its JS and CSS) and the converter that turns an Android
  language-assets folder into a bundle. The player uses React inside; a host never sees that.
  `packages/player/GAME-AUTHORING.md` tells how to add a game.
- `packages/demo` is a demo host app: choose a language, choose a player, choose a game from the
  doors menu, play it. It can also open an Android language-assets folder from your disk and
  convert it in the browser.
- `scripts/setup-packs.mjs` clones the sample languages and converts them.
  `scripts/build-site.mjs` assembles the static site that is deployed to Cloudflare.
- `language-assets/` (gitignored) is a clone of
  https://github.com/AlphaTiles/PublicLanguageAssets, and `bundles/` (gitignored) holds the
  converted bundles. Both are made by `pnpm setup-packs`. No language data is in this repo.

## Running the demo

Needs Node 24 and pnpm.

```
pnpm install
pnpm setup-packs     # clones the sample language assets and converts them to bundles/
pnpm demo            # builds the player, then serves the demo at http://localhost:5190
```

## Tests

```
pnpm test                                             # unit tests of both packages
pnpm exec playwright install chromium                 # once
pnpm exec playwright test -c packages/player/playwright.config.ts
node e2e/demo-doors.mjs http://localhost:5190 <outDir> English 3 59 64 69 80 88
node e2e/demo-celebration.mjs http://localhost:5190 <outDir>
```

The last two commands need the demo running. `demo-doors.mjs` opens the listed doors in the demo and
reports whether each game started in the player and returned to the menu. `demo-celebration.mjs`
plays a door through its twelfth tracker and checks the celebration and the door that opens next.

## Deploying the demo

```
pnpm build-site      # builds both packages into site/, with each bundle under Cloudflare's 25 MiB file limit
npx wrangler deploy  # static assets only, configured in wrangler.jsonc
```

`build-site` re-encodes the PNG images of a bundle that is over the limit; the bundles in
`bundles/` are left as they are.

## Origin of the code and assets

The game rules are ported from the Java source of https://github.com/AlphaTiles/AlphaTiles, and
the UI images and sounds under `packages/player/src/assets`, `packages/player/src/games/*/` and
`packages/demo/public/ui` are copied from it. That repo is under the MIT license.

## License

MIT; see `LICENSE`. It keeps the copyright notice of the Alpha Tiles repo, because this repo
contains work derived from it. The sample language packs are not part of this repo and are not
covered by this license.

## The language bundle (`<id>.alphatiles`)

A bundle is a zip file that holds data and assets and no code:

```
pack.json
images/<name>.png
audio/<name>.mp3
fonts/<file>.ttf
```

`pack.json`:

```jsonc
{
  "formatVersion": 1,
  "id": "engEnglish4",
  // Each aa_<table>.txt of the Android assets, as rows of cells. Row 0 is the header row.
  // Lines are split on \r?\n, cells on tab; lines that are entirely empty are dropped.
  // The table key is the file name without "aa_" and ".txt".
  "tables": {
    "colors": [["Game Color Number", "Color Name", "Hex Code"], ["0", "themePurple", "#9C27B0"]],
    "games": [], "gametiles": [], "keyboard": [], "langinfo": [], "names": [], "notes": [],
    "resources": [], "settings": [], "share": [], "syllables": [], "wordlist": []
  },
  // Android resource name (file name without extension) to path in the zip.
  "images": { "zz_avatar01": "images/zz_avatar01.png" },
  "audio": { "zz_correct": "audio/zz_correct.mp3" },
  "fonts": { "charissil_r": "fonts/charissil_r.ttf" }
}
```

The converter (`alphatiles-player/converter`) is a pure function that runs in Node and in a
browser:

```ts
convertAndroidPack(files: Map<string, Uint8Array>, options: { id: string }): Uint8Array
```

The keys of `files` are paths relative to the language folder, with forward slashes, such as
`res/raw/aa_games.txt` and `res/drawable-xhdpi/apple.png`. When an image exists at several
densities, the converter takes one, preferring `drawable-xhdpi`, then `xxhdpi`, `xxxhdpi`, `hdpi`,
`drawable`, `mdpi`, `ldpi`. The CLI is
`pnpm -C packages/player exec tsx bin/alphatiles-convert.ts <languageFolder> <out.alphatiles>`.

## Embedding the player

Load `alphatiles-player.htm` in an iframe. URL parameters:

| Parameter | Meaning |
|---|---|
| `bundle` | URL of the `.alphatiles` file (required; a `blob:` URL works) |
| `country` | The game to play, as in the Country column of `aa_games.txt` (`Peru`, `Mexico`, …). When absent, the player loads the bundle, posts `ready` and waits for a `startGame` message. |
| `challengeLevel` | The ChallengeLevel column (default `1`) |
| `syllableGame` | The SyllOrTile column, `T` or `S` (default `T`) |
| `stage` | The StagesIncluded column; `-` means 1 (default `1`) |
| `gameNumber` | 1-based row of the game in `aa_games.txt` (default `1`) |
| `color` | The Color column: an index into the colors table (default `0`) |
| `points` | The points this player has earned in this game so far (default `0`); the top row shows them |
| `trackerCount` | The trackers this player has filled in this game so far (default `0`) |

The player posts messages to `window.parent`. Each is
`{ source: "alphatiles-player", type, ...fields }`:

| `type` | Fields | When |
|---|---|---|
| `ready` | `packId` | The bundle has loaded |
| `gameStarted` | `country`, `challengeLevel`, `gameNumber` | A game is on screen |
| `answer` | `correct: boolean` | The player gave an answer that a game scores |
| `progress` | `points`, `trackerCount`, `pointsDelta` | Points or trackers changed |
| `trackersComplete` | `trackerCount` | The player filled the 12th tracker |
| `nextGame` | `gameNumber` | The celebration is over, and the host should open the next game. `gameNumber` is the game that was just played. |
| `exit` | | The player pressed the button that returns to the games menu |
| `error` | `message` | The bundle or the game could not load |

The host may post `{ target: "alphatiles-player", type: "startGame", country, challengeLevel,
syllableGame, stage, gameNumber, color, points, trackerCount }` to the iframe to start another
game without reloading the bundle.
