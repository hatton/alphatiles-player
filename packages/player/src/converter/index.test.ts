import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync } from "fflate";
import { convertAndroidPack, splitTable, type AlphaTilesPack } from "./index";

describe("splitTable", () => {
  it("strips a BOM, splits CRLF lines on tabs and drops empty lines", () => {
    expect(splitTable("\uFEFFa\tb\r\n\r\n1\t2\r\n\n3\t\r\n")).toEqual([["a", "b"], ["1", "2"], ["3", ""]]);
  });
});

function convert(entries: Record<string, Uint8Array | string>) {
  const files = new Map<string, Uint8Array>();
  for (const [k, v] of Object.entries(entries)) files.set(k, typeof v === "string" ? strToU8(v) : v);
  const zip = unzipSync(convertAndroidPack(files, { id: "test" }));
  const pack = JSON.parse(strFromU8(zip["pack.json"])) as AlphaTilesPack;
  return { zip, pack };
}

describe("convertAndroidPack", () => {
  it("round trips tables and assets with intact bytes", () => {
    const png = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const mp3 = new Uint8Array([255, 251, 9, 8, 7]);
    const ttf = new Uint8Array([0, 1, 0, 0, 5]);
    const { zip, pack } = convert({
      "res/raw/aa_games.txt": "\uFEFFDoor\tCountry\r\n1\tPeru\r\n",
      "res/raw/apple.mp3": mp3,
      "res/drawable-xhdpi/apple.png": png,
      "res/font/charis.ttf": ttf,
      "res/font/charis.xml": "<font/>",
    });
    expect(pack.formatVersion).toBe(1);
    expect(pack.id).toBe("test");
    expect(pack.tables.games).toEqual([["Door", "Country"], ["1", "Peru"]]);
    expect(pack.images).toEqual({ apple: "images/apple.png" });
    expect(pack.audio).toEqual({ apple: "audio/apple.mp3" });
    expect(pack.fonts).toEqual({ charis: "fonts/charis.ttf" });
    expect(zip["images/apple.png"]).toEqual(png);
    expect(zip["audio/apple.mp3"]).toEqual(mp3);
    expect(zip["fonts/charis.ttf"]).toEqual(ttf);
  });

  it("prefers xhdpi, then xxhdpi, xxxhdpi, hdpi, drawable, mdpi, ldpi", () => {
    const folders = ["drawable-ldpi", "drawable-mdpi", "drawable", "drawable-hdpi", "drawable-xxxhdpi", "drawable-xxhdpi", "drawable-xhdpi"];
    const entries: Record<string, Uint8Array> = {};
    folders.forEach((f, i) => (entries[`res/${f}/pic.png`] = new Uint8Array([i])));
    expect(convert(entries).zip["images/pic.png"]).toEqual(new Uint8Array([6]));
    delete entries["res/drawable-xhdpi/pic.png"];
    expect(convert(entries).zip["images/pic.png"]).toEqual(new Uint8Array([5]));
    delete entries["res/drawable-xxhdpi/pic.png"];
    delete entries["res/drawable-xxxhdpi/pic.png"];
    expect(convert(entries).zip["images/pic.png"]).toEqual(new Uint8Array([3]));
    delete entries["res/drawable-hdpi/pic.png"];
    expect(convert(entries).zip["images/pic.png"]).toEqual(new Uint8Array([2]));
  });

  it("skips xml drawables", () => {
    const { pack, zip } = convert({ "res/drawable/ic.xml": "<vector/>", "res/drawable/real.png": new Uint8Array([1]) });
    expect(Object.keys(pack.images)).toEqual(["real"]);
    expect(Object.keys(zip).sort()).toEqual(["images/real.png", "pack.json"]);
  });
});
