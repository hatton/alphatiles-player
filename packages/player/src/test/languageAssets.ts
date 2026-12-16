import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildLanguageModel, type LanguageModel, type Tables } from "../model";

const assetsDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../language-assets");

/** Reads a sample language's aa_*.txt files the way the README says pack.json holds them. */
export function readTables(languageId: string): Tables {
  const raw = join(assetsDir, languageId, "res", "raw");
  const tables: Tables = {};
  for (const file of readdirSync(raw)) {
    const m = /^aa_(.+)\.txt$/.exec(file);
    if (!m) continue;
    tables[m[1]] = readFileSync(join(raw, file), "utf8")
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter((line) => line !== "")
      .map((line) => line.split("\t"));
  }
  return tables;
}

export const loadLanguage = (languageId: string): LanguageModel => buildLanguageModel(readTables(languageId));

/** A random-number source that repeats `values` in order, for deterministic tests. */
export function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}
