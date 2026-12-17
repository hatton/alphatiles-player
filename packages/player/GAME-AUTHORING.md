# Adding a game to the Alpha Tiles player

Port `<Country>.java` from `app/src/main/java/org/alphatilesapps/alphatiles/` of the AlphaTiles repo
(layout in `app/src/main/res/layout/<country>.xml`). Copy the pattern of `src/games/Peru/`.

**Files.** Create only `src/games/<Country>/` (Country exactly as in aa_games.txt): `index.tsx`
default-exports the game component; put choice logic in a pure `<name>.ts` with a `<name>.test.ts`.
The registry finds the folder itself. Most games need no stylesheet, because `useStage` places and
sizes everything. A game that does has a `.css` imported by index.tsx, with class names prefixed by
the country in lower case (see Chile). Keep changes to shared files small.

**Rounds.** The shell owns the top row (game number, level, 12 trackers, points) and the bottom row
(home, instructions, advance arrow). Render one round in a child keyed by `roundNumber`, and build
the round in a `useState(() => ...)` initializer so that it runs once per round:
```tsx
export default function Mexico() { const { roundNumber } = useGame(); return <Round key={roundNumber} />; }
```
When the round is won call `winRound()` (arrow turns blue; pressing it remounts your round).
`nextRound()` starts the next round at once. Never call `chooseWord()` during render outside that initializer.

**`useGame()`** from `src/shell/GameContext.ts` (read that file for the exact types):
- Settings: `lang`, `country`, `challengeLevel` (raw, e.g. Thailand 155), `syllableGame` ("T"|"S"),
  `stage`, `gameNumber`, `colors` (hex list of aa_colors; buttons use `colors[0..3]`), `gameColor`.
- Words/tiles: `chooseWord(): Word`, `parseWordIntoTiles(word, stringToParse?): Tile[]`,
  `combineTilesToMakeWord(tiles, word, indexOfReplacedTile = -1): string` (never join tile texts
  yourself), `wordText(word)` (the word as shown, = wordInLOPWithStandardizedSequenceOfCharacters),
  `cumulativeStageBasedTileList`, `cumulativeStageBasedWordList`, `previousStagesTileList/WordList`.
- `lang` (`src/model/types.ts`) mirrors Start.java: `tiles` (tileList), `tilesNoSAD`, `tileMap`
  (tileHashMap; use `{ ...lang.tileMap.get(t)! }` for a copy you may change), `words`, `wordByLWC`,
  `wordByLOP`, `syllables`, `syllableMap`, `keys`, `games`, `CONSONANTS`, `VOWELS`, `TONES`, `ADs`,
  `SAD`, `CorV`, `MULTITYPE_TILES`, `SYLLABLES`, `differentiatesTileTypes`, `hasTileAudio`,
  `hasSyllableAudio`, `scriptType`, `scriptDirection`, `placeholderCharacter`, `settings`.
  These lists are never shuffled: use `shuffle(list)` from `src/model` (also `randomInt(n)`,
  `parseWordIntoSyllables(lang, word)`, `returnRandomDistractorTile(lang, tile)`). Never mutate `lang`.
- Images: `wordImageUrl(word)` (falls back to a "no image" picture), `imageUrl(name)` (undefined if absent).
- Audio (each returns a Promise that resolves when the sound ends; one sound at a time):
  `playWord(word)`, `playTile(tile)` (picks the audio of the tile's type), `playSyllable(s)`,
  `playAudio(name)`, `playCorrect()`, `playIncorrect()`, `playCorrectFinal()`,
  `playCorrectSoundThenWord(word, playFinalSound?)` (= playCorrectSoundThenActiveWordClip).
  `busy` is true while a word, tile, syllable or correct sound plays: disable your buttons with
  `disabled={game.busy}`, as Java's setAllGameButtonsUnclickable does. The incorrect sound and the
  final fanfare do not set it, because the app accepts presses while they play.
- Scoring: `reportAnswer(correct)` for every scored answer (posts `answer`);
  `updatePointsAndTrackers(points)` when Java calls it (posts `progress`; a positive value also
  fills a tracker). `points`, `trackerCount` are current values. `exit()` posts `exit`.

**Layout.** `src/shell/Stage.tsx` places things as the app's XML layouts do. `useStage()` gives:
- `box(start, top, end, bottom, margins?)`: the area between four guidelines, as fractions of the
  width and height, with margins in dp. Copy the numbers from the XML file.
- `square(start, top, end, bottom, bias?)`: the largest square in that area, for a view with
  `layout_constraintDimensionRatio`.
- `dp(n)`: the pixels of a length in dp or sp. `start` and `end` change sides when `rtl` is true.

`TextBox` is a TextView with auto-sized text (`min`, `max`, `size` and `pad` as in the XML, in sp and
dp), and is a button when it has an `onClick`. `ImageBox` is an ImageView that can be pressed. The
top and bottom row of the shell lie on the same stage, so leave their rows free. The game must look
right in a 400x700 iframe. Add `data-testid` attributes to what a test clicks.

**Buttons.** `player.css` gives every enabled `<button>` its hover, press and focus styles. So set
`disabled` whenever a press would do nothing (a finished round, a blank cell), and use `transform`
freely: the styles change only `scale` and `filter`.

`BottomRow` from `src/shell/BottomRow.tsx` puts a game's own buttons in the bottom row, and
`PageArrows` there pages through a list. A game that teaches without scoring is listed in
`UNSCORED_GAMES` in `src/shell/GameShell.tsx`; it gets no top row and no advance arrow.

**Run.** Run these from the repo's root. Bundles are in `bundles/` (`pnpm setup-packs` makes them).
- `pnpm -C packages/player dev`, then open
  `http://localhost:5180/?bundle=/bundles/engEnglish4.alphatiles&country=<Country>&challengeLevel=1&gameNumber=<Door>&color=<Color>`
  (Door and Color from the game's row in `language-assets/<id>/res/raw/aa_games.txt`; also try tpxTeocuitlapa).
- Unit tests: `pnpm -C packages/player exec vitest run src/games/<Country>`.
  Load real data with `loadLanguage("engEnglish4")` from `src/test/languageAssets.ts`;
  `sequence(...)` there makes a fixed random source. Test behavior, not text or styling.
- Browser: add `e2e/<country>.spec.ts` (see `e2e/unitedStates.spec.ts`; `e2e/helpers.ts` has the shared steps) and run:
  `pnpm exec playwright test -c packages/player/playwright.config.ts e2e/<country> --output "$TEMP/alphatiles-runs/<country>-1"`.
  It starts its own dev server on port `AT_PORT` (default 5180). Vite allows one dev server for each
  checkout, so stop the one from `pnpm dev` first.
- `pnpm -C packages/player exec tsc --noEmit` must stay clean.
