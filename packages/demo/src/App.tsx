import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { convertAndroidPack } from "alphatiles-player/converter";
import { AboutScreen } from "./About";
import { loadPack, type LoadedPack } from "./lib/pack";
import {
  DOORS_PER_PAGE,
  doorStyle,
  doorsOnPage,
  isLightColor,
  nextUnfinishedDoor,
  pageCount,
  type Door,
} from "./lib/doors";
import { formatRoute, pageOfDoor, parseRoute, type Route } from "./lib/routes";
import { buildPlayerUrl, parsePlayerMessage } from "./lib/playerUrl";
import {
  PLAYER_COUNT,
  defaultPlayerName,
  getActivePlayer,
  getPlayerName,
  getDoorPoints,
  getTotalPoints,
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

const NavContext = createContext<(to: Route, replace?: boolean) => void>(() => {});

function Link(props: { to: Route; className?: string; children: ReactNode; disabled?: boolean }) {
  const navigate = useContext(NavContext);
  return (
    <a
      href={formatRoute(props.to)}
      className={props.className}
      aria-disabled={props.disabled || undefined}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (!props.disabled) navigate(props.to);
      }}
    >
      {props.children}
    </a>
  );
}

export function HomeLink() {
  return (
    <Link to={{ screen: "languages" }} className="home-link">
      <img src="/ui/zz_alphatileslogo.png" alt="" />
      Home
    </Link>
  );
}

function currentRoute(): Route {
  return parseRoute(location.pathname, location.search);
}

export function App() {
  const [route, setRoute] = useState<Route>(currentRoute);
  const [index, setIndex] = useState<IndexEntry[] | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [pack, setPack] = useState<LoadedPack | null>(null);
  const [packError, setPackError] = useState<string | null>(null);
  const [, setVersion] = useState(0);
  const folderBundles = useRef(new Map<string, string>());

  const navigate = useCallback((to: Route, replace = false) => {
    const url = formatRoute(to);
    if (replace) history.replaceState(null, "", url);
    else if (url !== location.pathname + location.search) history.pushState(null, "", url);
    setRoute(to);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(currentRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    fetch("/bundles/index.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`bundles/index.json: ${r.status}`))))
      .then(setIndex, (e) => setIndexError(String(e.message ?? e)));
  }, []);

  const wantedPackId = "packId" in route ? route.packId : null;
  const loadedPackId = pack?.id ?? null;

  useEffect(() => {
    if (!wantedPackId || wantedPackId === loadedPackId) return;
    const folderUrl = folderBundles.current.get(wantedPackId);
    if (!folderUrl && !index) {
      if (indexError) setPackError(`Could not load the language list (${indexError}).`);
      return;
    }
    const entry = index?.find((e) => e.id === wantedPackId);
    const url = folderUrl ?? (entry ? `/bundles/${entry.file}` : null);
    if (!url) {
      setPackError(
        `There is no language "${wantedPackId}" here. A language that was opened from a folder has to be opened again after the page reloads.`,
      );
      return;
    }
    let cancelled = false;
    setPackError(null);
    loadPack(wantedPackId, url).then(
      (loaded) => {
        if (cancelled) return loaded.dispose();
        setPack((old) => {
          old?.dispose();
          return loaded;
        });
      },
      (e) => !cancelled && setPackError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      cancelled = true;
    };
  }, [wantedPackId, loadedPackId, index, indexError]);

  const ready = pack && pack.id === wantedPackId ? pack : null;
  const player = ready ? getActivePlayer(localStorage, ready.id) : null;
  const needsPlayer = route.screen === "doors" || route.screen === "game";

  useEffect(() => {
    if (ready && needsPlayer && !player) navigate({ screen: "players", packId: ready.id }, true);
  }, [ready, needsPlayer, player, navigate]);

  function openFolderBundle(id: string, url: string) {
    folderBundles.current.set(id, url);
    if (pack?.id === id) {
      pack.dispose();
      setPack(null);
    }
    navigate({ screen: "doors", packId: id, page: 0 });
  }

  const fontStyle = ready?.fontFamily ? { ["--pack-font" as string]: `"${ready.fontFamily}"` } : undefined;
  const door = ready && route.screen === "game" ? ready.doors.find((d) => d.number === route.door) : undefined;

  return (
    <NavContext.Provider value={navigate}>
      <div className="app" style={fontStyle}>
        {route.screen === "languages" && <LanguageScreen index={index} indexError={indexError} onOpenFolder={openFolderBundle} />}
        {route.screen === "about" && <AboutScreen home={<HomeLink />} />}
        {wantedPackId && !ready && (
          <main className="screen">
            <header className="topbar"><HomeLink /></header>
            {packError ? <p className="error">{packError}</p> : <p className="lead center">Opening the language...</p>}
          </main>
        )}
        {ready && route.screen === "players" && (
          <PlayerScreen
            pack={ready}
            onChoose={(n) => {
              setActivePlayer(localStorage, ready.id, n);
              navigate({ screen: "doors", packId: ready.id, page: 0 });
            }}
          />
        )}
        {ready && player && route.screen === "doors" && <DoorsScreen pack={ready} player={player} page={route.page} />}
        {ready && player && route.screen === "game" && door && (
          <GameScreen
            key={door.number}
            pack={ready}
            player={player}
            door={door}
            onExit={() => {
              setVersion((v) => v + 1);
              navigate({ screen: "doors", packId: ready.id, page: pageOfDoor(door.number) });
            }}
            onNextGame={() => {
              const next = nextUnfinishedDoor(ready.doors, door.number, (d) => getTrackerCount(localStorage, ready.id, player, d.number));
              navigate(next ? { screen: "game", packId: ready.id, door: next.number } : { screen: "doors", packId: ready.id, page: pageOfDoor(door.number) }, true);
            }}
          />
        )}
        {ready && player && route.screen === "game" && !door && (
          <main className="screen">
            <header className="topbar"><HomeLink /></header>
            <p className="error">This language has no game number {route.door}.</p>
            <p><Link to={{ screen: "doors", packId: ready.id, page: 0 }} className="button">Go to the games</Link></p>
          </main>
        )}
      </div>
    </NavContext.Provider>
  );
}

function LanguageScreen(props: {
  index: IndexEntry[] | null;
  indexError: string | null;
  onOpenFolder: (id: string, url: string) => void;
}) {
  const { index, indexError } = props;
  const [converting, setConverting] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);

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
      props.onOpenFolder(folderName, url);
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
          <Link key={e.id} className="lang-card" to={{ screen: "doors", packId: e.id, page: 0 }}>
            <span className="lang-name">{e.name}</span>
            <span className="lang-game">{e.gameName}</span>
          </Link>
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
      {folderError && <p className="error">{folderError}</p>}
      <p>
        <Link className="button secondary" to={{ screen: "about" }}>About this prototype</Link>
      </p>
    </main>
  );
}

