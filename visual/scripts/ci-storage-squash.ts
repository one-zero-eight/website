/**
 * CI (scheduled): squashes the history of the storage branch, so the deleted
 * old runs stop taking space. Env: VRT_STORAGE_REPO, VRT_STORAGE_TOKEN,
 * optional VRT_STORAGE_BRANCH.
 */
import { squashStorage, storageFromEnv } from "./lib/storage.ts";

const storage = storageFromEnv();
if (!storage)
  throw new Error("VRT_STORAGE_REPO and VRT_STORAGE_TOKEN are required");
squashStorage(storage);
console.log(`Squashed ${storage.repository}@${storage.branch}`);
