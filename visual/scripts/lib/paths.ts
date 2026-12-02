import { fileURLToPath } from "node:url";
import path from "node:path";

export const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

/** Local working directory of the visual tests (git-ignored). */
export const vrtDir = path.join(repoRoot, ".vrt");
