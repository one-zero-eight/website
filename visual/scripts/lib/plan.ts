import { requireEnv } from "./github.ts";

/** A version of the app and the key of its screenshots. */
export type Version = { sha: string; key: string };

export type Comparison = {
  /** "push" — a commit comment, "pr" — a pull request comment. */
  kind: "push" | "pr";
  base: Version & { label: string };
  /** The commit a push comment goes to / the pull request number. */
  commitSha: string;
  prNumber: number | null;
};

export type Plan = {
  head: Version;
  comparisons: Comparison[];
  /** Versions whose screenshots are compared; the keys of the screenshot cache. */
  versions: {
    head: Version | null;
    pushBase: Version | null;
    prBase: Version | null;
  };
  shards: number;
};

export function readPlan(): Plan {
  return JSON.parse(requireEnv("VRT_PLAN")) as Plan;
}

/** A comparison with the directory of its results (inside the result directory). */
export type ComparisonResult = Comparison & { dir: string };