function PlayerScreen(props: { pack: LoadedPack; onChoose: (n: number) => void }) {
  const { pack } = props;
  const [, refresh] = useState(0);
  const [editing, setEditing] = useState<number | null>(null);
  const nameOf = (n: number) =>
    getPlayerName(localStorage, pack.id, n, defaultPlayerName(pack.names, pack.nameWord, n));

  return (
    <main className="screen">
      <header className="topbar">
        <HomeLink />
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
  page: number;
}) {
  const { pack, player } = props;
  const navigate = useContext(NavContext);
  const pages = pageCount(pack.doors.length);
  const page = Math.min(props.page, pages - 1);
  const setPage = (p: number) => navigate({ screen: "doors", packId: pack.id, page: p });
  const name = getPlayerName(localStorage, pack.id, player, defaultPlayerName(pack.names, pack.nameWord, player));
  const points = getTotalPoints(localStorage, pack.id, player);
  const visible = useMemo(() => doorsOnPage(pack.doors, page), [pack.doors, page]);

  return (
    <main className="screen">
      <header className="topbar">
        <HomeLink />
        <button className="active-player" onClick={() => navigate({ screen: "players", packId: pack.id })} aria-label="Change player">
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
              onClick={() => navigate({ screen: "game", packId: pack.id, door: d.number })}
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

function GameScreen(props: { pack: LoadedPack; player: number; door: Door; onExit: () => void; onNextGame: () => void }) {
  const { pack, player, door } = props;
  const [error, setError] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const initial = useRef({
    points: getDoorPoints(localStorage, pack.id, player, door.number),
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
      } else if (msg.type === "nextGame") {
        props.onNextGame();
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
      <nav className="game-back">
        <button className="button secondary" onClick={props.onExit}>Games</button>
        <HomeLink />
      </nav>
      <div className={`phone${door.country === "Japan" ? " on-its-side" : ""}`}>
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
