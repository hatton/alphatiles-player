import { DOORS_PER_PAGE } from "./doors";

export type Route =
  | { screen: "languages" }
  | { screen: "about" }
  | { screen: "players"; packId: string }
  | { screen: "doors"; packId: string; page: number }
  | { screen: "game"; packId: string; door: number };

/** `page` is 0-based in a Route and 1-based in the URL. */
export function formatRoute(route: Route): string {
  switch (route.screen) {
    case "languages":
      return "/";
    case "about":
      return "/about";
    case "players":
      return `/lang/${encodeURIComponent(route.packId)}/players`;
    case "doors":
      return `/lang/${encodeURIComponent(route.packId)}/games${route.page > 0 ? `?page=${route.page + 1}` : ""}`;
    case "game":
      return `/lang/${encodeURIComponent(route.packId)}/games/${route.door}`;
  }
}

/** A path that names no screen parses as the languages screen. */
export function parseRoute(pathname: string, search = ""): Route {
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length === 1 && parts[0] === "about") return { screen: "about" };
  if (parts[0] === "lang" && parts[1]) {
    const packId = parts[1];
    if (parts[2] === "players" && parts.length === 3) return { screen: "players", packId };
    if (parts[2] === "games" && parts.length === 3) {
      const page = Number(new URLSearchParams(search).get("page") ?? "1");
      return { screen: "doors", packId, page: Number.isInteger(page) && page > 1 ? page - 1 : 0 };
    }
    if (parts[2] === "games" && parts.length === 4 && /^[1-9]\d*$/.test(parts[3])) {
      return { screen: "game", packId, door: Number(parts[3]) };
    }
  }
  return { screen: "languages" };
}

/** The doors page (0-based) that shows the door with this number. */
export function pageOfDoor(doorNumber: number): number {
  return Math.floor((doorNumber - 1) / DOORS_PER_PAGE);
}
