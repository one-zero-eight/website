import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import path from "node:path";
import { git, tryGit } from "./git.ts";
import { repoRoot, vrtDir } from "./paths.ts";

function run(
  command: string,
  args: string[],
  options: { cwd: string; env?: NodeJS.ProcessEnv },
) {
  console.log(
    `$ ${command} ${args.join(" ")}  (in ${path.relative(repoRoot, options.cwd) || "."})`,
  );
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    stdio: "inherit",
  });
  return result.status ?? 1;
}

function runOrThrow(
  command: string,
  args: string[],
  options: { cwd: string; env?: NodeJS.ProcessEnv },
) {
  const status = run(command, args, options);
  if (status !== 0)
    throw new Error(`${command} ${args.join(" ")} failed with code ${status}`);
}

function sameFile(a: string, b: string) {
  return (
    existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b))
  );
}

/** Copies the working tree as git sees it: tracked and new files, no ignored ones (like .env.local). */
function copyWorkingTree(target: string) {
  const files = git(
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: repoRoot },
  )
    .split("\0")
    .filter(Boolean);
  for (const file of files) {
    const source = path.join(repoRoot, file);
    if (!existsSync(source)) continue; // deleted, not staged yet
    mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
    copyFileSync(source, path.join(target, file));
  }
}

/**
 * Builds the app of a commit (or of the working tree) into `outDir`, the same
 * way for every version: a clean copy without local env overrides, built as
 * for production.
 */
export function buildApp(version: { sha: string } | "working", outDir: string) {
  const name = version === "working" ? "working" : version.sha;
  const sourceDir = path.join(vrtDir, "src", name);
  if (version !== "working")
    tryGit(["worktree", "remove", "--force", sourceDir], { cwd: repoRoot });
  rmSync(sourceDir, { recursive: true, force: true });

  if (version === "working") {
    copyWorkingTree(sourceDir);
  } else {
    git(["worktree", "add", "--force", "--detach", sourceDir, version.sha], {
      cwd: repoRoot,
    });
  }

  try {
    const sameDependencies =
      sameFile(
        path.join(sourceDir, "pnpm-lock.yaml"),
        path.join(repoRoot, "pnpm-lock.yaml"),
      ) &&
      sameFile(
        path.join(sourceDir, "package.json"),
        path.join(repoRoot, "package.json"),
      );
    if (sameDependencies) {
      symlinkSync(
        path.join(repoRoot, "node_modules"),
        path.join(sourceDir, "node_modules"),
        "dir",
      );
    } else {
      runOrThrow(
        "pnpm",
        [
          "install",
          "--frozen-lockfile",
          "--ignore-scripts",
          "--prefer-offline",
        ],
        { cwd: sourceDir },
      );
    }

    runOrThrow("pnpm", ["run", "build"], {
      cwd: sourceDir,
      env: { ...process.env, VITE_PRODUCTION: "true" },
    });

    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(path.dirname(outDir), { recursive: true });
    renameSync(path.join(sourceDir, "dist"), outDir);
  } finally {
    if (version !== "working")
      tryGit(["worktree", "remove", "--force", sourceDir], { cwd: repoRoot });
    rmSync(sourceDir, { recursive: true, force: true });
  }
}

/**
 * Takes the screenshots of a built app. Returns the exit code of Playwright:
 * non-zero when a page failed (the screenshots that were taken are kept).
 */
export function takeScreenshots({
  distDir,
  outDir,
  strict,
  playwrightArgs = [],
}: {
  distDir: string;
  outDir: string;
  strict: boolean;
  playwrightArgs?: string[];
}) {
  rmSync(outDir, { recursive: true, force: true });
  return run(
    path.join(repoRoot, "node_modules", ".bin", "playwright"),
    ["test", "--config", "visual/playwright.config.ts", ...playwrightArgs],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        VRT_DIST: distDir,
        VRT_OUT: outDir,
        VRT_STRICT: strict ? "1" : "0",
      },
    },
  );
}
