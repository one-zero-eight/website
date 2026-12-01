import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { git } from "./git.ts";
import { squashStorage, uploadToStorage, type Storage } from "./storage.ts";

let tempDir: string;
let storage: Storage;

function filesOnBranch() {
  return git(["ls-tree", "-r", "--name-only", storage.branch], {
    cwd: storage.remoteUrl,
  })
    .split("\n")
    .sort();
}

function writeResult(name: string) {
  const dir = path.join(tempDir, name);
  mkdirSync(path.join(dir, "images"), { recursive: true });
  writeFileSync(path.join(dir, "manifest.json"), `{"name":"${name}"}`);
  writeFileSync(path.join(dir, "images", "preview.webp"), name);
  return dir;
}

beforeEach(() => {
  tempDir = mkdtempSync(path.join(os.tmpdir(), "vrt-storage-test-"));
  const remote = path.join(tempDir, "remote.git");
  git(["init", "--quiet", "--bare", remote]);
  // Like GitHub: clients may fetch without the file contents
  git(["config", "uploadpack.allowFilter", "true"], { cwd: remote });
  storage = {
    repository: "owner/storage",
    branch: "screenshots",
    remoteUrl: remote,
    pagesUrl: null,
  };
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe("uploadToStorage", () => {
  it("creates the orphan branch and keeps adding runs to it", () => {
    uploadToStorage(
      storage,
      writeResult("a"),
      "runs/2026-10-14/run-1/push",
      "first",
      new Date("2026-10-14"),
    );
    uploadToStorage(
      storage,
      writeResult("b"),
      "runs/2026-10-15/run-2/pr",
      "second",
      new Date("2026-10-15"),
    );

    expect(filesOnBranch()).toEqual([
      ".nojekyll",
      "runs/2026-10-14/run-1/push/images/preview.webp",
      "runs/2026-10-14/run-1/push/manifest.json",
      "runs/2026-10-15/run-2/pr/images/preview.webp",
      "runs/2026-10-15/run-2/pr/manifest.json",
    ]);
    expect(
      git(
        ["show", `${storage.branch}:runs/2026-10-14/run-1/push/manifest.json`],
        { cwd: storage.remoteUrl },
      ),
    ).toBe('{"name":"a"}');
  });

  it("deletes the runs older than the retention", () => {
    uploadToStorage(
      storage,
      writeResult("a"),
      "runs/2026-08-01/run-1/push",
      "old",
      new Date("2026-08-01"),
    );
    uploadToStorage(
      storage,
      writeResult("b"),
      "runs/2026-10-14/run-2/push",
      "new",
      new Date("2026-10-14"),
    );

    expect(
      filesOnBranch().filter((file) => file.startsWith("runs/2026-08-01")),
    ).toEqual([]);
    expect(filesOnBranch()).toContain(
      "runs/2026-10-14/run-2/push/manifest.json",
    );
  });
});

describe("squashStorage", () => {
  it("leaves one commit with the same files", () => {
    uploadToStorage(
      storage,
      writeResult("a"),
      "runs/2026-10-14/run-1/push",
      "first",
      new Date("2026-10-14"),
    );
    uploadToStorage(
      storage,
      writeResult("b"),
      "runs/2026-10-14/run-2/push",
      "second",
      new Date("2026-10-14"),
    );
    const filesBefore = filesOnBranch();

    squashStorage(storage);

    expect(
      git(["rev-list", "--count", storage.branch], { cwd: storage.remoteUrl }),
    ).toBe("1");
    expect(filesOnBranch()).toEqual(filesBefore);
  });
});
