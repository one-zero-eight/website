import { describe, expect, it } from "vitest";
import { ZERO_SHA } from "./git.ts";
import {
  resolvePullRequestBase,
  resolvePushBase,
  type GitQueries,
} from "./resolve-base.ts";

/**
 * History used in the tests:
 *
 *   main:    m1 ── m2 ── m3
 *                   └── f1 ── f2        (feature, forked at m2)
 *                         └── r1        (feature after a force push, rewritten on top of f1)
 */
const parents: Record<string, string | null> = {
  m1: null,
  m2: "m1",
  m3: "m2",
  f1: "m2",
  f2: "f1",
  r1: "f1",
};

function ancestors(sha: string) {
  const result: string[] = [];
  for (let current: string | null = sha; current; current = parents[current])
    result.push(current);
  return result;
}

const git: GitQueries = {
  hasCommit: (sha) => sha in parents,
  isAncestor: (ancestor, descendant) =>
    ancestors(descendant).includes(ancestor),
  mergeBase: (a, b) => {
    const resolved = (ref: string) => (ref === "origin/main" ? "m3" : ref);
    const other = ancestors(resolved(b));
    return ancestors(resolved(a)).find((sha) => other.includes(sha)) ?? null;
  },
};

describe("resolvePushBase", () => {
  it("uses the previous state of the branch for a regular push", () => {
    expect(
      resolvePushBase(git, {
        before: "f1",
        after: "f2",
        defaultBranchRef: "origin/main",
      }),
    ).toEqual({
      sha: "f1",
      label: "previous state of the branch",
    });
  });

  it("covers all the commits of a push, not only the last one", () => {
    expect(
      resolvePushBase(git, {
        before: "m2",
        after: "f2",
        defaultBranchRef: "origin/main",
      })?.sha,
    ).toBe("m2");
  });

  it("uses the shared commit after a force push", () => {
    expect(
      resolvePushBase(git, {
        before: "f2",
        after: "r1",
        defaultBranchRef: "origin/main",
      })?.sha,
    ).toBe("f1");
  });

  it("uses the fork point from the default branch for a new branch", () => {
    expect(
      resolvePushBase(git, {
        before: ZERO_SHA,
        after: "f2",
        defaultBranchRef: "origin/main",
      }),
    ).toEqual({
      sha: "m2",
      label: "fork point from main",
    });
  });

  it("uses the fork point when the previous state is unknown", () => {
    expect(
      resolvePushBase(git, {
        before: "gone",
        after: "f2",
        defaultBranchRef: "origin/main",
      })?.sha,
    ).toBe("m2");
  });

  it("has no base for the first push of the default branch", () => {
    expect(
      resolvePushBase(git, {
        before: ZERO_SHA,
        after: "m3",
        defaultBranchRef: "origin/main",
      }),
    ).toBeNull();
  });
});

describe("resolvePullRequestBase", () => {
  it("uses the merge base with the base branch", () => {
    expect(
      resolvePullRequestBase(git, { baseRef: "main", head: "f2" }),
    ).toEqual({
      sha: "m2",
      label: "merge base with main",
    });
  });

  it("has no base when the head is already in the base branch", () => {
    expect(
      resolvePullRequestBase(git, { baseRef: "main", head: "m3" }),
    ).toBeNull();
  });
});
