import { useEffect, useState } from "react";
import { loadBundle, type Bundle } from "./bundle/loadBundle";
import { gamesByCountry } from "./gameRegistry";
import { buildLanguageModel, type LanguageModel } from "./model";
import { GameShell } from "./shell/GameShell";
import { gameParamsFromMessage, postToHost, readGameParams, type GameParams } from "./shell/messaging";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; bundle: Bundle; lang: LanguageModel };

export function App() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [game, setGame] = useState<{ params: GameParams; key: number } | undefined>(() => {
    const params = readGameParams(new URLSearchParams(location.search));
    return params && { params, key: 0 };
  });

  useEffect(() => {
    const bundleUrl = new URLSearchParams(location.search).get("bundle");
    const fail = (message: string) => {
      setState({ kind: "error", message });
      postToHost({ type: "error", message });
    };
    if (!bundleUrl) {
      fail("The player needs a bundle URL parameter.");
      return;
    }
    loadBundle(bundleUrl)
      .then((bundle) => {
        const lang = buildLanguageModel(bundle.pack.tables);
        document.documentElement.dir = lang.scriptDirection.toLowerCase();
        if (bundle.fontFamily) document.documentElement.style.setProperty("--at-pack-font", `"${bundle.fontFamily}"`);
        setState({ kind: "loaded", bundle, lang });
        postToHost({ type: "ready", packId: bundle.pack.id });
      })
      .catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data as Record<string, unknown> | null;
      if (!data || data.target !== "alphatiles-player" || data.type !== "startGame") return;
      const params = gameParamsFromMessage(data);
      if (params) setGame((g) => ({ params, key: (g?.key ?? 0) + 1 }));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div className="at-stage">
      {state.kind === "loading" && <div className="at-message">Loading…</div>}
      {state.kind === "error" && (
        <div className="at-message at-error" data-testid="error">
          {state.message}
        </div>
      )}
      {state.kind === "loaded" && game && (
        <GameShell key={game.key} bundle={state.bundle} lang={state.lang} params={game.params} Game={gamesByCountry[game.params.country]} />
      )}
    </div>
  );
}
