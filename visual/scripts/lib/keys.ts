import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { git } from "./git.ts";
import { repoRoot } from "./paths.ts";

/**
 * Top-level entries that do not affect the built app. Everything else counts
 * as an input of the build: an unknown new file only costs a re-shoot.
 */
const NOT_APP_INPUTS = new Set([
  ".github",
  ".gitattributes",
  ".husky",
  ".prettierignore",
  ".prettierrc.json",
  "AGENTS.md",
  "LICENSE",
  "PLAN.md",
  "README.md",
  "changelogithub.config.json",
  "daisyui-llms.txt",
  "e2e",
  "eslint.config.js",
  "playwright.config.ts",
  "playwright.sw.config.ts",
  "tests",
  "visual",
  "vite.e2e.config.ts",
  "vitest.config.ts",
]);

function sha256(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Identifies what a commit builds into, without checking it out: commits that
 * only touch docs, workflows or the visual tests get the key of their parent.
 */
export function appKey(sha: string) {
  const entries = git(["ls-tree", sha])
    .split("\n")
    .filter((line) => !NOT_APP_INPUTS.has(line.split("\t")[1]));
  return sha256(entries.join("\n")).slice(0, 16);
}

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? listFiles(file) : [file];
  });
}

/**
 * Identifies how screenshots are taken: the visual tests and the mocks, the
 * API URLs they match, the dependencies (the browser is among them) and the
 * machine (fonts differ between runner images). Screenshots of different
 * harnesses are never compared.
 */
export function harnessKey() {
  const hash = createHash("sha256");
  for (const file of listFiles(path.join(repoRoot, "visual")).sort()) {
    hash.update(path.relative(repoRoot, file));
    hash.update(readFileSync(file));
  }
  hash.update(readFileSync(path.join(repoRoot, ".env")));
  hash.update(readFileSync(path.join(repoRoot, "pnpm-lock.yaml")));
  hash.update(
    `machine ${process.env.ImageOS ?? "local"} ${process.env.ImageVersion ?? ""}`,
  );
  return hash.digest("hex").slice(0, 12);
}

export function screenshotsKey(harness: string, app: string) {
  return `vrt-v1-${harness}-${app}`;
}
