import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { convertAndroidPack } from "alphatiles-player/converter";
import { AboutScreen } from "./About";
import { loadPack, type LoadedPack } from "./lib/pack";
import {
  DOORS_PER_PAGE,
  doorStyle,
  doorsOnPage,
  isLightColor,
  pageCount,
  type Door,
} from "./lib/doors";
import { buildPlayerUrl, parsePlayerMessage } from "./lib/playerUrl";
import {
  PLAYER_COUNT,
  defaultPlayerName,
  getActivePlayer,
  getPlayerName,
  getPoints,
  getTrackerCount,
  saveProgress,
  setActivePlayer,
  setPlayerName,
} from "./lib/storage";

interface IndexEntry {
  id: string;
  file: string;
  name: string;
  gameName: string;
}

type Screen = "languages" | "players" | "doors" | "game" | "about";

export function App() {
  const [screen, setScreen] = useState<Screen>(location.hash === "#about" ? "about" : "languages");
  const [pack, setPack] = useState<LoadedPack | null>(null);
  const [player, setPlayer] = useState<number | null>(null);
  const [door, setDoor] = useState<Door | null>(null);
  const [version, setVersion] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const openBundle = useCallback(async (id: string, url: string) => {
    setBusy(true);
    setLoadError(null);
    try {
      const loaded = await loadPack(id, url);
      setPack((old) => {
        old?.dispose();
        return loaded;
      });
      setPlayer(getActivePlayer(localStorage, id));
      setScreen(getActivePlayer(localStorage, id) ? "doors" : "players");
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const fontStyle = pack?.fontFamily ? { ["--pack-font" as string]: `"${pack.fontFamily}"` } : undefined;

  return (
    <div className="app" style={fontStyle}>
      {screen === "languages" && <LanguageScreen onOpen={openBundle} busy={busy} error={loadError} onAbout={() => setScreen("about")} />}
      {screen === "about" && <AboutScreen onBack={() => { history.replaceState(null, "", location.pathname); setScreen("languages"); }} />}
      {pack && screen === "players" && (
        <PlayerScreen
          pack={pack}
          onChoose={(n) => {
            setActivePlayer(localStorage, pack.id, n);
            setPlayer(n);
            setScreen("doors");
          }}
          onBack={() => setScreen("languages")}
        />
      )}
      {pack && player && screen === "doors" && (
        <DoorsScreen
          pack={pack}
          player={player}
          version={version}
          onOpenDoor={(d) => {
            setDoor(d);
            setScreen("game");
          }}
          onPlayers={() => setScreen("players")}
          onLanguages={() => setScreen("languages")}
        />
      )}
      {pack && player && door && screen === "game" && (
        <GameScreen
          pack={pack}
          player={player}
          door={door}
          onExit={() => {
            setVersion((v) => v + 1);
            setScreen("doors");
          }}
        />
      )}
    </div>
  );
}

function LanguageScreen(props: {
  onOpen: (id: string, url: string) => void;
  busy: boolean;
  onAbout: () => void;
  error: string | null;
}) {
  const [index, setIndex] = useState<IndexEntry[] | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/bundles/index.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`bundles/index.json: ${r.status}`))))
      .then(setIndex, (e) => setIndexError(String(e.message ?? e)));
  }, []);

  async function onFolder(list: FileList | null) {
    if (!list || list.length === 0) return;
    setConverting(true);
    setFolderError(null);
    try {
      const files = new Map<string, Uint8Array>();
      let folderName = "customPack";
      for (const file of Array.from(list)) {
        const rel = (file as File & { webkitRelativePath: string }).webkitRelativePath;
        const parts = rel.split("/");
        folderName = parts[0] || folderName;
        const inner = parts.slice(1).join("/");
        if (!inner.startsWith("res/")) continue;
        files.set(inner, new Uint8Array(await file.arrayBuffer()));
      }
      if (!files.has("res/raw/aa_games.txt")) {
        throw new Error("That folder has no res/raw/aa_games.txt. Choose the folder that contains res/.");
      }
      const zip = convertAndroidPack(files, { id: folderName });
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
      props.onOpen(folderName, url);
    } catch (e) {
      setFolderError(e instanceof Error ? e.message : String(e));
    } finally {
      setConverting(false);
    }
  }

  return (
    <main className="screen centered">
      <img className="logo" src="/ui/zz_alphatileslogo.png" alt="" />
      <h1>Alpha Tiles</h1>
      <p className="lead">Choose a language</p>
      <div className="lang-list">
        {index?.map((e) => (
          <button key={e.id} className="lang-card" disabled={props.busy} onClick={() => props.onOpen(e.id, `/bundles/${e.file}`)}>
            <span className="lang-name">{e.name}</span>
            <span className="lang-game">{e.gameName}</span>
          </button>
        ))}
        {!index && !indexError && <p className="muted">Loading languages...</p>}
      </div>
      {indexError && <p className="error">Could not load the language list ({indexError}). Run pnpm setup-packs.</p>}
      <label className="button secondary file-button">
        {converting ? "Converting..." : "Open an Alpha Tiles language folder..."}
        <input
          type="file"
          hidden
          webkitdirectory=""
          onChange={(e) => onFolder(e.target.files)}
        />
      </label>
      {(props.error || folderError) && <p className="error">{props.error ?? folderError}</p>}
      {props.busy && <p className="muted">Opening...</p>}
      <p>
        <button className="button secondary" onClick={props.onAbout}>About this prototype</button>
      </p>
    </main>
  );
}

