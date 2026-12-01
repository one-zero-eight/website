import { ZERO_SHA } from "./git.ts";

export type GitQueries = {
  hasCommit: (sha: string) => boolean;
  isAncestor: (ancestor: string, descendant: string) => boolean;
  mergeBase: (a: string, b: string) => string | null;
};

export type Base = {
  sha: string;
  /** How the base was chosen, for the comment. */
  label: string;
};

/**
 * The version a push builds upon:
 * - a regular push: the previous state of the branch (`before`);
 * - a force push: the last commit shared with the previous state;
 * - a new branch (or when the previous state is gone): where it forked off the
 *   default branch.
 */
export function resolvePushBase(
  git: GitQueries,
  {
    before,
    after,
    defaultBranchRef,
  }: { before: string; after: string; defaultBranchRef: string },
): Base | null {
  if (before !== ZERO_SHA && before !== after && git.hasCommit(before)) {
    if (git.isAncestor(before, after)) {
      return { sha: before, label: "previous state of the branch" };
    }
    const shared = git.mergeBase(before, after);
    if (shared && shared !== after) {
      return {
        sha: shared,
        label: "last commit shared with the state before the force push",
      };
    }
  }
  const forkPoint = git.mergeBase(defaultBranchRef, after);
  if (forkPoint && forkPoint !== after) {
    return {
      sha: forkPoint,
      label: `fork point from ${defaultBranchRef.replace(/^origin\//, "")}`,
    };
  }
  return null;
}

/** The version a pull request builds upon: where it forked off its base branch. */
export function resolvePullRequestBase(
  git: GitQueries,
  { baseRef, head }: { baseRef: string; head: string },
): Base | null {
  const forkPoint = git.mergeBase(`origin/${baseRef}`, head);
  if (!forkPoint || forkPoint === head) return null;
  return { sha: forkPoint, label: `merge base with ${baseRef}` };
}
