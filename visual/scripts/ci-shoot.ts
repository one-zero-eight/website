/**
 * CI: builds a commit and takes its share of the screenshots.
 *
 *   node visual/scripts/ci-shoot.ts --sha <sha> --key <key> --shard 1 --shards 4 [--strict]
 *
 * Writes them to .vrt/ci/shots/<key>. Problems on the pages are recorded next
 * to the screenshots and reported by ci-compare.ts, so the step itself only
 * fails when the screenshots could not be taken at all.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { vrtDir } from "./lib/paths.ts";
import { buildApp, takeScreenshots } from "./lib/run.ts";

const { values } = parseArgs({
  options: {
    sha: { type: "string" },
    key: { type: "string" },
    shard: { type: "string" },
    shards: { type: "string" },
    strict: { type: "boolean", default: false },
  },
});
if (!values.sha || !values.key || !values.shard || !values.shards) {
  throw new Error(
    "Usage: ci-shoot.ts --sha <sha> --key <key> --shard <n> --shards <total> [--strict]",
  );
}

const distDir = path.join(vrtDir, "ci", "dist");
const outDir = path.join(vrtDir, "ci", "shots", values.key);

buildApp({ sha: values.sha }, distDir);
const status = takeScreenshots({
  distDir,
  outDir,
  strict: values.strict,
  playwrightArgs: [`--shard=${values.shard}/${values.shards}`],
});

if (!existsSync(path.join(outDir, "shots"))) {
  console.error(`No screenshots were taken (Playwright exited with ${status})`);
  process.exit(1);
}
console.log(
  `Playwright exited with ${status}; the problems are reported with the comparison.`,
);
