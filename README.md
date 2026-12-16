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

This is a prototype, built in one session by AI agents porting from the Java source. It was built
without running the Android app beside it, so differences in look, timing and details are to be
expected.

- Six of the 17 games are ported: Thailand, Brazil, Colombia, Peru, Mexico and China, at every
  challenge level that the two sample languages use, in tile mode and syllable mode.
- The other 11 games show as dimmed doors in the demo.
- Not ported: the celebration after 12 trackers, right-to-left mirroring, analytics, and the
  About, Share and Resources screens.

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
```

The last command needs the demo running. It opens the listed doors in the demo and reports
whether each game started in the player and returned to the menu.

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
| `points` | The player's points so far (default `0`) |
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
| `exit` | | The player pressed the button that returns to the games menu |
| `error` | `message` | The bundle or the game could not load |

The host may post `{ target: "alphatiles-player", type: "startGame", country, challengeLevel,
syllableGame, stage, gameNumber, color, points, trackerCount }` to the iframe to start another
game without reloading the bundle.
