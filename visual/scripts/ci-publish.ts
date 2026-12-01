/**
 * CI: publishes the results of ci-compare.ts.
 *
 *   node visual/scripts/ci-publish.ts <result-dir>
 *
 * - push: a commit comment, only when something changed;
 * - pull request: one comment that is updated on every push (created only when
 *   something changed).
 * Images and reports go to the storage repository (see lib/storage.ts); without
 * it the comments link to the workflow run instead.
 *
 * The results may come from a pull request of a fork, so they are treated as
 * untrusted: only the expected images are published, the report is generated
 * again, and with VRT_ONLY_PULL_REQUEST only that pull request is commented.
 *
 * Env: GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_SERVER_URL, GITHUB_RUN_ID,
 * GITHUB_RUN_ATTEMPT; optional VRT_STORAGE_REPO, VRT_STORAGE_TOKEN,
 * VRT_STORAGE_BRANCH, VRT_STORAGE_PAGES_URL, VRT_ARTIFACT_URL,
 * VRT_ONLY_PULL_REQUEST.
 */
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  COMMENT_MARKER,
  hasChanges,
  renderComment,
  type CommentLinks,
} from "./lib/comment.ts";
import type { Manifest } from "./lib/compare.ts";
import { githubApi, requireEnv } from "./lib/github.ts";
import type { ComparisonResult } from "./lib/plan.ts";
import { writeReport } from "./lib/report.ts";
import { rawUrl, storageFromEnv, uploadToStorage } from "./lib/storage.ts";

const resultDir = process.argv[2];
if (!resultDir) throw new Error("Usage: ci-publish.ts <result-dir>");

const repository = requireEnv("GITHUB_REPOSITORY");
const serverUrl = process.env.GITHUB_SERVER_URL ?? "https://github.com";
const runUrl = `${serverUrl}/${repository}/actions/runs/${requireEnv("GITHUB_RUN_ID")}`;
const storage = storageFromEnv();

const onlyPullRequest = process.env.VRT_ONLY_PULL_REQUEST
  ? Number(process.env.VRT_ONLY_PULL_REQUEST)
  : null;

const comparisons = (
  JSON.parse(
    readFileSync(path.join(resultDir, "comparisons.json"), "utf8"),
  ) as ComparisonResult[]
).filter(
  (comparison) =>
    onlyPullRequest === null ||
    (comparison.kind === "pr" && comparison.prNumber === onlyPullRequest),
);

const IMAGE_PATH =
  /^images\/[a-z0-9_-]+\/[a-z0-9-]+\/(before\.png|after\.png|diff\.png|preview\.webp)$/;

function isImage(file: string) {
  const header = readFileSync(file).subarray(0, 12);
  const png = header
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp =
    header.subarray(0, 4).toString() === "RIFF" &&
    header.subarray(8, 12).toString() === "WEBP";
  return png || webp;
}

/** A copy of the results with only the images of the manifest and a freshly generated report. */
function cleanResult(comparison: ComparisonResult) {
  if (comparison.dir !== "push" && comparison.dir !== "pr")
    throw new Error(`Unexpected result directory ${comparison.dir}`);
  const sourceDir = path.join(resultDir, comparison.dir);
  const manifest = JSON.parse(
    readFileSync(path.join(sourceDir, "manifest.json"), "utf8"),
  ) as Manifest;
  const cleanDir = mkdtempSync(path.join(os.tmpdir(), "vrt-result-"));
  for (const item of manifest.groups.flatMap((group) => group.items)) {
    for (const file of Object.values(item.files)) {
      if (!file) continue;
      if (!IMAGE_PATH.test(file) || !isImage(path.join(sourceDir, file)))
        throw new Error(`Unexpected file ${file}`);
      mkdirSync(path.dirname(path.join(cleanDir, file)), { recursive: true });
      copyFileSync(path.join(sourceDir, file), path.join(cleanDir, file));
    }
  }
  writeFileSync(
    path.join(cleanDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
  );
  writeReport(cleanDir, manifest);
  return { manifest, cleanDir };
}

/** The comment a pull request already has, found by the hidden marker. */
async function findPullRequestComment(prNumber: number) {
  for (let page = 1; ; page++) {
    const comments = await githubApi<{ id: number; body: string }[]>(
      "GET",
      `/repos/${repository}/issues/${prNumber}/comments?per_page=100&page=${page}`,
    );
    const found = comments.find((comment) =>
      comment.body.includes(COMMENT_MARKER),
    );
    if (found || comments.length < 100) return found ?? null;
  }
}

async function publishImages(
  comparison: ComparisonResult,
  manifest: Manifest,
  cleanDir: string,
): Promise<Pick<CommentLinks, "imageBaseUrl" | "reportUrl">> {
  if (!storage || !hasChanges(manifest)) {
    return { imageBaseUrl: null, reportUrl: null };
  }
  const day = new Date().toISOString().slice(0, 10);
  const target = [
    "runs",
    day,
    `${repository.replace("/", "-")}-${requireEnv("GITHUB_RUN_ID")}-${process.env.GITHUB_RUN_ATTEMPT ?? "1"}`,
    comparison.dir,
  ].join("/");
  uploadToStorage(
    storage,
    cleanDir,
    target,
    `${repository}@${manifest.head.sha.slice(0, 7)} (${comparison.kind})`,
  );
  return {
    imageBaseUrl: rawUrl(storage, target),
    reportUrl: storage.pagesUrl ? `${storage.pagesUrl}/${target}/` : null,
  };
}

for (const comparison of comparisons) {
  const { manifest, cleanDir } = cleanResult(comparison);
  const changed = hasChanges(manifest);

  if (comparison.kind === "push") {
    if (!changed) {
      console.log("Push: no visual changes, no comment");
      continue;
    }
    const links = {
      ...(await publishImages(comparison, manifest, cleanDir)),
      artifactUrl: process.env.VRT_ARTIFACT_URL || null,
      runUrl,
      repositoryUrl: `${serverUrl}/${repository}`,
    };
    await githubApi(
      "POST",
      `/repos/${repository}/commits/${comparison.commitSha}/comments`,
      {
        body: renderComment(manifest, links),
      },
    );
    console.log(`Commented on commit ${comparison.commitSha}`);
    continue;
  }

  const prNumber = comparison.prNumber!;
  const existing = await findPullRequestComment(prNumber);
  if (!existing && !changed) {
    console.log(`Pull request #${prNumber}: no visual changes, no comment`);
    continue;
  }
  const links = {
    ...(await publishImages(comparison, manifest, cleanDir)),
    artifactUrl: process.env.VRT_ARTIFACT_URL || null,
    runUrl,
    repositoryUrl: `${serverUrl}/${repository}`,
  };
  const body = renderComment(manifest, links);
  if (existing) {
    await githubApi(
      "PATCH",
      `/repos/${repository}/issues/comments/${existing.id}`,
      { body },
    );
    console.log(`Updated the comment of pull request #${prNumber}`);
  } else {
    await githubApi(
      "POST",
      `/repos/${repository}/issues/${prNumber}/comments`,
      { body },
    );
    console.log(`Commented on pull request #${prNumber}`);
  }
}
