import path from "node:path";

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. Take the screenshots with "pnpm vrt" (see README.md).`,
    );
  }
  return value;
}

/** Built app to serve. */
export const distDir = path.resolve(requireEnv("VRT_DIST"));
/** Where `shots/` and `meta/` are written. */
export const outputDir = path.resolve(requireEnv("VRT_OUT"));
/** Fail on unmocked requests and page errors (the code under review). */
export const strict = process.env.VRT_STRICT === "1";
export const port = Number(process.env.VRT_PORT ?? 4319);
