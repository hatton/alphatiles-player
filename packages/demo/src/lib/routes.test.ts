import { describe, expect, it } from "vitest";
import { DOORS_PER_PAGE } from "./doors";
import { formatRoute, pageOfDoor, parseRoute, type Route } from "./routes";

function parseUrl(url: string): Route {
  const u = new URL(url, "http://x");
  return parseRoute(u.pathname, u.search);
}

describe("routes", () => {
  const routes: Route[] = [
    { screen: "languages" },
    { screen: "about" },
    { screen: "players", packId: "engEnglish4" },
    { screen: "doors", packId: "engEnglish4", page: 0 },
    { screen: "doors", packId: "tpxTeocuitlapa", page: 2 },
    { screen: "game", packId: "engEnglish4", door: 64 },
    { screen: "players", packId: "my pack/é" },
  ];

  it.each(routes)("a formatted route parses back to itself: %o", (route) => {
    expect(parseUrl(formatRoute(route))).toEqual(route);
  });

  it("shows the page number in the URL counted from 1, and leaves it out for the first page", () => {
    expect(formatRoute({ screen: "doors", packId: "a", page: 0 })).toBe("/lang/a/games");
    expect(formatRoute({ screen: "doors", packId: "a", page: 1 })).toBe("/lang/a/games?page=2");
  });

  it.each(["/nowhere", "/lang", "/lang/a", "/lang/a/games/0", "/lang/a/games/x", "/lang/a/games/3/extra", "/about/more"])(
    "parses %s as the languages screen",
    (path) => {
      expect(parseUrl(path)).toEqual({ screen: "languages" });
    },
  );

  it.each(["?page=0", "?page=abc", "?page=1.5", "?page=-3"])("parses a doors URL with %s as the first page", (search) => {
    expect(parseUrl(`/lang/a/games${search}`)).toEqual({ screen: "doors", packId: "a", page: 0 });
  });

  it("finds the doors page that shows a door", () => {
    expect(pageOfDoor(1)).toBe(0);
    expect(pageOfDoor(DOORS_PER_PAGE)).toBe(0);
    expect(pageOfDoor(DOORS_PER_PAGE + 1)).toBe(1);
  });
});
