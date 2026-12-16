import type { ComponentType } from "react";

const modules = import.meta.glob<{ default: ComponentType }>("./games/*/index.ts*", { eager: true });

/** Each folder src/games/<Country>/ whose index.ts(x) default-exports the game's component. */
export const gamesByCountry: Record<string, ComponentType> = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path.split("/")[2], mod.default]),
);