function PlayerScreen(props: { pack: LoadedPack; onChoose: (n: number) => void; onBack: () => void }) {
  const { pack } = props;
  const [, refresh] = useState(0);
  const [editing, setEditing] = useState<number | null>(null);
  const nameOf = (n: number) =>
    getPlayerName(localStorage, pack.id, n, defaultPlayerName(pack.names, pack.nameWord, n));

  return (
    <main className="screen">
      <header className="topbar">
        <button className="button secondary" onClick={props.onBack}>Languages</button>
        <h2 className="pack-text">{pack.gameName}</h2>
      </header>
      <p className="lead center">Who is playing?</p>
      <div className="avatar-grid">
        {Array.from({ length: PLAYER_COUNT }, (_, i) => i + 1).map((n) => (
          <div key={n} className="avatar-card">
            <button className="avatar-button" aria-label={`Choose ${nameOf(n)}`} onClick={() => props.onChoose(n)}>
              {pack.avatarUrls[n - 1] ? <img src={pack.avatarUrls[n - 1]} alt="" /> : <span className="avatar-fallback">{n}</span>}
            </button>
            {editing === n ? (
              <input
                className="name-input pack-text"
                autoFocus
                defaultValue={nameOf(n)}
                aria-label={`Name for player ${n}`}
                onBlur={(e) => {
                  setPlayerName(localStorage, pack.id, n, e.target.value);
                  setEditing(null);
                  refresh((v) => v + 1);
                }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              />
            ) : (
              <button className="name-button pack-text" title="Rename" onClick={() => setEditing(n)}>
                {nameOf(n)}
              </button>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}

function DoorsScreen(props: {
  pack: LoadedPack;
  player: number;
  version: number;
  onOpenDoor: (d: Door) => void;
  onPlayers: () => void;
  onLanguages: () => void;
}) {
  const { pack, player } = props;
  const [page, setPage] = useState(0);
  const pages = pageCount(pack.doors.length);
  const name = getPlayerName(localStorage, pack.id, player, defaultPlayerName(pack.names, pack.nameWord, player));
  const points = getPoints(localStorage, pack.id, player);
  const visible = useMemo(() => doorsOnPage(pack.doors, page), [pack.doors, page]);

  return (
    <main className="screen">
      <header className="topbar">
        <button className="button secondary" onClick={props.onLanguages}>Languages</button>
        <button className="active-player" onClick={props.onPlayers} aria-label="Change player">
          {pack.avatarUrls[player - 1] && <img src={pack.avatarUrls[player - 1]} alt="" />}
          <span className="pack-text player-name">{name}</span>
        </button>
        <div className="points" aria-label="Total points"><span className="star">★</span> <b>{points}</b></div>
      </header>
      <h2 className="pack-text center">{pack.gameName}</h2>
      <div className="door-grid">
        {visible.map((d) => {
          const trackers = getTrackerCount(localStorage, pack.id, player, d.number);
          const style = doorStyle(d.country, trackers);
          return (
            <button
              key={d.number}
              className={`door ${style}${d.implemented ? "" : " unimplemented"}${isLightColor(d.colorHex) ? " light" : ""}`}
              style={{ ["--door-color" as string]: d.colorHex }}
              title={`${d.country}, level ${d.challengeLevel}${d.implemented ? "" : " (not yet in the web player)"}`}
              data-door={d.number}
              data-style={style}
              onClick={() => props.onOpenDoor(d)}
            >
              <span className="door-shape" />
              <span className="door-number">{d.number}</span>
              {!d.implemented && <span className="not-yet">not yet</span>}
            </button>
          );
        })}
      </div>
      {pages > 1 && (
        <nav className="pager">
          <button className="button secondary" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page">&lt;</button>
          <span>{page + 1} / {pages}</span>
          <button className="button secondary" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Next page">&gt;</button>
        </nav>
      )}
      <p className="muted center small">{pack.doors.length} games, {DOORS_PER_PAGE} per page</p>
    </main>
  );
}

function GameScreen(props: { pack: LoadedPack; player: number; door: Door; onExit: () => void }) {
  const { pack, player, door } = props;
  const [error, setError] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const initial = useRef({
    points: getPoints(localStorage, pack.id, player),
    trackers: getTrackerCount(localStorage, pack.id, player, door.number),
  });
  const src = useMemo(
    () =>
      buildPlayerUrl({
        bundleUrl: pack.bundleUrl,
        door,
        points: initial.current.points,
        trackerCount: initial.current.trackers,
      }),
    [pack.bundleUrl, door],
  );

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return;
      const msg = parsePlayerMessage(event.data);
      if (!msg) return;
      if (msg.type === "progress") {
        saveProgress(localStorage, pack.id, player, door.number, msg);
      } else if (msg.type === "exit") {
        props.onExit();
      } else if (msg.type === "error") {
        setError(msg.message);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [pack.id, player, door.number, props]);

  return (
    <div className="game-screen">
      <button className="button secondary game-back" onClick={props.onExit}>Games</button>
      <div className="phone">
        <iframe ref={frame} title={`${door.country} game`} src={src} allow="autoplay" />
        {error && (
          <div className="game-error" role="alert">
            <p>{error}</p>
            <button className="button" onClick={props.onExit}>Back to the games</button>
          </div>
        )}
      </div>
    </div>
  );
}
