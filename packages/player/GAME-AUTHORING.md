# Adding a game to the Alpha Tiles player

Port `D:\AlphaTiles\app\src\main\java\org\alphatilesapps\alphatiles\<Country>.java` (layout in
`res/layout/<country>.xml`). Copy the pattern of `src/games/Peru/`.

**Files.** Create only `src/games/<Country>/` (Country exactly as in aa_games.txt): `index.tsx`
default-exports the game component; put choice logic in a pure `<name>.ts` with a `<name>.test.ts`;
styles in a `.css` imported by index.tsx, with class names prefixed by the country in lower case.
The registry finds the folder itself. Edit no shared file; ask the core author if the API lacks something.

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
  `busy` is true while any plays: disable your buttons with `disabled={game.busy}`, as Java's
  setAllGameButtonsUnclickable does.
- Scoring: `reportAnswer(correct)` for every scored answer (posts `answer`);
  `updatePointsAndTrackers(points)` when Java calls it (posts `progress`; a positive value also
  fills a tracker). `points`, `trackerCount` are current values. `exit()` posts `exit`.

**Layout.** Your component fills `.at-game`, a CSS size container: size things in `cqw`/`cqh`.
It must look right in a 400x700 iframe. Use `font-family: var(--at-font)` for text in the language
(the pack's font). Add `data-testid` attributes to what a test clicks.

**Run.** Bundles are in `D:\alphatiles-player\bundles\` (`pnpm setup-packs` from the root makes them).
- `pnpm -C D:/alphatiles-player/packages/player dev`, then open
  `http://localhost:5180/?bundle=/bundles/engEnglish4.alphatiles&country=<Country>&challengeLevel=1&gameNumber=<Door>&color=<Color>`
  (Door and Color from the game's row in `language-assets/<id>/res/raw/aa_games.txt`; also try tpxTeocuitlapa).
- Unit tests: `pnpm -C D:/alphatiles-player/packages/player exec vitest run src/games/<Country>`.
  Load real data with `loadLanguage("engEnglish4")` from `src/test/languageAssets.ts`;
  `sequence(...)` there makes a fixed random source. Test behavior, not text or styling.
- Browser: add `e2e/<country>.spec.ts` (see `e2e/player.spec.ts`) and run from the root:
  `pnpm -C D:/alphatiles-player exec playwright test -c packages/player/playwright.config.ts e2e/<country> --output "$TEMP/alphatiles-runs/<country>-1"`.
  It starts its own dev server on port `AT_PORT` (default 5180); other agents run at the same
  time, so set `AT_PORT` (and `vite --port`) to the port your brief gives you.
- `pnpm -C D:/alphatiles-player/packages/player exec tsc --noEmit` must stay clean.
