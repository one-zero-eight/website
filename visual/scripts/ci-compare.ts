/**
 * CI: compares the screenshots of every comparison of the plan.
 *
 * Reads the screenshot sets from .vrt/ci/sets/<key> and writes the results to
 * .vrt/ci/result/<kind>/ (manifest.json, images and index.html) plus
 * .vrt/ci/result/comparisons.json for ci-publish.ts.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  compareScreenshots,
  type Manifest,
  type Problem,
} from "./lib/compare.ts";
import { appendSummary, setOutput } from "./lib/github.ts";
import { vrtDir } from "./lib/paths.ts";
import { readPlan, type ComparisonResult } from "./lib/plan.ts";
import { writeReport } from "./lib/report.ts";

const plan = readPlan();
const setsDir = path.join(vrtDir, "ci", "sets");
const resultDir = path.join(vrtDir, "ci", "result");
rmSync(resultDir, { recursive: true, force: true });
mkdirSync(resultDir, { recursive: true });

const results: ComparisonResult[] = [];
/** The same for every comparison: they share the screenshots of this version. */
let headProblems: Problem[] = [];

for (const comparison of plan.comparisons) {
  const outDir = path.join(resultDir, comparison.kind);
  mkdirSync(outDir, { recursive: true });
  const info = {
    kind: comparison.kind,
    base: { sha: comparison.base.sha, label: comparison.base.label },
    head: { sha: plan.head.sha },
  };

  let manifest: Manifest;
  if (comparison.base.key === plan.head.key) {
    // The app did not change between the versions: nothing to compare
    manifest = {
      ...info,
      counts: { changed: 0, added: 0, removed: 0, unchanged: 0 },
      groups: [],
      problems: { head: [], base: [] },
    };
    writeFileSync(
      path.join(outDir, "manifest.json"),
      JSON.stringify(manifest, null, 2),
    );
  } else {
    const baseDir = path.join(setsDir, comparison.base.key);
    const headDir = path.join(setsDir, plan.head.key);
    for (const dir of [baseDir, headDir]) {
      if (!existsSync(path.join(dir, "shots")))
        throw new Error(`Screenshots are missing: ${dir}`);
    }
    manifest = await compareScreenshots({ baseDir, headDir, outDir, info });
    headProblems = manifest.problems.head;
  }
  writeReport(outDir, manifest);
  results.push({ ...comparison, dir: comparison.kind });

  const { changed, added, removed, unchanged } = manifest.counts;
  appendSummary(
    [
      `### Visual diff (${comparison.kind === "pr" ? `pull request #${comparison.prNumber}` : "push"})`,
      `\`${comparison.base.sha.slice(0, 7)}\` (${comparison.base.label}) → \`${plan.head.sha.slice(0, 7)}\`: ` +
        `${changed} changed · ${added} new · ${removed} removed · ${unchanged} unchanged`,
      ...manifest.groups
        .slice(0, 50)
        .map(
          (group) =>
            `- ${group.page} · ${group.persona}${group.state ? ` · ${group.state}` : ""}: ${group.items.map((item) => item.variant).join(", ")}`,
        ),
      "",
    ].join("\n"),
  );
}

if (headProblems.length > 0) {
  appendSummary(
    [
      "#### Problems while taking the screenshots of this version",
      ...headProblems.map(
        (problem) =>
          `- ${problem.page} · ${problem.persona} · ${problem.variant}: ${problem.messages.join("; ")}`,
      ),
      "",
    ].join("\n"),
  );
}

writeFileSync(
  path.join(resultDir, "comparisons.json"),
  JSON.stringify(results, null, 2),
);
setOutput("problems", headProblems.length > 0 ? "true" : "false");
