import { execFileSync } from "node:child_process";

export function git(args: string[], options: { cwd?: string } = {}) {
  return execFileSync("git", args, {
    cwd: options.cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 256 * 1024 * 1024,
  }).trim();
}

export function tryGit(args: string[], options: { cwd?: string } = {}) {
  try {
    return git(args, options);
  } catch {
    return null;
  }
}

export function revParse(ref: string) {
  return git(["rev-parse", "--verify", `${ref}^{commit}`]);
}

export function hasCommit(sha: string) {
  return tryGit(["cat-file", "-e", `${sha}^{commit}`]) !== null;
}

export function isAncestor(ancestor: string, descendant: string) {
  return tryGit(["merge-base", "--is-ancestor", ancestor, descendant]) !== null;
}

export function mergeBase(a: string, b: string) {
  return tryGit(["merge-base", a, b]);
}

export const ZERO_SHA = "0000000000000000000000000000000000000000";
