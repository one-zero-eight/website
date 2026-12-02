import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import pixelmatch from "pixelmatch";
import sharp from "sharp";
import type { CaseMeta } from "../../support/meta.ts";
import { variants } from "../../variants.ts";

export type ItemStatus = "changed" | "added" | "removed";

export type ManifestItem = {
  variant: string;
  status: ItemStatus;
  /** Share of the pixels that differ, 0..1 (1 for added and removed). */
  diffRatio: number;
  files: {
    before: string | null;
    after: string | null;
    diff: string | null;
    /** Cropped to the change: before and after side by side. */
    preview: string;
  };
};

export type ManifestGroup = {
  page: string;
  route: string;
  url: string;
  persona: string;
  state: string | null;
  caseId: string;
  items: ManifestItem[];
};

export type Problem = {
  caseId: string;
  variant: string;
  page: string;
  persona: string;
  messages: string[];
};

export type Manifest = {
  kind: "push" | "pr";
  base: { sha: string; label: string };
  head: { sha: string };
  counts: {
    changed: number;
    added: number;
    removed: number;
    unchanged: number;
  };
  groups: ManifestGroup[];
  problems: { head: Problem[]; base: Problem[] };
};

/** Pixel differences below this color distance are rendering noise (0..1). */
const COLOR_THRESHOLD = 0.1;
const PREVIEW_SIDE_WIDTH = 560;
const PREVIEW_MAX_HEIGHT = 900;

function listShots(dir: string) {
  const shotsDir = path.join(dir, "shots");
  if (!existsSync(shotsDir)) return new Set<string>();
  const keys = readdirSync(shotsDir).flatMap((caseId) =>
    readdirSync(path.join(shotsDir, caseId))
      .filter((file) => file.endsWith(".png"))
      .map((file) => `${caseId}/${file.slice(0, -4)}`),
  );
  return new Set(keys);
}

function readMeta(dir: string, key: string): CaseMeta | null {
  const file = path.join(dir, "meta", `${key}.json`);
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as CaseMeta)
    : null;
}

function collectProblems(dir: string): Problem[] {
  const metaDir = path.join(dir, "meta");
  if (!existsSync(metaDir)) return [];
  return readdirSync(metaDir).flatMap((caseId) =>
    readdirSync(path.join(metaDir, caseId)).flatMap((file) => {
      const meta = JSON.parse(
        readFileSync(path.join(metaDir, caseId, file), "utf8"),
      ) as CaseMeta;
      const messages = [
        ...meta.problems,
        ...meta.unmocked.map((request) => `Request without a mock: ${request}`),
        ...meta.pageErrors.map((error) => `Uncaught error: ${error}`),
      ];
      return messages.length > 0
        ? [
            {
              caseId,
              variant: meta.variant,
              page: meta.page,
              persona: meta.persona,
              messages,
            },
          ]
        : [];
    }),
  );
}

async function readRaw(file: string) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Puts the image on a canvas of the given size (top left), the rest is magenta. */
async function padTo(
  image: Awaited<ReturnType<typeof readRaw>>,
  width: number,
  height: number,
) {
  if (image.width === width && image.height === height) return image.data;
  return sharp(image.data, {
    raw: { width: image.width, height: image.height, channels: 4 },
  })
    .extend({
      right: width - image.width,
      bottom: height - image.height,
      background: { r: 255, g: 0, b: 255, alpha: 1 },
    })
    .raw()
    .toBuffer();
}

type Box = { left: number; top: number; width: number; height: number };

