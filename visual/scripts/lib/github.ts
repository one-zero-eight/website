import { appendFileSync, readFileSync } from "node:fs";

export function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** Sets an output of the current step. */
export function setOutput(name: string, value: string) {
  appendFileSync(
    requireEnv("GITHUB_OUTPUT"),
    `${name}<<__EOF__\n${value}\n__EOF__\n`,
  );
}

export function appendSummary(markdown: string) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, `${markdown}\n`);
}

export function readEvent(): Record<string, any> {
  return JSON.parse(readFileSync(requireEnv("GITHUB_EVENT_PATH"), "utf8"));
}

/** Calls the GitHub REST API with the token of the workflow. */
export async function githubApi<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(
    `${process.env.GITHUB_API_URL ?? "https://api.github.com"}${path}`,
    {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${requireEnv("GITHUB_TOKEN")}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  if (!response.ok) {
    throw new Error(
      `${method} ${path}: ${response.status} ${await response.text()}`,
    );
  }
  return (response.status === 204 ? null : await response.json()) as T;
}
