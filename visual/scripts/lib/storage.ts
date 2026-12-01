import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { git } from "./git.ts";

/**
 * Images of the comments live in an orphan branch of a separate public
 * repository, not in this one. Only the last commit of the branch matters:
 * old runs are deleted after a while and the history is squashed regularly
 * (see ci-storage-squash.ts).
 */
export type Storage = {
  /** owner/name, for the URLs of the images. */
  repository: string;
  branch: string;
  /** Git remote with the credentials. */
  remoteUrl: string;
  /** GitHub Pages of the branch, to open the HTML reports; optional. */
  pagesUrl: string | null;
};

export const RETENTION_DAYS = 30;

export function storageFromEnv(): Storage | null {
  const repository = process.env.VRT_STORAGE_REPO;
  const token = process.env.VRT_STORAGE_TOKEN;
  if (!repository || !token) return null;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    throw new Error(
      `VRT_STORAGE_REPO must be "owner/name" (like "one-zero-eight/artifacts"), got "${repository}"`,
    );
  }
  return {
    repository,
    branch: process.env.VRT_STORAGE_BRANCH || "screenshots",
    remoteUrl: `https://x-access-token:${token}@github.com/${repository}.git`,
    pagesUrl: process.env.VRT_STORAGE_PAGES_URL?.replace(/\/$/, "") || null,
  };
}

export function rawUrl(storage: Storage, file: string) {
  return `https://raw.githubusercontent.com/${storage.repository}/${storage.branch}/${file}`;
}

/** A clone with the index of the branch tip but without the files: only new files are written. */
function openBranch(storage: Storage) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "vrt-storage-"));
  git(["init", "--quiet", dir]);
  const run = (args: string[]) => git(args, { cwd: dir });
  run(["config", "user.name", "github-actions[bot]"]);
  run([
    "config",
    "user.email",
    "41898282+github-actions[bot]@users.noreply.github.com",
  ]);
  run(["remote", "add", "origin", storage.remoteUrl]);
  // Fails on a wrong repository or token; empty when the branch is not created yet
  const exists =
    run(["ls-remote", "--heads", "origin", `refs/heads/${storage.branch}`]) !==
    "";
  let tip: string | null = null;
  if (exists) {
    run([
      "fetch",
      "--quiet",
      "--depth=1",
      "--filter=blob:none",
      "origin",
      storage.branch,
    ]);
    tip = run(["rev-parse", "FETCH_HEAD"]);
    run(["read-tree", tip]);
  }
  return { dir, run, tip };
}

/** Someone else pushed to the branch in between: worth trying again. */
function isRejectedPush(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /\[rejected\]|fetch first|non-fast-forward|stale info/.test(message);
}

function oldRunDirectories(listing: string, now: Date) {
  const limit = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const days = new Set(
    listing
      .split("\n")
      .map((file) => /^runs\/(\d{4}-\d{2}-\d{2})\//.exec(file)?.[1])
      .filter((day): day is string => !!day),
  );
  return [...days].filter((day) => day < limit).map((day) => `runs/${day}`);
}

/** Adds a directory to the branch (as `target`) and deletes runs older than the retention. */
export function uploadToStorage(
  storage: Storage,
  sourceDir: string,
  target: string,
  message: string,
  now = new Date(),
) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const { dir, run, tip } = openBranch(storage);
    try {
      cpSync(sourceDir, path.join(dir, target), { recursive: true });
      // Serve the reports as they are with GitHub Pages
      writeFileSync(path.join(dir, ".nojekyll"), "");
      run(["add", "--", target, ".nojekyll"]);
      for (const old of oldRunDirectories(run(["ls-files", "runs"]), now)) {
        run(["rm", "-r", "--cached", "--quiet", "--", old]);
      }
      // The blobs of the other runs are not downloaded
      const tree = run(["write-tree", "--missing-ok"]);
      const commit = git(
        ["commit-tree", tree, ...(tip ? ["-p", tip] : []), "-m", message],
        { cwd: dir },
      );
      try {
        run([
          "push",
          "--quiet",
          "origin",
          `${commit}:refs/heads/${storage.branch}`,
        ]);
        return;
      } catch (error) {
        if (!isRejectedPush(error)) throw error;
        console.log(
          `Push to ${storage.repository} was rejected (attempt ${attempt}), retrying`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  throw new Error(`Could not push to ${storage.repository}`);
}

/** Replaces the history of the branch with a single commit of its current files. */
export function squashStorage(storage: Storage) {
  const { dir, run, tip } = openBranch(storage);
  try {
    if (!tip) return;
    const commit = run([
      "commit-tree",
      `${tip}^{tree}`,
      "-m",
      "Visual diff images",
    ]);
    run([
      "push",
      "--quiet",
      `--force-with-lease=refs/heads/${storage.branch}:${tip}`,
      "origin",
      `${commit}:refs/heads/${storage.branch}`,
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