function changedBox(
  diff: Uint8Array,
  width: number,
  height: number,
): Box | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      // pixelmatch paints differing pixels pure red
      if (
        diff[index] === 255 &&
        diff[index + 1] === 0 &&
        diff[index + 2] === 0
      ) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < 0) return null;
  return {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

/** The changed area with some context around, within the image. */
function previewRegion(box: Box, width: number, height: number): Box {
  const padding = 48;
  const regionWidth = Math.min(width, Math.max(box.width + 2 * padding, 480));
  const regionHeight = Math.min(
    height,
    Math.max(box.height + 2 * padding, 320),
    PREVIEW_MAX_HEIGHT * 2,
  );
  const left = Math.max(
    0,
    Math.min(width - regionWidth, box.left + box.width / 2 - regionWidth / 2),
  );
  const top = Math.max(0, Math.min(height - regionHeight, box.top - padding));
  return {
    left: Math.round(left),
    top: Math.round(top),
    width: regionWidth,
    height: regionHeight,
  };
}

async function previewSide(
  image: Buffer,
  width: number,
  height: number,
  region: Box,
  box: Box | null,
) {
  let pipeline = sharp(image, { raw: { width, height, channels: 4 } }).extract(
    region,
  );
  if (box) {
    const outline = `<svg xmlns="http://www.w3.org/2000/svg" width="${region.width}" height="${region.height}">
<rect x="${box.left - region.left - 4}" y="${box.top - region.top - 4}" width="${box.width + 8}" height="${box.height + 8}" fill="none" stroke="#ff2d55" stroke-width="3" rx="4"/></svg>`;
    pipeline = sharp(await pipeline.png().toBuffer()).composite([
      { input: Buffer.from(outline) },
    ]);
  }
  const resized = await sharp(await pipeline.png().toBuffer())
    .resize({ width: Math.min(PREVIEW_SIDE_WIDTH, region.width) })
    .png()
    .toBuffer({ resolveWithObject: true });
  if (resized.info.height <= PREVIEW_MAX_HEIGHT) return resized;
  return sharp(resized.data)
    .extract({
      left: 0,
      top: 0,
      width: resized.info.width,
      height: PREVIEW_MAX_HEIGHT,
    })
    .png()
    .toBuffer({ resolveWithObject: true });
}

async function writePreview(
  file: string,
  sides: Awaited<ReturnType<typeof previewSide>>[],
) {
  const gap = 12;
  const width =
    sides.reduce((sum, side) => sum + side.info.width, 0) +
    gap * (sides.length - 1);
  const height = Math.max(...sides.map((side) => side.info.height));
  let left = 0;
  const layers = sides.map((side) => {
    const layer = { input: side.data, left, top: 0 };
    left += side.info.width + gap;
    return layer;
  });
  await sharp({ create: { width, height, channels: 4, background: "#8a8a8a" } })
    .composite(layers)
    .webp({ quality: 82 })
    .toFile(file);
}

async function compareShot(
  key: string,
  baseDir: string,
  headDir: string,
  outDir: string,
): Promise<ManifestItem | null> {
  const before = path.join(baseDir, "shots", `${key}.png`);
  const after = path.join(headDir, "shots", `${key}.png`);
  const hasBefore = existsSync(before);
  const hasAfter = existsSync(after);
  if (hasBefore && hasAfter && readFileSync(before).equals(readFileSync(after)))
    return null;

  const variant = key.split("/")[1];
  const itemDir = path.join(outDir, "images", key);
  mkdirSync(itemDir, { recursive: true });
  const relative = (name: string) =>
    path.relative(outDir, path.join(itemDir, name));
  const files: ManifestItem["files"] = {
    before: null,
    after: null,
    diff: null,
    preview: relative("preview.webp"),
  };

  if (!hasBefore || !hasAfter) {
    const source = hasAfter ? after : before;
    copyFileSync(
      source,
      path.join(itemDir, hasAfter ? "after.png" : "before.png"),
    );
    if (hasAfter) files.after = relative("after.png");
    else files.before = relative("before.png");
    const image = await readRaw(source);
    const region = {
      left: 0,
      top: 0,
      width: image.width,
      height: Math.min(image.height, PREVIEW_MAX_HEIGHT * 2),
    };
    await writePreview(path.join(itemDir, "preview.webp"), [
      await previewSide(image.data, image.width, image.height, region, null),
    ]);
    return {
      variant,
      status: hasAfter ? "added" : "removed",
      diffRatio: 1,
      files,
    };
  }

  const [beforeImage, afterImage] = await Promise.all([
    readRaw(before),
    readRaw(after),
  ]);
  const width = Math.max(beforeImage.width, afterImage.width);
  const height = Math.max(beforeImage.height, afterImage.height);
  const [beforeData, afterData] = await Promise.all([
    padTo(beforeImage, width, height),
    padTo(afterImage, width, height),
  ]);
  const diff = new Uint8Array(width * height * 4);
  const diffPixels = pixelmatch(beforeData, afterData, diff, width, height, {
    threshold: COLOR_THRESHOLD,
    includeAA: false,
    alpha: 0.15,
  });
  if (diffPixels === 0) return null;

  copyFileSync(before, path.join(itemDir, "before.png"));
  copyFileSync(after, path.join(itemDir, "after.png"));
  await sharp(diff, { raw: { width, height, channels: 4 } })
    .png()
    .toFile(path.join(itemDir, "diff.png"));
  files.before = relative("before.png");
  files.after = relative("after.png");
  files.diff = relative("diff.png");

  const box = changedBox(diff, width, height) ?? {
    left: 0,
    top: 0,
    width,
    height,
  };
  const region = previewRegion(box, width, height);
  await writePreview(path.join(itemDir, "preview.webp"), [
    await previewSide(beforeData, width, height, region, box),
    await previewSide(afterData, width, height, region, box),
  ]);
  return {
    variant,
    status: "changed",
    diffRatio: diffPixels / (width * height),
    files,
  };
}

async function mapLimited<T, R>(
  items: T[],
  limit: number,
  map: (item: T) => Promise<R>,
) {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await map(items[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

const variantOrder = new Map(
  variants.map((variant, index) => [variant.id, index]),
);

/**
 * Compares two sets of screenshots (directories with `shots/` and `meta/`)
 * and writes `manifest.json` with the differences and their images to outDir.
 */
export async function compareScreenshots({
  baseDir,
  headDir,
  outDir,
  info,
}: {
  baseDir: string;
  headDir: string;
  outDir: string;
  info: Pick<Manifest, "kind" | "base" | "head">;
}): Promise<Manifest> {
  mkdirSync(outDir, { recursive: true });
  const baseKeys = listShots(baseDir);
  const headKeys = listShots(headDir);
  const keys = [...new Set([...baseKeys, ...headKeys])].sort();

  const items = await mapLimited(keys, os.availableParallelism(), (key) =>
    compareShot(key, baseDir, headDir, outDir),
  );

  const groups = new Map<string, ManifestGroup>();
  keys.forEach((key, index) => {
    const item = items[index];
    if (!item) return;
    const meta = readMeta(headDir, key) ?? readMeta(baseDir, key);
    const caseId = key.split("/")[0];
    const group = groups.get(caseId) ?? {
      page: meta?.page ?? caseId,
      route: meta?.route ?? "",
      url: meta?.url ?? "",
      persona: meta?.persona ?? "",
      state: meta?.state ?? null,
      caseId,
      items: [],
    };
    group.items.push(item);
    groups.set(caseId, group);
  });

  const sortedGroups = [...groups.values()];
  for (const group of sortedGroups) {
    group.items.sort(
      (a, b) =>
        (variantOrder.get(a.variant) ?? 0) - (variantOrder.get(b.variant) ?? 0),
    );
  }
  sortedGroups.sort(
    (a, b) =>
      a.page.localeCompare(b.page) || a.persona.localeCompare(b.persona),
  );

  const changedItems = items.filter(
    (item): item is ManifestItem => item !== null,
  );
  const manifest: Manifest = {
    ...info,
    counts: {
      changed: changedItems.filter((item) => item.status === "changed").length,
      added: changedItems.filter((item) => item.status === "added").length,
      removed: changedItems.filter((item) => item.status === "removed").length,
      unchanged: keys.length - changedItems.length,
    },
    groups: sortedGroups,
    problems: {
      head: collectProblems(headDir),
      base: collectProblems(baseDir),
    },
  };
  writeFileSync(
    path.join(outDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
  );
  return manifest;
}
