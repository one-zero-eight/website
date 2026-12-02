/**
 * CI: decides what to compare.
 *
 *   node visual/scripts/ci-plan.ts plan     → output "plan" (see lib/plan.ts)
 *   node visual/scripts/ci-plan.ts matrix   → output "matrix" of the screenshot jobs,
 *                                             skipping the versions found in the cache
 *                                             (env HEAD_CACHED, PUSH_BASE_CACHED, PR_BASE_CACHED)
 */
import {
  hasCommit,
  isAncestor,
  mergeBase,
  tryGit,
  ZERO_SHA,
} from "./lib/git.ts";
import { githubApi, readEvent, requireEnv, setOutput } from "./lib/github.ts";
import { appKey, harnessKey, screenshotsKey } from "./lib/keys.ts";
import type { Comparison, Plan, Version } from "./lib/plan.ts";
import { readPlan } from "./lib/plan.ts";
import {
  resolvePullRequestBase,
  resolvePushBase,
  type GitQueries,
} from "./lib/resolve-base.ts";

const SHARDS = Number(process.env.VRT_SHARDS ?? 4);

const gitQueries: GitQueries = {
  hasCommit: (sha) =>
    hasCommit(sha) ||
    (tryGit(["fetch", "--no-tags", "--filter=blob:none", "origin", sha]) !==
      null &&
      hasCommit(sha)),
  isAncestor,
  mergeBase,
};

async function openPullRequestOf(branch: string) {
  const repository = requireEnv("GITHUB_REPOSITORY");
  const owner = repository.split("/")[0];
  const pulls = await githubApi<{ number: number; base: { ref: string } }[]>(
    "GET",
    `/repos/${repository}/pulls?state=open&head=${encodeURIComponent(`${owner}:${branch}`)}`,
  );
  return pulls[0] ?? null;
}

async function plan(): Promise<Plan> {
  const event = readEvent();
  const eventName = requireEnv("GITHUB_EVENT_NAME");
  const defaultBranch: string = event.repository.default_branch;
  const harness = harnessKey();
  const version = (sha: string): Version => ({
    sha,
    key: screenshotsKey(harness, appKey(sha)),
  });

  const comparisons: Comparison[] = [];
  let headSha: string;

  if (eventName === "pull_request") {
    headSha = event.pull_request.head.sha;
    const base = resolvePullRequestBase(gitQueries, {
      baseRef: event.pull_request.base.ref,
      head: headSha,
    });
    if (base) {
      comparisons.push({
        kind: "pr",
        base: { ...version(base.sha), label: base.label },
        commitSha: headSha,
        prNumber: event.pull_request.number,
      });
    }
  } else {
    headSha = eventName === "push" ? event.after : requireEnv("GITHUB_SHA");
    const before = eventName === "push" ? event.before : ZERO_SHA;
    const pushBase = resolvePushBase(gitQueries, {
      before,
      after: headSha,
      defaultBranchRef: `origin/${defaultBranch}`,
    });
    if (pushBase) {
      comparisons.push({
        kind: "push",
        base: { ...version(pushBase.sha), label: pushBase.label },
        commitSha: headSha,
        prNumber: null,
      });
    }
    // A push to the branch of a pull request also updates the pull request comment
    const branch = requireEnv("GITHUB_REF_NAME");
    const pull = eventName === "push" ? await openPullRequestOf(branch) : null;
    if (pull) {
      const prBase = resolvePullRequestBase(gitQueries, {
        baseRef: pull.base.ref,
        head: headSha,
      });
      if (prBase) {
        comparisons.push({
          kind: "pr",
          base: { ...version(prBase.sha), label: prBase.label },
          commitSha: headSha,
          prNumber: pull.number,
        });
      }
    }
  }

  const head = version(headSha);
  // Nothing to shoot for a comparison of identical builds
  const needed = comparisons.filter(
    (comparison) => comparison.base.key !== head.key,
  );
  const pick = (kind: Comparison["kind"]) => {
    const comparison = needed.find((item) => item.kind === kind);
    return comparison
      ? { sha: comparison.base.sha, key: comparison.base.key }
      : null;
  };
  return {
    head,
    comparisons,
    versions: {
      head: needed.length > 0 ? head : null,
      pushBase: pick("push"),
      prBase: pick("pr"),
    },
    shards: SHARDS,
  };
}

/** The keys of the versions to compare, each once: the workflow restores and saves them. */
function uniqueKeys(current: Plan) {
  const seen = new Set<string>();
  const unique = (version: Version | null) => {
    if (!version || seen.has(version.key)) return "";
    seen.add(version.key);
    return version.key;
  };
  return {
    head: unique(current.versions.head),
    pushBase: unique(current.versions.pushBase),
    prBase: unique(current.versions.prBase),
  };
}

function matrix(current: Plan) {
  const keys = uniqueKeys(current);
  const cachedKeys = new Set(
    [
      process.env.HEAD_CACHED === "true" && keys.head,
      process.env.PUSH_BASE_CACHED === "true" && keys.pushBase,
      process.env.PR_BASE_CACHED === "true" && keys.prBase,
    ].filter((key): key is string => !!key),
  );
  const toShoot = [
    current.versions.head,
    current.versions.pushBase,
    current.versions.prBase,
  ].flatMap((version) => {
    if (!version || cachedKeys.has(version.key)) return [];
    cachedKeys.add(version.key); // each version once
    return [{ ...version, strict: version.key === current.head.key }];
  });
  return toShoot.flatMap((version) =>
    Array.from({ length: current.shards }, (_, index) => ({
      ...version,
      shard: index + 1,
      shards: current.shards,
    })),
  );
}

const mode = process.argv[2] ?? "plan";
if (mode === "plan") {
  const result = await plan();
  console.log(JSON.stringify(result, null, 2));
  setOutput("plan", JSON.stringify(result));
  const keys = uniqueKeys(result);
  setOutput("head_key", keys.head);
  setOutput("push_base_key", keys.pushBase);
  setOutput("pr_base_key", keys.prBase);
} else if (mode === "matrix") {
  const result = matrix(readPlan());
  console.log(JSON.stringify(result, null, 2));
  setOutput("matrix", JSON.stringify(result));
} else {
  throw new Error(`Unknown mode ${mode}`);
}
