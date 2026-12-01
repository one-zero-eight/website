/**
 * Screenshot tests on your machine.
 *
 *   pnpm vrt                     screenshots of the working tree
 *   pnpm vrt diff [--base <ref>] compare them with a commit (default: the fork point from origin/main)
 *
 * Arguments after "--" go to Playwright, e.g. `pnpm vrt diff -- --grep clubs --project desktop-light-en`.
 */
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { compareScreenshots } from "./lib/compare.ts";
import { mergeBase, revParse } from "./lib/git.ts";
import { appKey, harnessKey, screenshotsKey } from "./lib/keys.ts";
import { vrtDir } from "./lib/paths.ts";
import { writeReport } from "./lib/report.ts";
import { buildApp, takeScreenshots } from "./lib/run.ts";

const separator = process.argv.indexOf("--");
const ownArgs =
  separator === -1 ? process.argv.slice(2) : process.argv.slice(2, separator);
const playwrightArgs =
  separator === -1 ? [] : process.argv.slice(separator + 1);

const { positionals, values } = parseArgs({
  args: ownArgs,
  allowPositionals: true,
  options: { base: { type: "string" } },
});
const command = positionals[0] ?? "shoot";

const localDir = path.join(vrtDir, "local");

function shootWorkingTree() {
  const distDir = path.join(localDir, "dist", "working");
  const outDir = path.join(localDir, "shots", "working");
  buildApp("working", distDir);
  const status = takeScreenshots({
    distDir,
    outDir,
    strict: true,
    playwrightArgs,
  });
  console.log(`\nScreenshots: ${outDir}/shots`);
  return { outDir, status };
}

/** Screenshots of a commit; a full set is cached by the commit's app and harness keys. */
function shootCommit(sha: string) {
  const filtered = playwrightArgs.length > 0;
  const outDir = filtered
    ? path.join(localDir, "shots", "base")
    : path.join(vrtDir, "cache", screenshotsKey(harnessKey(), appKey(sha)));
  if (!filtered && existsSync(path.join(outDir, "shots"))) {
    console.log(`Screenshots of ${sha.slice(0, 7)} are cached: ${outDir}`);
    return outDir;
  }
  const distDir = path.join(localDir, "dist", "base");
  buildApp({ sha }, distDir);
  const tempDir = `${outDir}.tmp`;
  takeScreenshots({ distDir, outDir: tempDir, strict: false, playwrightArgs });
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(path.dirname(outDir), { recursive: true });
  renameSync(tempDir, outDir);
  return outDir;
}

if (command === "shoot") {
  const { status } = shootWorkingTree();
  process.exit(status);
} else if (command === "diff") {
  const baseRef = values.base ?? mergeBase("origin/main", "HEAD");
  if (!baseRef)
    throw new Error("Cannot find the base commit, pass it with --base <ref>");
  const baseSha = revParse(baseRef);
  const baseDir = shootCommit(baseSha);
  const { outDir: headDir, status } = shootWorkingTree();

  const reportDir = path.join(localDir, "report");
  rmSync(reportDir, { recursive: true, force: true });
  const manifest = await compareScreenshots({
    baseDir,
    headDir,
    outDir: reportDir,
    info: {
      kind: "push",
      base: {
        sha: baseSha,
        label: values.base
          ? `--base ${values.base}`
          : "fork point from origin/main",
      },
      head: { sha: revParse("HEAD") },
    },
  });
  writeReport(reportDir, manifest);
  const { changed, added, removed, unchanged } = manifest.counts;
  console.log(
    `\n${changed} changed · ${added} new · ${removed} removed · ${unchanged} unchanged`,
  );
  console.log(`Report: file://${path.join(reportDir, "index.html")}`);
  process.exit(status);
} else {
  throw new Error(`Unknown command "${command}". Use "shoot" or "diff".`);
}
